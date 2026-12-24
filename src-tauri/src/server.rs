use std::{env, net::SocketAddr};

use tokio::net::TcpListener;
use tracing_subscriber::EnvFilter;

use crate::{http, state::AppState};

pub async fn serve() -> Result<(), Box<dyn std::error::Error>> {
    let filter = EnvFilter::try_from_default_env()
        .unwrap_or_else(|_| EnvFilter::new("day_by_day_lib=info,tower_http=info"));
    let _ = tracing_subscriber::fmt().with_env_filter(filter).try_init();

    let address = env::var("DAY_BY_DAY_API_ADDR")
        .unwrap_or_else(|_| "127.0.0.1:4317".into())
        .parse::<SocketAddr>()?;
    let state = AppState::new().await;
    let listener = TcpListener::bind(address).await?;

    tracing::info!(%address, "Day by Day API listening");
    axum::serve(listener, http::router(state))
        .with_graceful_shutdown(shutdown_signal())
        .await?;
    Ok(())
}

async fn shutdown_signal() {
    let _ = tokio::signal::ctrl_c().await;
}
