use std::{env, path::PathBuf, sync::Arc};

use tokio::sync::RwLock;

use crate::{ai::AiService, error::AppError, service::TodoService};

#[derive(Debug, Clone)]
struct DatabaseConfig {
    url: String,
    vault_dir: PathBuf,
}

impl DatabaseConfig {
    fn from_env() -> Self {
        dotenvy::dotenv().ok();
        let url = env::var("DATABASE_URL").unwrap_or_else(|_| {
            let user = env::var("USER")
                .or_else(|_| env::var("USERNAME"))
                .unwrap_or_else(|_| "postgres".into());
            format!("postgres://{user}@127.0.0.1:5432/day_by_day")
        });
        let home = env::var("HOME")
            .or_else(|_| env::var("USERPROFILE"))
            .map(PathBuf::from)
            .unwrap_or_else(|_| PathBuf::from("."));
        let vault_dir = match env::var("DAY_BY_DAY_VAULT_DIR") {
            Ok(value) if value.starts_with("~/") => home.join(&value[2..]),
            Ok(value) => PathBuf::from(value),
            Err(_) => home.join("Documents").join("Day by Day"),
        };
        Self { url, vault_dir }
    }
}

#[derive(Clone)]
pub struct AppState {
    config: DatabaseConfig,
    service: Arc<RwLock<Option<TodoService>>>,
    ai: AiService,
}

impl AppState {
    pub async fn new() -> Self {
        let config = DatabaseConfig::from_env();
        let service = match TodoService::connect(&config.url, config.vault_dir.clone()).await {
            Ok(service) => Some(service),
            Err(error) => {
                tracing::error!(%error, "PostgreSQL connection failed during startup");
                None
            }
        };
        Self {
            config,
            service: Arc::new(RwLock::new(service)),
            ai: AiService::from_env(),
        }
    }

    pub async fn service(&self) -> Result<TodoService, AppError> {
        if let Some(service) = self.service.read().await.clone() {
            return Ok(service);
        }
        let service = TodoService::connect(&self.config.url, self.config.vault_dir.clone()).await?;
        *self.service.write().await = Some(service.clone());
        Ok(service)
    }

    pub fn ai(&self) -> AiService {
        self.ai.clone()
    }
}
