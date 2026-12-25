use std::{
    collections::HashSet,
    path::{Path, PathBuf},
};

use chrono::{Local, NaiveTime, Timelike};
use uuid::Uuid;

use crate::{
    domain::{
        ApplicationInfo, BoardSnapshot, CreateListRequest, CreateTaskRequest, DeleteListRequest,
        DeleteTaskRequest, GetTaskNoteRequest, OpenTaskResourceRequest, SaveTaskNoteRequest,
        SetStepCompletionRequest, SetTaskCompletionRequest, StorageSettings, StorageUpdateResult,
        Task, TaskNote, TaskPrompt, UpdateListRequest, UpdateStorageLocationRequest,
        UpdateTaskRequest,
    },
    error::AppError,
    repository::{TaskNoteLocation, TodoRepository},
};

#[derive(Debug, Clone)]
pub struct TodoService {
    repository: TodoRepository,
    default_vault_dir: PathBuf,
}

impl TodoService {
    pub async fn connect(database_url: &str, default_vault_dir: PathBuf) -> Result<Self, AppError> {
        let repository = TodoRepository::connect(database_url).await?;
        Ok(Self {
            repository,
            default_vault_dir,
        })
    }

    pub async fn ping(&self) -> Result<(), AppError> {
        self.repository.health().await
    }

    pub async fn board(&self) -> Result<BoardSnapshot, AppError> {
        self.repository.load_board().await
    }

    pub async fn create_task(&self, request: CreateTaskRequest) -> Result<BoardSnapshot, AppError> {
        let title = request.title.trim();
        if title.is_empty() {
            return Err(AppError::Validation("任务名称不能为空".into()));
        }
        if title.chars().count() > 60 {
            return Err(AppError::Validation("任务名称不能超过 60 个字".into()));
        }
        if !self.repository.list_exists(request.list_id).await? {
            return Err(AppError::Validation("所选清单不存在".into()));
        }
        let (time, end_time) =
            parse_schedule_times(request.time.as_deref(), request.end_time.as_deref())?;
        let (folder_path, app_target, website_url) = prepare_task_resources(
            request.folder_path.as_deref(),
            request.app_target.as_deref(),
            request.website_url.as_deref(),
            request.create_folder,
        )
        .await?;
        self.repository
            .insert_task(
                &request,
                time,
                end_time,
                folder_path.as_deref(),
                app_target.as_deref(),
                website_url.as_deref(),
            )
            .await?;
        self.repository.load_board().await
    }

