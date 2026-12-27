use chrono::{DateTime, Duration, NaiveDate, SecondsFormat, Utc};
use sqlx::{QueryBuilder, Sqlite, SqlitePool};

use crate::errors::{AppError, AppResult};

use super::model::{AuditEvent, AuditLog, AuditQuery};

const EXPORT_LIMIT: i64 = 10_000;

#[derive(Debug, Clone, Default)]
pub struct AuditFilter {
    pub username: Option<String>,
    pub module: Option<String>,
    pub action: Option<String>,
    pub success: Option<bool>,
    pub keyword: Option<String>,
    pub project: Option<String>,
    pub from: Option<String>,
    pub to: Option<String>,
}

impl AuditFilter {
    pub fn from_query(query: &AuditQuery) -> AppResult<Self> {
        let success = match normalized(query.success.as_deref()) {
            Some("true") | Some("1") => Some(true),
            Some("false") | Some("0") => Some(false),
            Some(_) => {
                return Err(AppError::BadRequest(
                    "invalid success filter, expected true or false".into(),
                ));
            }
            None => None,
        };
        Ok(Self {
            username: normalized(query.username.as_deref()).map(str::to_string),
            module: normalized(query.module.as_deref()).map(str::to_string),
            action: normalized(query.action.as_deref()).map(str::to_string),
            success,
            keyword: normalized(query.keyword.as_deref()).map(str::to_string),
            project: normalized(query.project.as_deref()).map(str::to_string),
            from: normalize_time(query.from.as_deref(), false)?,
            to: normalize_time(query.to.as_deref(), true)?,
        })
    }
}

fn normalized(value: Option<&str>) -> Option<&str> {
    value.map(str::trim).filter(|item| !item.is_empty())
}

fn normalize_time(value: Option<&str>, end_of_day: bool) -> AppResult<Option<String>> {
    let Some(raw) = normalized(value) else {
        return Ok(None);
    };
    if let Ok(parsed) = DateTime::parse_from_rfc3339(raw) {
        return Ok(Some(
            parsed
                .with_timezone(&Utc)
                .to_rfc3339_opts(SecondsFormat::Millis, true),
        ));
    }
    if let Ok(date) = NaiveDate::parse_from_str(raw, "%Y-%m-%d")
        && let Some(datetime) = if end_of_day {
            date.and_hms_milli_opt(23, 59, 59, 999)
        } else {
            date.and_hms_milli_opt(0, 0, 0, 0)
        }
    {
        return Ok(Some(
            datetime
                .and_utc()
                .to_rfc3339_opts(SecondsFormat::Millis, true),
        ));
    }
    Err(AppError::BadRequest(format!(
        "invalid time filter `{raw}`, expected RFC3339 or YYYY-MM-DD"
    )))
}

fn timestamp() -> String {
    Utc::now().to_rfc3339_opts(SecondsFormat::Millis, true)
}

fn clean(value: &str, max_chars: usize) -> String {
    value.chars().take(max_chars).collect()
}

