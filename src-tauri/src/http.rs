use axum::{
    Json, Router,
    extract::{Path, State as AxumState},
    http::Method,
    routing::{delete, get, patch, post, put},
};
use serde_json::{Value, json};
use tower_http::cors::{Any, CorsLayer};
use uuid::Uuid;

use crate::{
    domain::{
        AiChatRequest, AiChatResponse, AiStatus, ApplicationInfo, BoardSnapshot, CreateListRequest,
        CreateTaskRequest, DeleteListRequest, DeleteTaskRequest, GetTaskImageRequest,
        GetTaskNoteRequest, OpenTaskResourceRequest, Priority, SaveTaskImageRequest,
        SaveTaskImageResult, SaveTaskNoteRequest, SetStepCompletionRequest,
        SetTaskCompletionRequest, StorageSettings, StorageUpdateResult, TaskImage, TaskNote,
        UpdateListRequest, UpdateStorageLocationRequest, UpdateTaskRequest, WhenKind,
    },
    error::AppError,
    state::AppState,
};

pub fn router(state: AppState) -> Router {
    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_headers(Any)
        .allow_methods([
            Method::GET,
            Method::POST,
            Method::PATCH,
            Method::PUT,
            Method::DELETE,
        ]);

    Router::new()
        .route("/api/health", get(health))
        .route("/api/board", get(get_board))
        .route("/api/tasks", post(create_task))
        .route("/api/tasks/{task_id}/completion", patch(set_task_completed))
        .route("/api/lists", post(create_list))
        .route("/api/steps/{step_id}/completion", patch(set_step_completed))
        .route("/api/tasks/{task_id}/note", get(get_task_note))
        .route("/api/tasks/{task_id}/note", put(save_task_note))
        .route("/api/tasks/{task_id}/images", post(save_task_image))
        .route("/api/tasks/{task_id}/images/{name}", get(get_task_image))
        .route("/api/settings/storage", get(get_storage_settings))
        .route("/api/settings/storage", put(update_storage_location))
        .route(
            "/api/tasks/{task_id}",
            delete(delete_task).patch(update_task),
        )
        .route("/api/tasks/{task_id}/open", post(open_task_resource))
        .route("/api/applications", get(list_applications))
        .route("/api/lists/{list_id}", delete(delete_list))
        .route("/api/lists/{list_id}", patch(update_list))
        .route("/api/ai/status", get(ai_status))
        .route("/api/ai/chat", post(ai_chat))
        .layer(cors)
        .with_state(state)
}

async fn health(AxumState(state): AxumState<AppState>) -> Result<Json<Value>, AppError> {
    state.service().await?.ping().await?;
    Ok(Json(json!({
        "status": "ok",
        "database": "postgresql"
    })))
}

async fn get_board(AxumState(state): AxumState<AppState>) -> Result<Json<BoardSnapshot>, AppError> {
    Ok(Json(state.service().await?.board().await?))
}

async fn create_task(
    AxumState(state): AxumState<AppState>,
    Json(input): Json<CreateTaskRequest>,
) -> Result<Json<BoardSnapshot>, AppError> {
    Ok(Json(state.service().await?.create_task(input).await?))
}

async fn create_list(
    AxumState(state): AxumState<AppState>,
    Json(input): Json<CreateListRequest>,
) -> Result<Json<BoardSnapshot>, AppError> {
    Ok(Json(state.service().await?.create_list(input).await?))
}

async fn update_task(
    AxumState(state): AxumState<AppState>,
    Path(task_id): Path<Uuid>,
    Json(body): Json<UpdateTaskBody>,
) -> Result<Json<BoardSnapshot>, AppError> {
    Ok(Json(
        state
            .service()
            .await?
            .update_task(UpdateTaskRequest {
                task_id,
                title: body.title,
                list_id: body.list_id,
                when_kind: body.when_kind,
                priority: body.priority,
                time: body.time,
                end_time: body.end_time,
                resources: body.resources,
                create_folder: body.create_folder,
            })
            .await?,
    ))
}

#[derive(Debug, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct UpdateTaskBody {
    title: String,
    list_id: Uuid,
    #[serde(rename = "when")]
    when_kind: WhenKind,
    priority: Priority,
    time: Option<String>,
    end_time: Option<String>,
    #[serde(default)]
    resources: Vec<crate::domain::TaskResourceInput>,
    #[serde(default)]
    create_folder: bool,
}

async fn open_task_resource(
    AxumState(state): AxumState<AppState>,
    Path(task_id): Path<Uuid>,
    Json(body): Json<OpenResourceBody>,
) -> Result<Json<Value>, AppError> {
    state
        .service()
        .await?
        .open_task_resource(OpenTaskResourceRequest {
            task_id,
            resource_id: body.resource_id,
        })
        .await?;
    Ok(Json(json!({ "ok": true })))
}

#[derive(Debug, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct OpenResourceBody {
    resource_id: Uuid,
}