    pub async fn update_task(&self, request: UpdateTaskRequest) -> Result<BoardSnapshot, AppError> {
        let title = request.title.trim();
        if title.is_empty() {
            return Err(AppError::Validation("任务名称不能为空".into()));
        }
        if title.chars().count() > 60 {
            return Err(AppError::Validation("任务名称不能超过 60 个字".into()));
        }
        let target_list = self
            .repository
            .list_by_id(request.list_id)
            .await?
            .ok_or_else(|| AppError::Validation("所选清单不存在".into()))?;
        let (time, end_time) =
            parse_schedule_times(request.time.as_deref(), request.end_time.as_deref())?;
        let (folder_path, app_target, website_url) = prepare_task_resources(
            request.folder_path.as_deref(),
            request.app_target.as_deref(),
            request.website_url.as_deref(),
            request.create_folder,
        )
        .await?;
        let current = self
            .repository
            .task_note_location(request.task_id)
            .await?
            .ok_or_else(|| AppError::NotFound("没有找到这条任务".into()))?;

        // Keep the task's Markdown folder in sync when its title or list changes.
        let vault_dir = self.vault_dir().await?;
        let old_folder = note_task_folder(&vault_dir, request.task_id, &current);
        let target_location = TaskNoteLocation {
            id: request.task_id,
            title: title.to_string(),
            list_name: target_list.name,
        };
        let new_folder = note_task_folder(&vault_dir, request.task_id, &target_location);
        let mut renamed_folder = false;
        let mut old_list_folder = None;
        if old_folder != new_folder {
            let old_exists = tokio::fs::try_exists(&old_folder)
                .await
                .map_err(|error| AppError::Storage(error.to_string()))?;
            let new_exists = tokio::fs::try_exists(&new_folder)
                .await
                .map_err(|error| AppError::Storage(error.to_string()))?;
            if old_exists && new_exists {
                return Err(AppError::Validation(
                    "目标位置已存在同名记录文件夹，请先处理该文件夹".into(),
                ));
            }
            if old_exists {
                if let Some(parent) = new_folder.parent() {
                    tokio::fs::create_dir_all(parent)
                        .await
                        .map_err(|error| AppError::Storage(error.to_string()))?;
                }
                tokio::fs::rename(&old_folder, &new_folder)
                    .await
                    .map_err(|error| AppError::Storage(error.to_string()))?;
                renamed_folder = true;
                old_list_folder = old_folder.parent().map(Path::to_path_buf);
            }
        }

        if let Err(error) = self
            .repository
            .update_task(
                &request,
                time,
                end_time,
                folder_path.as_deref(),
                app_target.as_deref(),
                website_url.as_deref(),
            )
            .await
        {
            if renamed_folder {
                let _ = tokio::fs::rename(&new_folder, &old_folder).await;
                if let Some(parent) = new_folder.parent() {
                    let _ = tokio::fs::remove_dir(parent).await;
                }
            }
            return Err(error);
        }
        if renamed_folder {
            if let Some(folder) = old_list_folder {
                let _ = tokio::fs::remove_dir(folder).await;
            }
        }
        self.repository.load_board().await
    }

    pub async fn open_task_resource(
        &self,
        request: OpenTaskResourceRequest,
    ) -> Result<(), AppError> {
        let resources = self
            .repository
            .task_resources(request.task_id)
            .await?
            .ok_or_else(|| AppError::NotFound("没有找到这条任务".into()))?;
        match request.kind.as_str() {
            "folder" => {
                let path = resources
                    .folder_path
                    .filter(|value| !value.trim().is_empty())
                    .ok_or_else(|| AppError::Validation("这条任务还没有关联文件夹".into()))?;
                let path = expand_home_path(path.trim())?;
                if !tokio::fs::try_exists(&path)
                    .await
                    .map_err(|error| AppError::Storage(error.to_string()))?
                {
                    return Err(AppError::Validation(format!(
                        "关联的文件夹已不存在：{}",
                        path.to_string_lossy()
                    )));
                }
                open_resource_target("folder", &path.to_string_lossy())
            }
            "app" => {
                let target = resources
                    .app_target
                    .filter(|value| !value.trim().is_empty())
                    .ok_or_else(|| AppError::Validation("这条任务还没有关联软件".into()))?;
                let target = expand_home_path(target.trim())?
                    .to_string_lossy()
                    .into_owned();
                open_resource_target("app", &target)
            }
            "website" => {
                let url = resources
                    .website_url
                    .filter(|value| !value.trim().is_empty())
                    .ok_or_else(|| AppError::Validation("这条任务还没有关联网站".into()))?;
                open_resource_target("website", url.trim())
            }
            _ => Err(AppError::Validation("不支持的关联资源类型".into())),
        }
    }

    pub async fn create_list(&self, request: CreateListRequest) -> Result<BoardSnapshot, AppError> {
        let name = request.name.trim();
        if name.is_empty() {
            return Err(AppError::Validation("清单名称不能为空".into()));
        }
        if name.chars().count() > 12 {
            return Err(AppError::Validation("清单名称不能超过 12 个字".into()));
        }
        let is_hex_color = request.color.len() == 7
            && request.color.starts_with('#')
            && request.color[1..]
                .chars()
                .all(|value| value.is_ascii_hexdigit());
        if !is_hex_color {
            return Err(AppError::Validation("清单颜色格式无效".into()));
        }
        if self.repository.list_name_exists(name).await? {
            return Err(AppError::Validation("这个清单已经存在".into()));
        }
        self.repository.insert_list(&request).await?;
        self.repository.load_board().await
    }

