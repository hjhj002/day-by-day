use std::collections::HashMap;

use chrono::{DateTime, NaiveTime, Timelike, Utc};
use sqlx::{FromRow, PgPool};
use uuid::Uuid;

use crate::{
    domain::{
        BoardSnapshot, CreateListRequest, CreateTaskRequest, Priority, Task, TaskList, TaskResource,
        TaskStep, UpdateTaskRequest, WhenKind,
    },
    error::AppError,
};

#[derive(Debug, Clone)]
pub struct TodoRepository {
    pool: PgPool,
}

#[derive(Debug, FromRow)]
struct ListRow {
    id: Uuid,
    name: String,
    color: String,
}

#[derive(Debug, FromRow)]
struct TaskRow {
    id: Uuid,
    title: String,
    note: Option<String>,
    list_id: Uuid,
    schedule: String,
    completed: bool,
    completed_at: Option<DateTime<Utc>>,
    priority: String,
    scheduled_time: Option<NaiveTime>,
    end_time: Option<NaiveTime>,
}

#[derive(Debug, FromRow)]
struct StepRow {
    id: Uuid,
    task_id: Uuid,
    title: String,
    done: bool,
}

#[derive(Debug, FromRow)]
pub struct TaskNoteLocation {
    pub id: Uuid,
    pub title: String,
    pub list_name: String,
}

#[derive(Debug, FromRow)]
pub struct TaskResourceRow {
    pub task_id: Uuid,
    pub id: Uuid,
    pub kind: String,
    pub target: String,
}

impl TodoRepository {
    pub async fn connect(database_url: &str) -> Result<Self, AppError> {
        let pool = sqlx::postgres::PgPoolOptions::new()
            .max_connections(8)
            .connect(database_url)
            .await?;
        sqlx::migrate!("./migrations").run(&pool).await?;
        Ok(Self { pool })
    }

    pub async fn health(&self) -> Result<(), AppError> {
        sqlx::query_scalar::<_, i32>("select 1")
            .fetch_one(&self.pool)
            .await?;
        Ok(())
    }

    pub async fn load_board(&self) -> Result<BoardSnapshot, AppError> {
        let list_rows = sqlx::query_as::<_, ListRow>(
            "select id, name, color from task_lists order by position, created_at",
        )
        .fetch_all(&self.pool)
        .await?;

        let task_rows = sqlx::query_as::<_, TaskRow>(
            r#"
            select id, title, note, list_id, schedule, completed, completed_at,
                   priority, scheduled_time, end_time
            from tasks
            order by position, created_at
            "#,
        )
        .fetch_all(&self.pool)
        .await?;

        let resource_rows = sqlx::query_as::<_, TaskResourceRow>(
            r#"
            select task_id, id, kind, target
            from task_resources
            order by task_id, position, created_at
            "#,
        )
        .fetch_all(&self.pool)
        .await?;

        let mut resources_by_task: HashMap<Uuid, Vec<TaskResource>> = HashMap::new();
        for resource in resource_rows {
            resources_by_task
                .entry(resource.task_id)
                .or_default()
                .push(TaskResource {
                    id: resource.id,
                    kind: resource.kind,
                    target: resource.target,
                });
        }

        let step_rows = sqlx::query_as::<_, StepRow>(
            r#"
            select id, task_id, title, done
            from task_steps
            order by task_id, position, created_at
            "#,
        )
        .fetch_all(&self.pool)
        .await?;

        let mut steps_by_task: HashMap<Uuid, Vec<TaskStep>> = HashMap::new();
        for step in step_rows {
            steps_by_task
                .entry(step.task_id)
                .or_default()
                .push(TaskStep {
                    id: step.id,
                    title: step.title,
                    done: step.done,
                });
        }

        let mut tasks = Vec::with_capacity(task_rows.len());
        for row in task_rows {
            let when_kind = WhenKind::from_db(&row.schedule).ok_or_else(|| {
                AppError::Validation(format!("未知的任务日期类型：{}", row.schedule))
            })?;
            let priority = Priority::from_db(&row.priority).ok_or_else(|| {
                AppError::Validation(format!("未知的任务优先级：{}", row.priority))
            })?;
            let time = row
                .scheduled_time
                .map(|value| format!("{:02}:{:02}", value.hour(), value.minute()));
            let end_time = row
                .end_time
                .map(|value| format!("{:02}:{:02}", value.hour(), value.minute()));
            tasks.push(Task {
                id: row.id,
                title: row.title,
                note: row.note,
                list_id: row.list_id,
                when_kind,
                completed: row.completed,
                completed_at: row.completed_at,
                priority,
                time,
                end_time,
                resources: resources_by_task.remove(&row.id).unwrap_or_default(),
                steps: steps_by_task.remove(&row.id).unwrap_or_default(),
            });
        }

        let lists = list_rows
            .into_iter()
            .map(|row| TaskList {
                id: row.id,
                name: row.name,
                color: row.color,
            })
            .collect();

        Ok(BoardSnapshot { tasks, lists })
    }

