use std::{
    sync::atomic::{AtomicBool, Ordering},
    time::Duration,
};

use tauri::{
    AppHandle, Emitter, Manager, WebviewUrl, WebviewWindowBuilder,
    image::Image,
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::TrayIconBuilder,
};

use crate::{domain::Task, state::AppState};

const TRAY_ID: &str = "day-by-day-tray";
const OVERLAY_WINDOW_LABEL: &str = "danmaku";
const NOTE_WINDOW_LABEL: &str = "note";

/// Set to true right before the note window is closed programmatically, so the
/// close-request handler knows the webview already saved its pending content.
static NOTE_CLOSE_ALLOWED: AtomicBool = AtomicBool::new(false);

/// Returns true when the close request was consumed by the save-then-close flow.
pub fn intercept_note_close(app: &AppHandle) -> bool {
    if NOTE_CLOSE_ALLOWED.swap(false, Ordering::SeqCst) {
        return false;
    }
    let _ = app.emit_to(NOTE_WINDOW_LABEL, "note:save-now", ());
    true
}

/// Opens (or reuses) the standalone Markdown window for a task.
pub fn show_note_window(app: &AppHandle, task_id: String) {
    if let Some(window) = app.get_webview_window(NOTE_WINDOW_LABEL) {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
        let _ = app.emit_to(NOTE_WINDOW_LABEL, "note:open", task_id);
        return;
    }
    let url = WebviewUrl::App(format!("note.html#{task_id}").into());
    let built = WebviewWindowBuilder::new(app, NOTE_WINDOW_LABEL, url)
        .title("Day by Day · 任务记录")
        .inner_size(1080.0, 760.0)
        .min_inner_size(720.0, 480.0)
        .center()
        .build();
    match built {
        Ok(window) => {
            let _ = window.set_focus();
        }
        Err(error) => tracing::error!(%error, "failed to create the note window"),
    }
}

/// Closes the standalone Markdown window after the webview saved its content.
pub fn close_note_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window(NOTE_WINDOW_LABEL) {
        NOTE_CLOSE_ALLOWED.store(true, Ordering::SeqCst);
        let _ = window.close();
    }
}

/// Keeps the fullscreen overlay pinned to the primary monitor, so the danmaku
/// keeps floating above other software after resolution or display changes.
pub fn sync_overlay_geometry(app: &AppHandle) {
    let Some(window) = app.get_webview_window(OVERLAY_WINDOW_LABEL) else {
        return;
    };
    let Some(monitor) = app
        .primary_monitor()
        .ok()
        .flatten()
        .or_else(|| {
            app.available_monitors()
                .ok()
                .and_then(|mut list| list.drain(..).next())
        })
    else {
        return;
    };
    let scale = monitor.scale_factor();
    let position = monitor.position().to_logical::<f64>(scale);
    let size = monitor.size().to_logical::<f64>(scale);
    let _ = window.set_size(tauri::LogicalSize::new(size.width, size.height));
    let _ = window.set_position(tauri::LogicalPosition::new(position.x, position.y));
}

/// Creates the click-through, always-on-top window that draws danmaku across
/// the whole primary screen. It stays transparent whenever there is no message.
pub fn create_overlay_window(app: &AppHandle) {
    if app.get_webview_window(OVERLAY_WINDOW_LABEL).is_some() {
        return;
    }
    let monitor = app.primary_monitor().ok().flatten().or_else(|| {
        app.available_monitors()
            .ok()
            .and_then(|mut list| list.drain(..).next())
    });
    let (x, y, width, height) = match monitor {
        Some(monitor) => {
            let scale = monitor.scale_factor();
            let position = monitor.position().to_logical::<f64>(scale);
            let size = monitor.size().to_logical::<f64>(scale);
            (position.x, position.y, size.width, size.height)
        }
        None => (0.0, 0.0, 1440.0, 900.0),
    };
    let built = WebviewWindowBuilder::new(
        app,
        OVERLAY_WINDOW_LABEL,
        WebviewUrl::App("danmaku.html".into()),
    )
    .title("Day by Day · 弹幕")
    .inner_size(width, height)
    .position(x, y)
    .decorations(false)
    .transparent(true)
    .always_on_top(true)
    .skip_taskbar(true)
    .shadow(false)
    .resizable(false)
    .maximizable(false)
    .minimizable(false)
    .closable(false)
    .focused(false)
    .visible_on_all_workspaces(true)
    .visible(true)
    .build();
    match built {
        Ok(window) => {
            if let Err(error) = window.set_ignore_cursor_events(true) {
                tracing::warn!(%error, "failed to make danmaku window click-through");
            }
        }
        Err(error) => tracing::error!(%error, "failed to create fullscreen danmaku window"),
    }
}