    pub async fn set_task_completed(
        &self,
        request: SetTaskCompletionRequest,
    ) -> Result<BoardSnapshot, AppError> {
        self.repository
            .set_task_completion(request.task_id, request.completed)
            .await?;
        self.repository.load_board().await
    }

    pub async fn set_step_completed(
        &self,
        request: SetStepCompletionRequest,
    ) -> Result<BoardSnapshot, AppError> {
        self.repository
            .set_step_completion(request.step_id, request.done)
            .await?;
        self.repository.load_board().await
    }

    pub async fn get_task_note(&self, request: GetTaskNoteRequest) -> Result<TaskNote, AppError> {
        let vault_dir = self.vault_dir().await?;
        let location = self
            .repository
            .task_note_location(request.task_id)
            .await?
            .ok_or_else(|| AppError::NotFound("没有找到这条任务".into()))?;
        let path = note_path(&vault_dir, request.task_id, &location);
        let (content, exists) = match tokio::fs::read_to_string(&path).await {
            Ok(content) => (content, true),
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => (String::new(), false),
            Err(error) => return Err(AppError::Storage(error.to_string())),
        };
        Ok(TaskNote {
            task_id: request.task_id,
            content,
            file_path: path.to_string_lossy().into_owned(),
            exists,
        })
    }

    pub async fn save_task_note(&self, request: SaveTaskNoteRequest) -> Result<TaskNote, AppError> {
        if request.content.len() > 512 * 1024 {
            return Err(AppError::Validation("单条记录不能超过 512 KB".into()));
        }
        let vault_dir = self.vault_dir().await?;
        let location = self
            .repository
            .task_note_location(request.task_id)
            .await?
            .ok_or_else(|| AppError::NotFound("没有找到这条任务".into()))?;
        let path = note_path(&vault_dir, request.task_id, &location);
        let parent = path
            .parent()
            .ok_or_else(|| AppError::Storage("无法确定记录目录".into()))?;
        tokio::fs::create_dir_all(parent)
            .await
            .map_err(|error| AppError::Storage(error.to_string()))?;

        let temporary = path.with_extension("md.tmp");
        tokio::fs::write(&temporary, request.content.as_bytes())
            .await
            .map_err(|error| AppError::Storage(error.to_string()))?;
        #[cfg(windows)]
        if tokio::fs::try_exists(&path).await.unwrap_or(false) {
            tokio::fs::remove_file(&path)
                .await
                .map_err(|error| AppError::Storage(error.to_string()))?;
        }
        tokio::fs::rename(&temporary, &path)
            .await
            .map_err(|error| AppError::Storage(error.to_string()))?;

        Ok(TaskNote {
            task_id: request.task_id,
            content: request.content,
            file_path: path.to_string_lossy().into_owned(),
            exists: true,
        })
    }

    pub async fn get_storage_settings(&self) -> Result<StorageSettings, AppError> {
        let configured = self.repository.setting(VAULT_DIR_SETTING).await?;
        let vault_dir = configured
            .as_deref()
            .map(PathBuf::from)
            .unwrap_or_else(|| self.default_vault_dir.clone());
        Ok(StorageSettings {
            vault_dir: vault_dir.to_string_lossy().into_owned(),
            uses_default: configured.is_none(),
        })
    }