pub async fn insert(pool: &SqlitePool, event: &AuditEvent) -> AppResult<()> {
    sqlx::query(
        "INSERT INTO audit_logs (created_at, user_id, username, role, module, action, resource, \
         project, http_method, request_path, query_string, ip, user_agent, status_code, success, \
         error, duration_ms) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(timestamp())
    .bind(event.actor.user_id)
    .bind(clean(&event.actor.username, 128))
    .bind(clean(&event.actor.role, 16))
    .bind(clean(&event.module, 64))
    .bind(clean(&event.action, 128))
    .bind(clean(&event.resource, 512))
    .bind(clean(&event.project, 128))
    .bind(clean(&event.method, 16))
    .bind(clean(&event.path, 1024))
    .bind(clean(&event.query_string, 1024))
    .bind(clean(&event.actor.ip, 64))
    .bind(clean(&event.actor.user_agent, 512))
    .bind(i64::from(event.status_code))
    .bind(event.success)
    .bind(clean(&event.error, 512))
    .bind(i64::try_from(event.duration_ms).unwrap_or(i64::MAX))
    .execute(pool)
    .await?;
    Ok(())
}

/// 写入审计日志；失败只记录告警，不影响主业务请求。
pub async fn record(pool: &SqlitePool, event: &AuditEvent) {
    if let Err(err) = insert(pool, event).await {
        tracing::warn!(error = %err, "failed to write audit log");
    }
}

fn escape_like(value: &str) -> String {
    let escaped = value
        .replace('\\', "\\\\")
        .replace('%', "\\%")
        .replace('_', "\\_");
    format!("%{escaped}%")
}

fn push_filters(qb: &mut QueryBuilder<'_, Sqlite>, filter: &AuditFilter) {
    qb.push(" WHERE 1 = 1");
    if let Some(username) = &filter.username {
        qb.push(" AND username LIKE ");
        qb.push_bind(escape_like(username));
        qb.push(" ESCAPE '\\'");
    }
    if let Some(module) = &filter.module {
        qb.push(" AND module = ");
        qb.push_bind(module.clone());
    }
    if let Some(action) = &filter.action {
        qb.push(" AND action = ");
        qb.push_bind(action.clone());
    }
    if let Some(success) = filter.success {
        qb.push(" AND success = ");
        qb.push_bind(i64::from(success));
    }
    if let Some(project) = &filter.project {
        qb.push(" AND project = ");
        qb.push_bind(project.clone());
    }
    if let Some(from) = &filter.from {
        qb.push(" AND created_at >= ");
        qb.push_bind(from.clone());
    }
    if let Some(to) = &filter.to {
        qb.push(" AND created_at <= ");
        qb.push_bind(to.clone());
    }
    if let Some(keyword) = &filter.keyword {
        let pattern = escape_like(keyword);
        qb.push(" AND (");
        for (index, column) in [
            "username",
            "module",
            "action",
            "resource",
            "project",
            "request_path",
            "query_string",
            "ip",
            "user_agent",
            "error",
        ]
        .iter()
        .enumerate()
        {
            if index > 0 {
                qb.push(" OR ");
            }
            qb.push(*column);
            qb.push(" LIKE ");
            qb.push_bind(pattern.clone());
            qb.push(" ESCAPE '\\'");
        }
        qb.push(")");
    }
}

const SELECT_COLUMNS: &str = "SELECT id, created_at, user_id, username, role, module, action, \
     resource, project, http_method, request_path, query_string, ip, user_agent, status_code, \
     success, error, duration_ms FROM audit_logs";

pub async fn list(
    pool: &SqlitePool,
    filter: &AuditFilter,
    page: i64,
    page_size: i64,
) -> AppResult<(Vec<AuditLog>, i64)> {
    let mut count_query = QueryBuilder::new("SELECT COUNT(*) FROM audit_logs");
    push_filters(&mut count_query, filter);
    let total: i64 = count_query.build_query_scalar().fetch_one(pool).await?;

    let mut query = QueryBuilder::new(SELECT_COLUMNS);
    push_filters(&mut query, filter);
    query.push(" ORDER BY id DESC LIMIT ");
    query.push_bind(page_size);
    query.push(" OFFSET ");
    query.push_bind((page - 1).max(0) * page_size);
    let items = query.build_query_as::<AuditLog>().fetch_all(pool).await?;
    Ok((items, total))
}

pub async fn list_for_export(pool: &SqlitePool, filter: &AuditFilter) -> AppResult<Vec<AuditLog>> {
    let mut query = QueryBuilder::new(SELECT_COLUMNS);
    push_filters(&mut query, filter);
    query.push(" ORDER BY id DESC LIMIT ");
    query.push_bind(EXPORT_LIMIT);
    let items = query.build_query_as::<AuditLog>().fetch_all(pool).await?;
    Ok(items)
}

pub async fn cleanup_expired(pool: &SqlitePool, retention_days: i64) -> AppResult<u64> {
    let cutoff = (Utc::now() - Duration::days(retention_days.max(1)))
        .to_rfc3339_opts(SecondsFormat::Millis, true);
    let result = sqlx::query("DELETE FROM audit_logs WHERE created_at < ?")
        .bind(cutoff)
        .execute(pool)
        .await?;
    Ok(result.rows_affected())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn escapes_like_wildcards() {
        assert_eq!(escape_like("a%b_c\\d"), "%a\\%b\\_c\\\\d%");
    }

    #[test]
    fn normalizes_time_filters() {
        let from = normalize_time(Some("2026-12-27T10:00:00+08:00"), false)
            .expect("valid time")
            .expect("value");
        assert_eq!(from, "2026-12-27T02:00:00.000Z");
        let to = normalize_time(Some("2026-12-27"), true)
            .expect("valid date")
            .expect("value");
        assert_eq!(to, "2026-12-27T23:59:59.999Z");
        assert!(normalize_time(Some("not-a-time"), false).is_err());
    }

    #[test]
    fn parses_success_filter() {
        let filter = AuditFilter::from_query(&AuditQuery {
            success: Some("false".into()),
            ..Default::default()
        })
        .expect("filter");
        assert_eq!(filter.success, Some(false));

        assert!(
            AuditFilter::from_query(&AuditQuery {
                success: Some("maybe".into()),
                ..Default::default()
            })
            .is_err()
        );
    }
}