    pub async fn list_exists(&self, list_id: Uuid) -> Result<bool, AppError> {
        let exists =
            sqlx::query_scalar::<_, bool>("select exists(select 1 from task_lists where id = $1)")
                .bind(list_id)
                .fetch_one(&self.pool)
                .await?;
        Ok(exists)
    }

    pub async fn list_name_exists(&self, name: &str) -> Result<bool, AppError> {
        let exists = sqlx::query_scalar::<_, bool>(
            "select exists(select 1 from task_lists where lower(name) = lower($1))",
        )
        .bind(name)
        .fetch_one(&self.pool)
        .await?;
        Ok(exists)
    }

    pub async fn insert_task(
        &self,
        request: &CreateTaskRequest,
        time: Option<NaiveTime>,
        end_time: Option<NaiveTime>,
        resources: &[(String, String)],
    ) -> Result<(), AppError> {
        let mut transaction = self.pool.begin().await?;
        sqlx::query("select pg_advisory_xact_lock(71001)")
            .execute(&mut *transaction)
            .await?;
        // New tasks surface first in the queue while existing tasks keep their order.
        let position =
            sqlx::query_scalar::<_, i32>("select coalesce(min(position), 1) - 1 from tasks")
                .fetch_one(&mut *transaction)
                .await?;
        let task_id = Uuid::new_v4();
        sqlx::query(
            r#"
            insert into tasks
                (id, list_id, title, note, schedule, priority, scheduled_time, end_time, position)
            values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
            "#,
        )
        .bind(task_id)
        .bind(request.list_id)
        .bind(request.title.trim())
        .bind(
            request
                .note
                .as_deref()
                .map(str::trim)
                .filter(|value| !value.is_empty()),
        )
        .bind(request.when_kind.as_str())
        .bind(request.priority.as_str())
        .bind(time)
        .bind(end_time)
        .bind(position)
        .execute(&mut *transaction)
        .await?;
        insert_resources(&mut transaction, task_id, resources).await?;
        transaction.commit().await?;
        Ok(())
    }

    pub async fn update_task(
        &self,
        request: &UpdateTaskRequest,
        time: Option<NaiveTime>,
        end_time: Option<NaiveTime>,
        resources: &[(String, String)],
    ) -> Result<(), AppError> {
        let mut transaction = self.pool.begin().await?;
        let current = sqlx::query_as::<_, (String, Option<NaiveTime>, Option<NaiveTime>)>(
            "select schedule, scheduled_time, end_time from tasks where id = $1 for update",
        )
        .bind(request.task_id)
        .fetch_optional(&mut *transaction)
        .await?
        .ok_or_else(|| AppError::NotFound("没有找到这条任务".into()))?;

        sqlx::query(
            r#"
            update tasks
            set title = $2,
                list_id = $3,
                schedule = $4,
                priority = $5,
                scheduled_time = $6,
                end_time = $7,
                updated_at = now()
            where id = $1
            "#,
        )
        .bind(request.task_id)
        .bind(request.title.trim())
        .bind(request.list_id)
        .bind(request.when_kind.as_str())
        .bind(request.priority.as_str())
        .bind(time)
        .bind(end_time)
        .execute(&mut *transaction)
        .await?;

        sqlx::query("delete from task_resources where task_id = $1")
            .bind(request.task_id)
            .execute(&mut *transaction)
            .await?;
        insert_resources(&mut transaction, request.task_id, resources).await?;

        // A changed schedule or time range should be allowed to remind again.
        if current.0 != request.when_kind.as_str() || current.1 != time || current.2 != end_time {
            sqlx::query("delete from task_prompt_log where task_id = $1")
                .bind(request.task_id)
                .execute(&mut *transaction)
                .await?;
        }
        transaction.commit().await?;
        Ok(())
    }