    pub async fn update_storage_location(
        &self,
        request: UpdateStorageLocationRequest,
    ) -> Result<StorageUpdateResult, AppError> {
        let requested = expand_vault_path(request.vault_dir.trim())?;
        tokio::fs::create_dir_all(&requested)
            .await
            .map_err(|error| AppError::Storage(error.to_string()))?;
        let new_dir = tokio::fs::canonicalize(&requested)
            .await
            .map_err(|error| AppError::Storage(error.to_string()))?;
        let old_dir = self.vault_dir().await?;
        let old_compare = match tokio::fs::canonicalize(&old_dir).await {
            Ok(path) => path,
            Err(_) => old_dir.clone(),
        };

        if new_dir == old_compare {
            self.repository
                .set_setting(VAULT_DIR_SETTING, &new_dir.to_string_lossy())
                .await?;
            return Ok(StorageUpdateResult {
                vault_dir: new_dir.to_string_lossy().into_owned(),
                moved_files: 0,
            });
        }
        if new_dir.starts_with(&old_compare) || old_compare.starts_with(&new_dir) {
            return Err(AppError::Validation(
                "新位置不能与当前位置互为上级或下级目录".into(),
            ));
        }

        let mut migration = Vec::new();
        let mut copied_destinations = Vec::new();
        let mut moved_files = 0;

        if request.migrate_existing {
            for location in self.repository.task_note_locations().await? {
                let source = note_path(&old_dir, location.id, &location);
                let destination = note_path(&new_dir, location.id, &location);
                let source_exists = tokio::fs::try_exists(&source)
                    .await
                    .map_err(|error| AppError::Storage(error.to_string()))?;
                if !source_exists {
                    continue;
                }
                let destination_exists = tokio::fs::try_exists(&destination)
                    .await
                    .map_err(|error| AppError::Storage(error.to_string()))?;
                if destination_exists {
                    let source_bytes = tokio::fs::read(&source)
                        .await
                        .map_err(|error| AppError::Storage(error.to_string()))?;
                    let destination_bytes = tokio::fs::read(&destination)
                        .await
                        .map_err(|error| AppError::Storage(error.to_string()))?;
                    if source_bytes != destination_bytes {
                        rollback_copies(&copied_destinations).await;
                        return Err(AppError::Validation(format!(
                            "目标位置已存在内容不同的记录：{}",
                            destination.to_string_lossy()
                        )));
                    }
                } else {
                    let bytes = tokio::fs::read(&source)
                        .await
                        .map_err(|error| AppError::Storage(error.to_string()))?;
                    if let Some(parent) = destination.parent() {
                        if let Err(error) = tokio::fs::create_dir_all(parent).await {
                            rollback_copies(&copied_destinations).await;
                            return Err(AppError::Storage(error.to_string()));
                        }
                    }
                    let temporary = destination.with_extension("md.tmp");
                    let copy_result = async {
                        tokio::fs::write(&temporary, bytes).await?;
                        tokio::fs::rename(&temporary, &destination).await
                    }
                    .await;
                    if let Err(error) = copy_result {
                        let _ = tokio::fs::remove_file(&temporary).await;
                        rollback_copies(&copied_destinations).await;
                        return Err(AppError::Storage(error.to_string()));
                    }
                    copied_destinations.push(destination.clone());
                }
                moved_files += 1;
                migration.push(source);
            }
        }

        if let Err(error) = self
            .repository
            .set_setting(VAULT_DIR_SETTING, &new_dir.to_string_lossy())
            .await
        {
            rollback_copies(&copied_destinations).await;
            return Err(error);
        }
        for source in migration {
            if tokio::fs::remove_file(&source).await.is_ok() {
                if let Some(task_folder) = source.parent() {
                    let _ = tokio::fs::remove_dir(task_folder).await;
                    if let Some(list_folder) = task_folder.parent() {
                        let _ = tokio::fs::remove_dir(list_folder).await;
                    }
                }
            }
        }

        Ok(StorageUpdateResult {
            vault_dir: new_dir.to_string_lossy().into_owned(),
            moved_files,
        })
    }