pub fn start(app: AppHandle) {
    if let Err(error) = create_tray(&app) {
        tracing::error!(%error, "failed to create macOS menu bar tray");
        return;
    }
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(Duration::from_secs(3)).await;
        sync_overlay_geometry(&app);
        let mut ticker = tokio::time::interval(Duration::from_secs(8));
        loop {
            ticker.tick().await;
            sync_overlay_geometry(&app);
            let state = app.state::<AppState>().inner().clone();
            let Ok(service) = state.service().await else {
                continue;
            };
            if let Ok(tasks) = service.upcoming_tasks(5).await {
                if let Err(error) = update_tray(&app, &tasks) {
                    tracing::warn!(%error, "failed to refresh tray menu");
                }
            }
            if let Ok(prompts) = service.claim_due_prompts().await {
                for prompt in prompts {
                    let _ = app.emit("task:due", prompt);
                }
            }
        }
    });
}

fn create_tray(app: &AppHandle) -> tauri::Result<()> {
    let menu = Menu::new(app)?;
    TrayIconBuilder::with_id(TRAY_ID)
        .icon_templated(tray_icon())
        .tooltip("Day by Day · 接下来 5 项任务")
        .menu(&menu)
        .on_menu_event(|app, event| {
            let id = event.id().as_ref();
            if let Some(task_id) = id.strip_prefix("task:") {
                show_main_window(app);
                let _ = app.emit("tray:open-task", task_id.to_string());
            } else if id == "open" {
                show_main_window(app);
            } else if id == "quit" {
                app.exit(0);
            }
        })
        .build(app)?;
    Ok(())
}

fn update_tray(app: &AppHandle, tasks: &[Task]) -> tauri::Result<()> {
    let menu = Menu::new(app)?;
    let header = MenuItem::with_id(
        app,
        "header",
        if tasks.is_empty() {
            "今天没有待完成的任务"
        } else {
            "最近 5 项任务"
        },
        false,
        None::<&str>,
    )?;
    menu.append(&header)?;
    for task in tasks {
        let time = match (&task.time, &task.end_time) {
            (Some(start), Some(end)) => format!("{start}–{end}"),
            (Some(start), None) => start.clone(),
            _ => match task.when_kind.as_str() {
                "today" => "今天".into(),
                "tomorrow" => "明天".into(),
                _ => "待安排".into(),
            },
        };
        let short_title: String = task.title.chars().take(28).collect();
        let label = format!("{time}   {short_title}");
        let item = MenuItem::with_id(app, format!("task:{}", task.id), label, true, None::<&str>)?;
        menu.append(&item)?;
    }
    menu.append(&PredefinedMenuItem::separator(app)?)?;
    menu.append(&MenuItem::with_id(
        app,
        "open",
        "打开 Day by Day",
        true,
        None::<&str>,
    )?)?;
    menu.append(&MenuItem::with_id(
        app,
        "quit",
        "退出 Day by Day",
        true,
        None::<&str>,
    )?)?;
    if let Some(tray) = app.tray_by_id(TRAY_ID) {
        tray.set_menu(Some(menu))?;
    }
    Ok(())
}

fn show_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

fn tray_icon() -> Image<'static> {
    const SIZE: usize = 28;
    let mut rgba = vec![0_u8; SIZE * SIZE * 4];
    for y in 0..SIZE {
        for x in 0..SIZE {
            let dx = x as f32 - 14.0;
            let dy = y as f32 - 14.0;
            let distance = (dx * dx + dy * dy).sqrt();
            let ring = (7.0..=10.0).contains(&distance);
            let check_diagonal = (x >= 8 && x <= 12 && y == 20 - (x - 8))
                || (x >= 12 && x <= 20 && y == 12 + (20 - x));
            if ring || check_diagonal {
                let index = (y * SIZE + x) * 4;
                rgba[index] = 255;
                rgba[index + 1] = 255;
                rgba[index + 2] = 255;
                rgba[index + 3] = 255;
            }
        }
    }
    Image::new_owned(rgba, SIZE as u32, SIZE as u32)
}