    pub async fn insert_list(&self, request: &CreateListRequest) -> Result<(), AppError> {
        let mut transaction = self.pool.begin().await?;
        sqlx::query("select pg_advisory_xact_lock(71002)")
            .execute(&mut *transaction)
            .await?;
        let position =
            sqlx::query_scalar::<_, i32>("select coalesce(max(position), -1) + 1 from task_lists")
                .fetch_one(&mut *transaction)
                .await?;
        sqlx::query(
            r#"
            insert into task_lists (id, name, color, position)
            values ($1, $2, $3, $4)
            "#,
        )
        .bind(Uuid::new_v4())
        .bind(request.name.trim())
        .bind(&request.color)
        .bind(position)
        .execute(&mut *transaction)
        .await?;
        transaction.commit().await?;
        Ok(())
    }

    pub async fn set_task_completion(
        &self,
        task_id: Uuid,
        completed: bool,
    ) -> Result<(), AppError> {
        let result = sqlx::query(
            r#"
            update tasks
            set completed = $2,
                completed_at = case when $2 then now() else null end,
                updated_at = now()
            where id = $1
            "#,
        )
        .bind(task_id)
        .bind(completed)
        .execute(&self.pool)
        .await?;
        if result.rows_affected() == 0 {
            return Err(AppError::NotFound("没有找到这条任务".into()));
        }
        Ok(())
    }

    pub async fn set_step_completion(&self, step_id: Uuid, done: bool) -> Result<(), AppError> {
        let result =
            sqlx::query("update task_steps set done = $2, updated_at = now() where id = $1")
                .bind(step_id)
                .bind(done)
                .execute(&self.pool)
                .await?;
        if result.rows_affected() == 0 {
            return Err(AppError::NotFound("没有找到这个步骤".into()));
        }
        Ok(())
    }

    pub async fn task_note_location(
        &self,
        task_id: Uuid,
    ) -> Result<Option<TaskNoteLocation>, AppError> {
        let location = sqlx::query_as::<_, TaskNoteLocation>(
            r#"
            select tasks.id, tasks.title, task_lists.name as list_name
            from tasks
            join task_lists on task_lists.id = tasks.list_id
            where tasks.id = $1
            "#,
        )
        .bind(task_id)
        .fetch_optional(&self.pool)
        .await?;
        Ok(location)
    }

    pub async fn task_resources(&self, task_id: Uuid) -> Result<Vec<TaskResourceRow>, AppError> {
        let resources = sqlx::query_as::<_, TaskResourceRow>(
            "select task_id, id, kind, target from task_resources where task_id = $1 order by position, created_at",
        )
        .bind(task_id)
        .fetch_all(&self.pool)
        .await?;
        Ok(resources)
    }

    pub async fn task_note_locations(&self) -> Result<Vec<TaskNoteLocation>, AppError> {
        let locations = sqlx::query_as::<_, TaskNoteLocation>(
            r#"
            select tasks.id, tasks.title, task_lists.name as list_name
            from tasks
            join task_lists on task_lists.id = tasks.list_id
            order by tasks.position, tasks.created_at
            "#,
        )
        .fetch_all(&self.pool)
        .await?;
        Ok(locations)
    }

    pub async fn setting(&self, key: &str) -> Result<Option<String>, AppError> {
        let value =
            sqlx::query_scalar::<_, String>("select value from app_settings where key = $1")
                .bind(key)
                .fetch_optional(&self.pool)
                .await?;
        Ok(value)
    }

    pub async fn set_setting(&self, key: &str, value: &str) -> Result<(), AppError> {
        sqlx::query(
            r#"
            insert into app_settings (key, value)
            values ($1, $2)
            on conflict (key) do update
            set value = excluded.value, updated_at = now()
            "#,
        )
        .bind(key)
        .bind(value)
        .execute(&self.pool)
        .await?;
        Ok(())
    }

    pub async fn delete_task(&self, task_id: Uuid) -> Result<(), AppError> {
        let result = sqlx::query("delete from tasks where id = $1")
            .bind(task_id)
            .execute(&self.pool)
            .await?;
        if result.rows_affected() == 0 {
            return Err(AppError::NotFound("没有找到这条任务".into()));
        }
        Ok(())
    }