    pub async fn delete_task(&self, request: DeleteTaskRequest) -> Result<BoardSnapshot, AppError> {
        let vault_dir = self.vault_dir().await?;
        let location = self.repository.task_note_location(request.task_id).await?;
        self.repository.delete_task(request.task_id).await?;
        if let Some(location) = location {
            cleanup_note_file(&vault_dir, request.task_id, &location).await;
        }
        self.repository.load_board().await
    }

    pub async fn delete_list(&self, request: DeleteListRequest) -> Result<BoardSnapshot, AppError> {
        if !self.repository.list_exists(request.list_id).await? {
            return Err(AppError::NotFound("没有找到这个清单".into()));
        }
        if self.repository.list_count().await? <= 1 {
            return Err(AppError::Validation("至少需要保留一个清单".into()));
        }
        let vault_dir = self.vault_dir().await?;
        let locations = self
            .repository
            .list_task_note_locations(request.list_id)
            .await?;
        self.repository.delete_list(request.list_id).await?;
        for location in locations {
            cleanup_note_file(&vault_dir, location.id, &location).await;
        }
        self.repository.load_board().await
    }

    pub async fn update_list(&self, request: UpdateListRequest) -> Result<BoardSnapshot, AppError> {
        let name = request.name.trim();
        if name.is_empty() {
            return Err(AppError::Validation("清单名称不能为空".into()));
        }
        if name.chars().count() > 12 {
            return Err(AppError::Validation("清单名称不能超过 12 个字".into()));
        }
        let is_hex_color = request.color.len() == 7
            && request.color.starts_with('#')
            && request.color[1..]
                .chars()
                .all(|value| value.is_ascii_hexdigit());
        if !is_hex_color {
            return Err(AppError::Validation("清单颜色格式无效".into()));
        }
        let current = self
            .repository
            .list_by_id(request.list_id)
            .await?
            .ok_or_else(|| AppError::NotFound("没有找到这个清单".into()))?;
        if current.name != name && self.repository.list_name_exists(name).await? {
            return Err(AppError::Validation("这个清单已经存在".into()));
        }

        let vault_dir = self.vault_dir().await?;
        let old_folder = vault_dir.join(sanitize_path_segment(&current.name));
        let new_folder = vault_dir.join(sanitize_path_segment(name));
        let mut renamed_folder = false;
        if old_folder != new_folder {
            let old_exists = tokio::fs::try_exists(&old_folder)
                .await
                .map_err(|error| AppError::Storage(error.to_string()))?;
            let new_exists = tokio::fs::try_exists(&new_folder)
                .await
                .map_err(|error| AppError::Storage(error.to_string()))?;
            if old_exists && new_exists {
                return Err(AppError::Validation(
                    "目标清单名称对应的文件夹已存在，请先处理该文件夹".into(),
                ));
            }
            if old_exists {
                tokio::fs::rename(&old_folder, &new_folder)
                    .await
                    .map_err(|error| AppError::Storage(error.to_string()))?;
                renamed_folder = true;
            }
        }
        if let Err(error) = self
            .repository
            .update_list(request.list_id, name, &request.color)
            .await
        {
            if renamed_folder {
                let _ = tokio::fs::rename(&new_folder, &old_folder).await;
            }
            return Err(error);
        }
        self.repository.load_board().await
    }

    pub async fn upcoming_tasks(&self, limit: usize) -> Result<Vec<Task>, AppError> {
        let mut tasks: Vec<Task> = self
            .repository
            .load_board()
            .await?
            .tasks
            .into_iter()
            .filter(|task| !task.completed && task.when_kind.as_str() != "past")
            .collect();
        tasks.sort_by_key(|task| {
            let day_rank = match task.when_kind.as_str() {
                "today" => 0,
                "tomorrow" => 1,
                "later" => 2,
                _ => 3,
            };
            let minute = task
                .time
                .as_deref()
                .and_then(|value| NaiveTime::parse_from_str(value, "%H:%M").ok())
                .map(|time| time.hour() * 60 + time.minute())
                .unwrap_or(24 * 60);
            (day_rank, minute)
        });
        tasks.truncate(limit);
        Ok(tasks)
    }

