use axum::http::HeaderMap;
use axum::http::header::USER_AGENT;
use serde::{Deserialize, Serialize};

use crate::auth::{Role, User};

/// 审计日志记录，覆盖操作主体、行为、目标、结果与客户端信息。
#[derive(Debug, Clone, Serialize, sqlx::FromRow)]
pub struct AuditLog {
    pub id: i64,
    pub created_at: String,
    pub user_id: Option<i64>,
    pub username: String,
    pub role: String,
    pub module: String,
    pub action: String,
    pub resource: String,
    pub project: String,
    pub http_method: String,
    pub request_path: String,
    pub query_string: String,
    pub ip: String,
    pub user_agent: String,
    pub status_code: i64,
    pub success: bool,
    pub error: String,
    pub duration_ms: i64,
}

#[derive(Debug, Clone)]
pub struct AuditActor {
    pub user_id: Option<i64>,
    pub username: String,
    pub role: String,
    pub ip: String,
    pub user_agent: String,
}

impl AuditActor {
    pub fn anonymous(ip: impl Into<String>, user_agent: impl Into<String>) -> Self {
        Self {
            user_id: None,
            username: String::new(),
            role: String::new(),
            ip: ip.into(),
            user_agent: user_agent.into(),
        }
    }

    pub fn from_user(user: &User, ip: impl Into<String>, user_agent: impl Into<String>) -> Self {
        Self {
            user_id: Some(user.id),
            username: user.username.clone(),
            role: match user.role {
                Role::Admin => "admin".to_string(),
                Role::User => "user".to_string(),
            },
            ip: ip.into(),
            user_agent: user_agent.into(),
        }
    }

    pub fn with_username(mut self, username: impl Into<String>) -> Self {
        self.username = username.into();
        self
    }
}

#[derive(Debug, Clone)]
pub struct AuditEvent {
    pub actor: AuditActor,
    pub module: String,
    pub action: String,
    pub resource: String,
    pub project: String,
    pub method: String,
    pub path: String,
    pub query_string: String,
    pub status_code: u16,
    pub success: bool,
    pub error: String,
    pub duration_ms: u64,
}

impl AuditEvent {
    pub fn new(
        actor: AuditActor,
        module: impl Into<String>,
        action: impl Into<String>,
        method: impl Into<String>,
        path: impl Into<String>,
    ) -> Self {
        Self {
            actor,
            module: module.into(),
            action: action.into(),
            resource: String::new(),
            project: String::new(),
            method: method.into(),
            path: path.into(),
            query_string: String::new(),
            status_code: 0,
            success: true,
            error: String::new(),
            duration_ms: 0,
        }
    }

    pub fn resource(mut self, resource: impl Into<String>) -> Self {
        self.resource = resource.into();
        self
    }

    pub fn project(mut self, project: impl Into<String>) -> Self {
        self.project = project.into();
        self
    }

    pub fn query_string(mut self, query: impl Into<String>) -> Self {
        self.query_string = query.into();
        self
    }

    pub fn outcome(mut self, status_code: u16, success: bool, error: impl Into<String>) -> Self {
        self.status_code = status_code;
        self.success = success;
        self.error = error.into();
        self
    }

    pub fn duration_ms(mut self, duration_ms: u64) -> Self {
        self.duration_ms = duration_ms;
        self
    }
}

#[derive(Debug, Deserialize, Default)]
pub struct AuditQuery {
    pub page: Option<i64>,
    pub page_size: Option<i64>,
    pub username: Option<String>,
    pub module: Option<String>,
    pub action: Option<String>,
    pub success: Option<String>,
    pub keyword: Option<String>,
    pub project: Option<String>,
    pub from: Option<String>,
    pub to: Option<String>,
}

pub fn header_user_agent(headers: &HeaderMap) -> String {
    headers
        .get(USER_AGENT)
        .and_then(|value| value.to_str().ok())
        .unwrap_or_default()
        .to_string()
}