async fn list_applications() -> Json<Vec<ApplicationInfo>> {
    Json(crate::service::list_installed_applications())
}

async fn set_task_completed(
    AxumState(state): AxumState<AppState>,
    Path(task_id): Path<Uuid>,
    Json(body): Json<CompletionBody>,
) -> Result<Json<BoardSnapshot>, AppError> {
    Ok(Json(
        state
            .service()
            .await?
            .set_task_completed(SetTaskCompletionRequest {
                task_id,
                completed: body.completed,
            })
            .await?,
    ))
}

async fn set_step_completed(
    AxumState(state): AxumState<AppState>,
    Path(step_id): Path<Uuid>,
    Json(body): Json<StepCompletionBody>,
) -> Result<Json<BoardSnapshot>, AppError> {
    Ok(Json(
        state
            .service()
            .await?
            .set_step_completed(SetStepCompletionRequest {
                step_id,
                done: body.done,
            })
            .await?,
    ))
}

#[derive(Debug, serde::Deserialize)]
struct CompletionBody {
    completed: bool,
}

#[derive(Debug, serde::Deserialize)]
struct StepCompletionBody {
    done: bool,
}

async fn get_task_note(
    AxumState(state): AxumState<AppState>,
    Path(task_id): Path<Uuid>,
) -> Result<Json<TaskNote>, AppError> {
    Ok(Json(
        state
            .service()
            .await?
            .get_task_note(GetTaskNoteRequest { task_id })
            .await?,
    ))
}

async fn save_task_note(
    AxumState(state): AxumState<AppState>,
    Path(task_id): Path<Uuid>,
    Json(body): Json<NoteBody>,
) -> Result<Json<TaskNote>, AppError> {
    Ok(Json(
        state
            .service()
            .await?
            .save_task_note(SaveTaskNoteRequest {
                task_id,
                content: body.content,
            })
            .await?,
    ))
}

#[derive(Debug, serde::Deserialize)]
struct NoteBody {
    content: String,
}

async fn save_task_image(
    AxumState(state): AxumState<AppState>,
    Path(task_id): Path<Uuid>,
    Json(body): Json<SaveImageBody>,
) -> Result<Json<SaveTaskImageResult>, AppError> {
    Ok(Json(
        state
            .service()
            .await?
            .save_task_image(SaveTaskImageRequest {
                task_id,
                mime: body.mime,
                data_base64: body.data_base64,
            })
            .await?,
    ))
}

#[derive(Debug, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct SaveImageBody {
    mime: String,
    data_base64: String,
}

async fn get_task_image(
    AxumState(state): AxumState<AppState>,
    Path((task_id, name)): Path<(Uuid, String)>,
) -> Result<Json<TaskImage>, AppError> {
    Ok(Json(
        state
            .service()
            .await?
            .get_task_image(GetTaskImageRequest { task_id, name })
            .await?,
    ))
}

async fn get_storage_settings(
    AxumState(state): AxumState<AppState>,
) -> Result<Json<StorageSettings>, AppError> {
    Ok(Json(state.service().await?.get_storage_settings().await?))
}

async fn update_storage_location(
    AxumState(state): AxumState<AppState>,
    Json(input): Json<UpdateStorageLocationRequest>,
) -> Result<Json<StorageUpdateResult>, AppError> {
    Ok(Json(
        state
            .service()
            .await?
            .update_storage_location(input)
            .await?,
    ))
}

async fn delete_task(
    AxumState(state): AxumState<AppState>,
    Path(task_id): Path<Uuid>,
) -> Result<Json<BoardSnapshot>, AppError> {
    Ok(Json(
        state
            .service()
            .await?
            .delete_task(DeleteTaskRequest { task_id })
            .await?,
    ))
}

async fn delete_list(
    AxumState(state): AxumState<AppState>,
    Path(list_id): Path<Uuid>,
) -> Result<Json<BoardSnapshot>, AppError> {
    Ok(Json(
        state
            .service()
            .await?
            .delete_list(DeleteListRequest { list_id })
            .await?,
    ))
}

async fn update_list(
    AxumState(state): AxumState<AppState>,
    Path(list_id): Path<Uuid>,
    Json(body): Json<UpdateListBody>,
) -> Result<Json<BoardSnapshot>, AppError> {
    Ok(Json(
        state
            .service()
            .await?
            .update_list(UpdateListRequest {
                list_id,
                name: body.name,
                color: body.color,
            })
            .await?,
    ))
}

#[derive(Debug, serde::Deserialize)]
struct UpdateListBody {
    name: String,
    color: String,
}

async fn ai_status(AxumState(state): AxumState<AppState>) -> Json<AiStatus> {
    Json(state.ai().status())
}

async fn ai_chat(
    AxumState(state): AxumState<AppState>,
    Json(input): Json<AiChatRequest>,
) -> Result<Json<AiChatResponse>, AppError> {
    Ok(Json(state.ai().chat(input).await?))
}
