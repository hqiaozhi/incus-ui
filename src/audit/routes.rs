use axum::Json;
use axum::extract::{Query, State};
use axum::http::header::{CONTENT_DISPOSITION, CONTENT_TYPE};
use axum::http::{HeaderMap, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use chrono::Utc;
use serde_json::{Value, json};

use crate::auth::AuthUser;
use crate::errors::AppResult;
use crate::infra::state::AppState;

use super::model::{AuditLog, AuditQuery};
use super::repo::{self, AuditFilter};

const DEFAULT_PAGE_SIZE: i64 = 20;
const MAX_PAGE_SIZE: i64 = 100;

pub async fn list_logs(
    State(state): State<AppState>,
    auth: AuthUser,
    Query(query): Query<AuditQuery>,
) -> AppResult<Json<Value>> {
    auth.require_admin()?;
    let filter = AuditFilter::from_query(&query)?;
    let page = query.page.unwrap_or(1).max(1);
    let page_size = query
        .page_size
        .unwrap_or(DEFAULT_PAGE_SIZE)
        .clamp(1, MAX_PAGE_SIZE);
    let (items, total) = repo::list(&state.db, &filter, page, page_size).await?;
    Ok(Json(json!({
        "items": items,
        "total": total,
        "page": page,
        "page_size": page_size,
    })))
}

pub async fn export_logs(
    State(state): State<AppState>,
    auth: AuthUser,
    Query(query): Query<AuditQuery>,
) -> AppResult<Response> {
    auth.require_admin()?;
    let filter = AuditFilter::from_query(&query)?;
    let items = repo::list_for_export(&state.db, &filter).await?;
    let csv = render_csv(&items);
    let filename = format!("audit-logs-{}.csv", Utc::now().format("%Y%m%d-%H%M%S"));
    let mut headers = HeaderMap::new();
    headers.insert(
        CONTENT_TYPE,
        HeaderValue::from_static("text/csv; charset=utf-8"),
    );
    let disposition = HeaderValue::from_str(&format!("attachment; filename=\"{filename}\""))
        .unwrap_or_else(|_| HeaderValue::from_static("attachment; filename=\"audit-logs.csv\""));
    headers.insert(CONTENT_DISPOSITION, disposition);
    Ok((StatusCode::OK, headers, csv).into_response())
}

fn render_csv(items: &[AuditLog]) -> String {
    let mut output = String::from("\u{feff}");
    output.push_str(
        "id,created_at,username,role,module,action,resource,project,http_method,request_path,\
query_string,ip,user_agent,status_code,success,error,duration_ms\r\n",
    );
    for item in items {
        let fields = [
            item.id.to_string(),
            item.created_at.clone(),
            item.username.clone(),
            item.role.clone(),
            item.module.clone(),
            item.action.clone(),
            item.resource.clone(),
            item.project.clone(),
            item.http_method.clone(),
            item.request_path.clone(),
            item.query_string.clone(),
            item.ip.clone(),
            item.user_agent.clone(),
            item.status_code.to_string(),
            item.success.to_string(),
            item.error.clone(),
            item.duration_ms.to_string(),
        ];
        let row = fields
            .iter()
            .map(|field| csv_cell(field))
            .collect::<Vec<_>>()
            .join(",");
        output.push_str(&row);
        output.push_str("\r\n");
    }
    output
}

/// 转义 CSV 单元格，并对公式注入前缀加单引号。
fn csv_cell(value: &str) -> String {
    let mut cell = value.to_string();
    let trimmed = cell.trim_start();
    if trimmed.starts_with(['=', '+', '-', '@', '\t', '\r']) {
        cell.insert(0, '\'');
    }
    format!("\"{}\"", cell.replace('"', "\"\""))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_log() -> AuditLog {
        AuditLog {
            id: 1,
            created_at: "2026-12-27T10:00:00.000Z".into(),
            user_id: Some(1),
            username: "admin".into(),
            role: "admin".into(),
            module: "instances".into(),
            action: "instance.state".into(),
            resource: "demo".into(),
            project: "default".into(),
            http_method: "POST".into(),
            request_path: "/api/incus/1.0/instances/demo/state".into(),
            query_string: "project=default".into(),
            ip: "127.0.0.1".into(),
            user_agent: "test-agent".into(),
            status_code: 200,
            success: true,
            error: String::new(),
            duration_ms: 12,
        }
    }

    #[test]
    fn renders_csv_with_header_and_bom() {
        let csv = render_csv(&[sample_log()]);
        assert!(csv.starts_with('\u{feff}'));
        assert!(csv.contains("created_at"));
        assert!(csv.contains("\"instance.state\""));
        assert!(csv.contains("\"200\""));
    }

    #[test]
    fn escapes_quotes_and_formula_prefixes() {
        assert_eq!(csv_cell("a\"b"), "\"a\"\"b\"");
        assert_eq!(csv_cell("=SUM(A1)"), "\"'=SUM(A1)\"");
        assert_eq!(csv_cell("+1"), "\"'+1\"");
    }
}
