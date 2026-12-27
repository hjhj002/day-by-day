use tauri::{AppHandle, State};

use crate::{
    domain::{
        AiChatRequest, AiChatResponse, AiStatus, ApplicationInfo, BoardSnapshot, CreateListRequest,
        CreateTaskRequest, DeleteListRequest, DeleteTaskRequest, GetTaskImageRequest,
        GetTaskNoteRequest, OpenTaskResourceRequest, SaveTaskImageRequest, SaveTaskImageResult,
        SaveTaskNoteRequest, SetStepCompletionRequest, SetTaskCompletionRequest, StorageSettings,
        StorageUpdateResult, TaskImage, TaskNote, UpdateListRequest, UpdateStorageLocationRequest,
        UpdateTaskRequest,
    },
    state::AppState,
};

#[tauri::command]
pub async fn get_board(state: State<'_, AppState>) -> Result<BoardSnapshot, String> {
    let service = state.service().await.map_err(|error| error.to_string())?;
    service.board().await.map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn create_task(
    input: CreateTaskRequest,
    state: State<'_, AppState>,
) -> Result<BoardSnapshot, String> {
    let service = state.service().await.map_err(|error| error.to_string())?;
    service
        .create_task(input)
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn update_task(
    input: UpdateTaskRequest,
    state: State<'_, AppState>,
) -> Result<BoardSnapshot, String> {
    let service = state.service().await.map_err(|error| error.to_string())?;
    service
        .update_task(input)
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn list_applications() -> Vec<ApplicationInfo> {
    crate::service::list_installed_applications()
}

#[tauri::command]
pub async fn open_task_resource(
    input: OpenTaskResourceRequest,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let service = state.service().await.map_err(|error| error.to_string())?;
    service
        .open_task_resource(input)
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn create_list(
    input: CreateListRequest,
    state: State<'_, AppState>,
) -> Result<BoardSnapshot, String> {
    let service = state.service().await.map_err(|error| error.to_string())?;
    service
        .create_list(input)
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn set_task_completed(
    input: SetTaskCompletionRequest,
    state: State<'_, AppState>,
) -> Result<BoardSnapshot, String> {
    let service = state.service().await.map_err(|error| error.to_string())?;
    service
        .set_task_completed(input)
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn set_step_completed(
    input: SetStepCompletionRequest,
    state: State<'_, AppState>,
) -> Result<BoardSnapshot, String> {
    let service = state.service().await.map_err(|error| error.to_string())?;
    service
        .set_step_completed(input)
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn get_task_note(
    input: GetTaskNoteRequest,
    state: State<'_, AppState>,
) -> Result<TaskNote, String> {
    let service = state.service().await.map_err(|error| error.to_string())?;
    service
        .get_task_note(input)
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn open_note_window(
    app: AppHandle,
    input: GetTaskNoteRequest,
) -> Result<(), String> {
    crate::desktop::show_note_window(&app, input.task_id.to_string());
    Ok(())
}

#[tauri::command]
pub fn close_note_window(app: AppHandle) -> Result<(), String> {
    crate::desktop::close_note_window(&app);
    Ok(())
}

#[tauri::command]
pub async fn save_task_note(
    input: SaveTaskNoteRequest,
    state: State<'_, AppState>,
) -> Result<TaskNote, String> {
    let service = state.service().await.map_err(|error| error.to_string())?;
    service
        .save_task_note(input)
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn save_task_image(
    input: SaveTaskImageRequest,
    state: State<'_, AppState>,
) -> Result<SaveTaskImageResult, String> {
    let service = state.service().await.map_err(|error| error.to_string())?;
    service
        .save_task_image(input)
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn get_task_image(
    input: GetTaskImageRequest,
    state: State<'_, AppState>,
) -> Result<TaskImage, String> {
    let service = state.service().await.map_err(|error| error.to_string())?;
    service
        .get_task_image(input)
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn get_storage_settings(state: State<'_, AppState>) -> Result<StorageSettings, String> {
    let service = state.service().await.map_err(|error| error.to_string())?;
    service
        .get_storage_settings()
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn update_storage_location(
    input: UpdateStorageLocationRequest,
    state: State<'_, AppState>,
) -> Result<StorageUpdateResult, String> {
    let service = state.service().await.map_err(|error| error.to_string())?;
    service
        .update_storage_location(input)
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn delete_task(
    input: DeleteTaskRequest,
    state: State<'_, AppState>,
) -> Result<BoardSnapshot, String> {
    let service = state.service().await.map_err(|error| error.to_string())?;
    service
        .delete_task(input)
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn delete_list(
    input: DeleteListRequest,
    state: State<'_, AppState>,
) -> Result<BoardSnapshot, String> {
    let service = state.service().await.map_err(|error| error.to_string())?;
    service
        .delete_list(input)
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn update_list(
    input: UpdateListRequest,
    state: State<'_, AppState>,
) -> Result<BoardSnapshot, String> {
    let service = state.service().await.map_err(|error| error.to_string())?;
    service
        .update_list(input)
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn ai_status(state: State<'_, AppState>) -> AiStatus {
    state.ai().status()
}

#[tauri::command]
pub async fn ai_chat(
    input: AiChatRequest,
    state: State<'_, AppState>,
) -> Result<AiChatResponse, String> {
    state
        .ai()
        .chat(input)
        .await
        .map_err(|error| error.to_string())
}