    pub async fn list_count(&self) -> Result<i64, AppError> {
        let count = sqlx::query_scalar::<_, i64>("select count(*) from task_lists")
            .fetch_one(&self.pool)
            .await?;
        Ok(count)
    }

    pub async fn list_task_note_locations(
        &self,
        list_id: Uuid,
    ) -> Result<Vec<TaskNoteLocation>, AppError> {
        let locations = sqlx::query_as::<_, TaskNoteLocation>(
            r#"
            select tasks.id, tasks.title, task_lists.name as list_name
            from tasks
            join task_lists on task_lists.id = tasks.list_id
            where tasks.list_id = $1
            order by tasks.position, tasks.created_at
            "#,
        )
        .bind(list_id)
        .fetch_all(&self.pool)
        .await?;
        Ok(locations)
    }

    pub async fn delete_list(&self, list_id: Uuid) -> Result<(), AppError> {
        let result = sqlx::query("delete from task_lists where id = $1")
            .bind(list_id)
            .execute(&self.pool)
            .await?;
        if result.rows_affected() == 0 {
            return Err(AppError::NotFound("没有找到这个清单".into()));
        }
        Ok(())
    }

    pub async fn list_by_id(&self, list_id: Uuid) -> Result<Option<TaskList>, AppError> {
        let list =
            sqlx::query_as::<_, ListRow>("select id, name, color from task_lists where id = $1")
                .bind(list_id)
                .fetch_optional(&self.pool)
                .await?
                .map(|row| TaskList {
                    id: row.id,
                    name: row.name,
                    color: row.color,
                });
        Ok(list)
    }

    pub async fn update_list(
        &self,
        list_id: Uuid,
        name: &str,
        color: &str,
    ) -> Result<(), AppError> {
        let result = sqlx::query(
            "update task_lists set name = $2, color = $3, updated_at = now() where id = $1",
        )
        .bind(list_id)
        .bind(name)
        .bind(color)
        .execute(&self.pool)
        .await?;
        if result.rows_affected() == 0 {
            return Err(AppError::NotFound("没有找到这个清单".into()));
        }
        Ok(())
    }

    pub async fn due_task_prompts(
        &self,
        minute: &str,
        date: chrono::NaiveDate,
    ) -> Result<Vec<crate::domain::TaskPrompt>, AppError> {
        #[derive(Debug, FromRow)]
        struct PromptRow {
            task_id: Uuid,
            title: String,
            start_time: String,
            end_time: Option<String>,
        }

        let rows = sqlx::query_as::<_, PromptRow>(
            r#"
            select tasks.id as task_id,
                   tasks.title,
                   to_char(tasks.scheduled_time, 'HH24:MI') as start_time,
                   to_char(tasks.end_time, 'HH24:MI') as end_time
            from tasks
            where tasks.schedule = 'today'
              and tasks.completed = false
              and tasks.scheduled_time is not null
              and to_char(tasks.scheduled_time, 'HH24:MI') = $1
              and not exists (
                  select 1 from task_prompt_log
                  where task_prompt_log.task_id = tasks.id
                    and task_prompt_log.prompt_date = $2
              )
            order by tasks.position, tasks.created_at
            "#,
        )
        .bind(minute)
        .bind(date)
        .fetch_all(&self.pool)
        .await?;
        Ok(rows
            .into_iter()
            .map(|row| crate::domain::TaskPrompt {
                task_id: row.task_id,
                title: row.title,
                start_time: row.start_time,
                end_time: row.end_time,
            })
            .collect())
    }

    pub async fn record_prompt(
        &self,
        task_id: Uuid,
        date: chrono::NaiveDate,
    ) -> Result<(), AppError> {
        sqlx::query(
            "insert into task_prompt_log (task_id, prompt_date) values ($1, $2) on conflict do nothing",
        )
        .bind(task_id)
        .bind(date)
        .execute(&self.pool)
        .await?;
        Ok(())
    }
}

async fn insert_resources(
    transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    task_id: Uuid,
    resources: &[(String, String)],
) -> Result<(), AppError> {
    for (index, (kind, target)) in resources.iter().enumerate() {
        sqlx::query(
            r#"
            insert into task_resources (id, task_id, kind, target, position)
            values ($1, $2, $3, $4, $5)
            "#,
        )
        .bind(Uuid::new_v4())
        .bind(task_id)
        .bind(kind)
        .bind(target)
        .bind(index as i32)
        .execute(&mut **transaction)
        .await?;
    }
    Ok(())
}