    pub async fn claim_due_prompts(&self) -> Result<Vec<TaskPrompt>, AppError> {
        let now = Local::now();
        let minute = format!("{:02}:{:02}", now.hour(), now.minute());
        let date = now.date_naive();
        let prompts = self.repository.due_task_prompts(&minute, date).await?;
        for prompt in &prompts {
            self.repository.record_prompt(prompt.task_id, date).await?;
        }
        Ok(prompts)
    }

    async fn vault_dir(&self) -> Result<PathBuf, AppError> {
        Ok(self
            .repository
            .setting(VAULT_DIR_SETTING)
            .await?
            .map(PathBuf::from)
            .unwrap_or_else(|| self.default_vault_dir.clone()))
    }
}

const VAULT_DIR_SETTING: &str = "vault_dir";

fn parse_schedule_times(
    time: Option<&str>,
    end_time: Option<&str>,
) -> Result<(Option<NaiveTime>, Option<NaiveTime>), AppError> {
    let time = match time.map(str::trim) {
        Some(value) if !value.is_empty() => Some(
            NaiveTime::parse_from_str(value, "%H:%M")
                .map_err(|_| AppError::Validation("任务时间格式应为 HH:MM".into()))?,
        ),
        _ => None,
    };
    let end_time = match end_time.map(str::trim) {
        Some(value) if !value.is_empty() => Some(
            NaiveTime::parse_from_str(value, "%H:%M")
                .map_err(|_| AppError::Validation("结束时间格式应为 HH:MM".into()))?,
        ),
        _ => None,
    };
    if end_time.is_some() && time.is_none() {
        return Err(AppError::Validation(
            "选择结束时间前请先选择开始时间".into(),
        ));
    }
    if let (Some(start), Some(end)) = (time, end_time) {
        if end <= start {
            return Err(AppError::Validation("结束时间必须晚于开始时间".into()));
        }
    }
    Ok((time, end_time))
}

fn expand_vault_path(value: &str) -> Result<PathBuf, AppError> {
    if value.is_empty() {
        return Err(AppError::Validation("请填写存放位置".into()));
    }
    let path = expand_home_path(value)?;
    if !path.is_absolute() {
        return Err(AppError::Validation(
            "请填写绝对路径，或使用 ~/ 开头的主目录路径".into(),
        ));
    }
    Ok(path)
}

fn expand_home_path(value: &str) -> Result<PathBuf, AppError> {
    if let Some(relative) = value.strip_prefix("~/") {
        let home = std::env::var("HOME")
            .or_else(|_| std::env::var("USERPROFILE"))
            .map(PathBuf::from)
            .map_err(|_| AppError::Validation("无法确定用户主目录，请填写绝对路径".into()))?;
        Ok(home.join(relative))
    } else if value == "~" {
        std::env::var("HOME")
            .or_else(|_| std::env::var("USERPROFILE"))
            .map(PathBuf::from)
            .map_err(|_| AppError::Validation("无法确定用户主目录，请填写绝对路径".into()))
    } else {
        Ok(PathBuf::from(value))
    }
}

