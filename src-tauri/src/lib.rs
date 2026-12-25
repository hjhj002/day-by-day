pub mod ai;
pub mod commands;
pub mod desktop;
pub mod domain;
pub mod error;
pub mod http;
pub mod repository;
pub mod server;
pub mod service;
pub mod state;

pub use commands::{
    ai_chat, ai_status, create_list, create_task, delete_list, delete_task, get_board,
    get_storage_settings, get_task_note, list_applications, open_task_resource, save_task_note,
    set_step_completed, set_task_completed, update_list, update_storage_location, update_task,
};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let state = tauri::async_runtime::block_on(state::AppState::new());

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(state)
        .setup(|app| {
            desktop::create_overlay_window(app.handle());
            desktop::start(app.handle().clone());
            Ok(())
        })
        .on_window_event(|window, event| {
            // Keep the tray app and the danmaku overlay alive; the tray menu
            // brings the main window back.
            if window.label() == "main" {
                if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            get_board,
            create_task,
            update_task,
            open_task_resource,
            list_applications,
            create_list,
            set_task_completed,
            set_step_completed,
            get_task_note,
            save_task_note,
            get_storage_settings,
            update_storage_location,
            delete_task,
            delete_list,
            update_list,
            ai_status,
            ai_chat
        ])
        .run(tauri::generate_context!())
        .expect("error while running Day by Day");
}
