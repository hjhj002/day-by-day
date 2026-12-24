use langchain_rust::{
    language_models::llm::LLM,
    llm::{OpenAI, OpenAIConfig},
};

use crate::{
    domain::{AiChatRequest, AiChatResponse, AiStatus},
    error::AppError,
};

#[derive(Debug, Clone)]
pub struct AiService {
    api_key: Option<String>,
    api_base: String,
    model: String,
}

impl AiService {
    pub fn from_env() -> Self {
        dotenvy::dotenv().ok();
        let api_key = std::env::var("OPENAI_API_KEY")
            .ok()
            .map(|value| value.trim().to_string())
            .filter(|value| !value.is_empty());
        let api_base =
            std::env::var("OPENAI_BASE_URL").unwrap_or_else(|_| "https://api.openai.com/v1".into());
        let model = std::env::var("OPENAI_MODEL").unwrap_or_else(|_| "gpt-4o-mini".into());
        Self {
            api_key,
            api_base,
            model,
        }
    }

    pub fn status(&self) -> AiStatus {
        AiStatus {
            configured: self.api_key.is_some(),
            provider: "LangChain · OpenAI-compatible".into(),
            model: self.model.clone(),
        }
    }

    pub async fn chat(&self, request: AiChatRequest) -> Result<AiChatResponse, AppError> {
        let prompt = request.prompt.trim();
        if prompt.is_empty() {
            return Err(AppError::Validation("AI 提示词不能为空".into()));
        }
        if prompt.len() > 32 * 1024 {
            return Err(AppError::Validation("AI 提示词不能超过 32 KB".into()));
        }
        let api_key = self.api_key.as_ref().ok_or_else(|| {
            AppError::Validation("尚未配置 LangChain 模型：请在 .env 中设置 OPENAI_API_KEY".into())
        })?;
        let config = OpenAIConfig::new()
            .with_api_key(api_key)
            .with_api_base(&self.api_base);
        let model = OpenAI::new(config).with_model(&self.model);
        let grounded_prompt = format!(
            "你是 Day by Day 的任务规划助手。请优先给出清晰、可执行的中文建议，不要虚构用户数据。\n\n用户请求：\n{prompt}"
        );
        let content = model
            .invoke(&grounded_prompt)
            .await
            .map_err(|error| AppError::Ai(error.to_string()))?;
        Ok(AiChatResponse {
            content,
            model: self.model.clone(),
        })
    }
}