async fn prepare_task_resources(
    folder_path: Option<&str>,
    app_target: Option<&str>,
    website_url: Option<&str>,
    create_folder: bool,
) -> Result<(Option<String>, Option<String>, Option<String>), AppError> {
    let folder_path = match folder_path.map(str::trim) {
        Some(value) if !value.is_empty() => {
            let path = expand_home_path(value)?;
            if !path.is_absolute() {
                return Err(AppError::Validation(
                    "关联文件夹请填写绝对路径，或使用 ~/ 开头的主目录路径".into(),
                ));
            }
            let exists = tokio::fs::try_exists(&path)
                .await
                .map_err(|error| AppError::Storage(error.to_string()))?;
            if exists {
                let metadata = tokio::fs::metadata(&path)
                    .await
                    .map_err(|error| AppError::Storage(error.to_string()))?;
                if !metadata.is_dir() {
                    return Err(AppError::Validation("关联的路径不是文件夹".into()));
                }
            } else if create_folder {
                tokio::fs::create_dir_all(&path)
                    .await
                    .map_err(|error| AppError::Storage(error.to_string()))?;
            } else {
                return Err(AppError::Validation(format!(
                    "关联的文件夹不存在：{}（勾选「创建新文件夹」可自动创建）",
                    path.to_string_lossy()
                )));
            }
            Some(path.to_string_lossy().into_owned())
        }
        _ if create_folder => {
            return Err(AppError::Validation(
                "勾选「创建新文件夹」后，请填写要创建的文件夹路径".into(),
            ));
        }
        _ => None,
    };

    let app_target = match app_target.map(str::trim) {
        Some(value) if !value.is_empty() => {
            if value.chars().count() > 256 {
                return Err(AppError::Validation("关联软件名称过长".into()));
            }
            let expanded = if value.starts_with("~/") || value == "~" {
                expand_home_path(value)?.to_string_lossy().into_owned()
            } else {
                value.to_string()
            };
            Some(expanded)
        }
        _ => None,
    };

    let website_url = match website_url.map(str::trim) {
        Some(value) if !value.is_empty() => {
            if value.chars().count() > 2048 {
                return Err(AppError::Validation("网站地址过长".into()));
            }
            let candidate = if value.starts_with("http://") || value.starts_with("https://") {
                value.to_string()
            } else if value.contains("://") {
                return Err(AppError::Validation(
                    "网站地址只支持 http:// 或 https:// 开头".into(),
                ));
            } else {
                format!("https://{value}")
            };
            let host = candidate
                .split_once("://")
                .map(|(_, rest)| rest.split('/').next().unwrap_or(""))
                .unwrap_or("");
            if host.trim().is_empty() {
                return Err(AppError::Validation("网站地址格式无效".into()));
            }
            Some(candidate)
        }
        _ => None,
    };

    Ok((folder_path, app_target, website_url))
}

/// Lists installed macOS applications from the standard Applications folders.
pub fn list_installed_applications() -> Vec<ApplicationInfo> {
    let mut roots = vec![
        PathBuf::from("/Applications"),
        PathBuf::from("/System/Applications"),
    ];
    if let Ok(home) = std::env::var("HOME") {
        roots.push(PathBuf::from(home).join("Applications"));
    }
    let mut seen = HashSet::new();
    let mut apps = Vec::new();
    for root in roots {
        let Ok(entries) = std::fs::read_dir(&root) else {
            continue;
        };
        for entry in entries.flatten() {
            let path = entry.path();
            if !path.is_dir() {
                continue;
            }
            let Some(file_name) = path.file_name().and_then(|value| value.to_str()) else {
                continue;
            };
            if file_name.to_ascii_lowercase().ends_with(".app") {
                push_application(&mut apps, &mut seen, &path, file_name);
                continue;
            }
            // Scan one level deeper for folders such as Utilities.
            let Ok(children) = std::fs::read_dir(&path) else {
                continue;
            };
            for child in children.flatten() {
                let child_path = child.path();
                if !child_path.is_dir() {
                    continue;
                }
                let Some(child_name) = child_path.file_name().and_then(|value| value.to_str())
                else {
                    continue;
                };
                if child_name.to_ascii_lowercase().ends_with(".app") {
                    push_application(&mut apps, &mut seen, &child_path, child_name);
                }
            }
        }
    }
    apps.sort_by_key(|app| app.name.to_lowercase());
    apps
}

fn push_application(
    apps: &mut Vec<ApplicationInfo>,
    seen: &mut HashSet<String>,
    path: &Path,
    file_name: &str,
) {
    let path_string = path.to_string_lossy().into_owned();
    if !seen.insert(path_string.clone()) {
        return;
    }
    let name = file_name[..file_name.len() - 4].to_string();
    apps.push(ApplicationInfo {
        name,
        path: path_string,
    });
}

fn open_resource_target(kind: &str, target: &str) -> Result<(), AppError> {
    let mut command = if cfg!(target_os = "macos") {
        let mut command = std::process::Command::new("open");
        if kind == "app" && !target.to_ascii_lowercase().ends_with(".app") {
            command.arg("-a").arg(target);
        } else {
            command.arg(target);
        }
        command
    } else if cfg!(target_os = "windows") {
        let mut command = std::process::Command::new("cmd");
        command.arg("/C").arg("start").arg("").arg(target);
        command
    } else {
        let mut command = std::process::Command::new("xdg-open");
        command.arg(target);
        command
    };
    command
        .stdin(std::process::Stdio::null())
        .stdout(std::process::Stdio::null())
        .stderr(std::process::Stdio::null())
        .spawn()
        .map(|_| ())
        .map_err(|error| AppError::Launch(error.to_string()))
}

fn note_task_folder(vault_dir: &Path, task_id: Uuid, location: &TaskNoteLocation) -> PathBuf {
    let compact_id = task_id.simple().to_string();
    let short_id = &compact_id[compact_id.len() - 8..];
    let list_folder = sanitize_path_segment(&location.list_name);
    let task_folder = format!("{}-{short_id}", sanitize_path_segment(&location.title));
    vault_dir.join(list_folder).join(task_folder)
}

fn note_path(vault_dir: &Path, task_id: Uuid, location: &TaskNoteLocation) -> PathBuf {
    note_task_folder(vault_dir, task_id, location).join("note.md")
}

async fn rollback_copies(paths: &[PathBuf]) {
    for path in paths {
        let _ = tokio::fs::remove_file(path).await;
        if let Some(task_folder) = path.parent() {
            let _ = tokio::fs::remove_dir(task_folder).await;
            if let Some(list_folder) = task_folder.parent() {
                let _ = tokio::fs::remove_dir(list_folder).await;
            }
        }
    }
}

async fn cleanup_note_file(vault_dir: &Path, task_id: Uuid, location: &TaskNoteLocation) {
    let path = note_path(vault_dir, task_id, location);
    if tokio::fs::remove_file(&path).await.is_ok() {
        if let Some(task_folder) = path.parent() {
            let _ = tokio::fs::remove_dir(task_folder).await;
            if let Some(list_folder) = task_folder.parent() {
                let _ = tokio::fs::remove_dir(list_folder).await;
            }
        }
    }
}

fn sanitize_path_segment(value: &str) -> String {
    let cleaned: String = value
        .chars()
        .map(|character| {
            if character.is_control()
                || matches!(
                    character,
                    '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|'
                )
            {
                '-'
            } else {
                character
            }
        })
        .collect();
    let trimmed = cleaned
        .trim()
        .trim_matches(|character: char| {
            character == '.' || character == '-' || character.is_whitespace()
        })
        .trim();
    if trimmed.is_empty() || !trimmed.chars().any(|character| character.is_alphanumeric()) {
        return "未命名".into();
    }
    trimmed.chars().take(48).collect()
}

#[cfg(test)]
mod tests {
    use super::sanitize_path_segment;

    #[test]
    fn path_segment_removes_separators_and_control_characters() {
        assert_eq!(
            sanitize_path_segment(" 产品/设计:复盘\n "),
            "产品-设计-复盘"
        );
        assert_eq!(sanitize_path_segment("../.."), "未命名");
        assert_eq!(sanitize_path_segment("..."), "未命名");
    }
}
