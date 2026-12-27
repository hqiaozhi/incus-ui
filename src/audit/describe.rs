use axum::http::Method;

/// 解析审计请求路径对应的模块、动作、资源与项目。
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AuditDescription {
    pub module: String,
    pub action: String,
    pub resource: String,
    pub project: String,
}

fn crud(method: &Method) -> &'static str {
    match *method {
        Method::POST => "create",
        Method::PUT | Method::PATCH => "update",
        Method::DELETE => "delete",
        _ => "read",
    }
}

fn method_verb(method: &Method) -> &'static str {
    match *method {
        Method::POST => "create",
        Method::PUT | Method::PATCH => "update",
        Method::DELETE => "delete",
        _ => "read",
    }
}

fn last_segments(rest: &[&str], skip: usize) -> String {
    rest.iter()
        .skip(skip)
        .copied()
        .collect::<Vec<_>>()
        .join("/")
}

/// 解析 incus-ui 自身管理接口（用户、设置、镜像仓库）。
pub fn describe_own_api(method: &Method, path: &str) -> AuditDescription {
    let trimmed = path.trim_end_matches('/');
    let rest: Vec<&str> = trimmed
        .strip_prefix("/api")
        .unwrap_or(trimmed)
        .split('/')
        .filter(|segment| !segment.is_empty())
        .collect();
    let verb = method_verb(method);
    let first = rest.first().copied().unwrap_or("");
    match first {
        "users" => AuditDescription {
            module: "users".into(),
            action: format!("user.{verb}"),
            resource: rest.get(1).copied().unwrap_or("").to_string(),
            project: String::new(),
        },
        "settings" => {
            let (action, resource) = match rest.get(1).copied() {
                Some("backends") => {
                    let id = rest.get(2).copied().unwrap_or("");
                    let suffix = rest.get(3).copied().unwrap_or("");
                    let action = match suffix {
                        "activate" => "backend.activate".to_string(),
                        "test" => "backend.test".to_string(),
                        _ if id.is_empty() => format!("backend.{verb}"),
                        _ => format!("backend.{verb}"),
                    };
                    (action, id.to_string())
                }
                Some("images") => ("settings.image_update".to_string(), "images".to_string()),
                Some("security") => (
                    "settings.security_update".to_string(),
                    "security".to_string(),
                ),
                other => (format!("settings.{verb}"), other.unwrap_or("").to_string()),
            };
            AuditDescription {
                module: "settings".into(),
                action,
                resource,
                project: String::new(),
            }
        }
        "image-registries" => AuditDescription {
            module: "registries".into(),
            action: format!("registry.{verb}"),
            resource: rest.get(1).copied().unwrap_or("").to_string(),
            project: String::new(),
        },
        _ => AuditDescription {
            module: "system".into(),
            action: format!("system.{verb}"),
            resource: last_segments(&rest, 0),
            project: String::new(),
        },
    }
}

/// 从查询字符串中提取项目名（支持 URL 百分号编码）。
pub fn query_param(query: Option<&str>, key: &str) -> Option<String> {
    let query = query?;
    for pair in query.split('&') {
        if pair.is_empty() {
            continue;
        }
        let (name, value) = pair.split_once('=').unwrap_or((pair, ""));
        if name == key {
            return Some(percent_decode(value));
        }
    }
    None
}

fn percent_decode(value: &str) -> String {
    let bytes = value.as_bytes();
    let mut result = Vec::with_capacity(bytes.len());
    let mut index = 0;
    while index < bytes.len() {
        match bytes[index] {
            b'+' => {
                result.push(b' ');
                index += 1;
            }
            b'%' if index + 2 < bytes.len() => {
                let high = (bytes[index + 1] as char).to_digit(16);
                let low = (bytes[index + 2] as char).to_digit(16);
                if let (Some(high), Some(low)) = (high, low) {
                    result.push((high * 16 + low) as u8);
                    index += 3;
                } else {
                    result.push(bytes[index]);
                    index += 1;
                }
            }
            byte => {
                result.push(byte);
                index += 1;
            }
        }
    }
    String::from_utf8_lossy(&result).into_owned()
}

/// 解析经后端代理的 Incus API 写操作。
pub fn describe_incus(method: &Method, path: &str, query: Option<&str>) -> AuditDescription {
    let project = query_param(query, "project").unwrap_or_default();
    let stripped = path.trim_end_matches('/');
    let rest: Vec<&str> = stripped
        .strip_prefix("/api/incus")
        .unwrap_or(stripped)
        .split('/')
        .filter(|segment| !segment.is_empty())
        .collect();
    let parts = if rest.first() == Some(&"1.0") {
        &rest[1..]
    } else {
        &rest[..]
    };
    let verb = crud(method);

    let (module, action, resource) = match parts.first().copied() {
        None => ("server", format!("server.{verb}"), String::new()),
        Some("instances") => describe_instance(method, parts, verb),
        Some("profiles") => (
            "profiles",
            format!("profile.{verb}"),
            parts.get(1).copied().unwrap_or("").to_string(),
        ),
        Some("projects") => (
            "projects",
            format!("project.{verb}"),
            parts.get(1).copied().unwrap_or("").to_string(),
        ),
        Some("networks") => describe_network(method, parts, verb),
        Some("network-acls") => (
            "networks",
            format!("acl.{verb}"),
            parts.get(1).copied().unwrap_or("").to_string(),
        ),
        Some("network-zones") => (
            "networks",
            format!("zone.{verb}"),
            parts.get(1).copied().unwrap_or("").to_string(),
        ),
        Some("network-integrations") => (
            "networks",
            format!("integration.{verb}"),
            parts.get(1).copied().unwrap_or("").to_string(),
        ),
        Some("network-allocations") => (
            "networks",
            match *method {
                Method::POST => "ipam.allocate".to_string(),
                Method::DELETE => "ipam.release".to_string(),
                _ => "ipam.update".to_string(),
            },
            parts.get(1).copied().unwrap_or("").to_string(),
        ),
        Some("storage-pools") => describe_storage(method, parts, verb),
        Some("images") => describe_image(method, parts, verb),
        Some("cluster") => describe_cluster(method, parts, verb),
        Some("operations") => (
            "operations",
            "operation.cancel".to_string(),
            parts.get(1).copied().unwrap_or("").to_string(),
        ),
        Some("warnings") => (
            "warnings",
            if *method == Method::DELETE {
                "warning.delete".to_string()
            } else {
                "warning.acknowledge".to_string()
            },
            parts.get(1).copied().unwrap_or("").to_string(),
        ),
        Some("certificates") => (
            "certificates",
            format!("certificate.{verb}"),
            parts.get(1).copied().unwrap_or("").to_string(),
        ),
        Some(other) => (
            "other",
            "other.mutation".to_string(),
            format!("{}/{}", other, last_segments(parts, 1)),
        ),
    };

    AuditDescription {
        module: module.to_string(),
        action,
        resource: resource.trim_end_matches('/').to_string(),
        project,
    }
}

fn describe_instance(
    method: &Method,
    parts: &[&str],
    verb: &'static str,
) -> (&'static str, String, String) {
    if parts.len() <= 1 {
        return ("instances", format!("instance.{verb}"), String::new());
    }
    let name = parts[1];
    let sub: &[&str] = &parts[2..];
    if sub.is_empty() {
        return ("instances", format!("instance.{verb}"), name.to_string());
    }
    let nested_name = || match sub.get(1) {
        Some(extra) if *extra != "export" => format!("{name}/{extra}"),
        _ => name.to_string(),
    };
    let (action, resource) = match sub[0] {
        "state" => ("instance.state".to_string(), name.to_string()),
        "exec" => ("instance.exec".to_string(), name.to_string()),
        "files" => (
            if *method == Method::DELETE {
                "instance.file_delete".to_string()
            } else {
                "instance.file_write".to_string()
            },
            name.to_string(),
        ),
        "snapshots" => {
            let action = if sub.len() > 2 {
                format!("snapshot.{verb}")
            } else if *method == Method::POST {
                "snapshot.create".to_string()
            } else {
                format!("snapshot.{verb}")
            };
            (action, nested_name())
        }
        "backups" => {
            let action = if sub.contains(&"restore") {
                "backup.restore".to_string()
            } else if sub.contains(&"export") {
                "backup.export".to_string()
            } else if sub.len() > 2 {
                format!("backup.{verb}")
            } else if *method == Method::POST {
                "backup.create".to_string()
            } else {
                format!("backup.{verb}")
            };
            (action, nested_name())
        }
        "rename" => ("instance.rename".to_string(), name.to_string()),
        "metadata" => ("instance.metadata".to_string(), name.to_string()),
        "migrate" => ("instance.migrate".to_string(), name.to_string()),
        _ => (format!("instance.{verb}"), name.to_string()),
    };
    ("instances", action, resource)
}

fn describe_network(
    method: &Method,
    parts: &[&str],
    verb: &'static str,
) -> (&'static str, String, String) {
    if parts.len() <= 1 {
        return ("networks", format!("network.{verb}"), String::new());
    }
    let name = parts[1];
    let sub = parts.get(2).copied().unwrap_or("");
    let action = match sub {
        "forwards" => format!("network.forward_{verb}"),
        "state" => format!("network.{verb}"),
        _ => format!("network.{verb}"),
    };
    let resource = if sub == "forwards" {
        match parts.get(3) {
            Some(forward) => format!("{name}/{forward}"),
            None => name.to_string(),
        }
    } else {
        name.to_string()
    };
    let _ = method;
    ("networks", action, resource)
}

fn describe_storage(
    method: &Method,
    parts: &[&str],
    verb: &'static str,
) -> (&'static str, String, String) {
    if parts.len() <= 1 {
        return ("storage", format!("storage.pool_{verb}"), String::new());
    }
    let pool = parts[1];
    let kind = parts.get(2).copied().unwrap_or("");
    match kind {
        "volumes" => {
            let volume_type = parts.get(3).copied().unwrap_or("");
            let volume = parts.get(4).copied().unwrap_or("");
            let action = if parts.get(5) == Some(&"snapshots") {
                format!("storage.volume_snapshot_{verb}")
            } else {
                format!("storage.volume_{verb}")
            };
            let resource = if volume.is_empty() {
                pool.to_string()
            } else if volume_type.is_empty() {
                format!("{pool}/{volume}")
            } else {
                format!("{pool}/{volume_type}/{volume}")
            };
            ("storage", action, resource)
        }
        "buckets" => {
            let bucket = parts.get(3).copied().unwrap_or("");
            let action = if parts.get(4) == Some(&"keys") {
                format!("storage.bucket_key_{verb}")
            } else {
                format!("storage.bucket_{verb}")
            };
            let resource = if bucket.is_empty() {
                pool.to_string()
            } else {
                format!("{pool}/{bucket}")
            };
            ("storage", action, resource)
        }
        _ => {
            let _ = method;
            ("storage", format!("storage.pool_{verb}"), pool.to_string())
        }
    }
}

fn describe_image(
    method: &Method,
    parts: &[&str],
    verb: &'static str,
) -> (&'static str, String, String) {
    if parts.get(1) == Some(&"aliases") {
        let action = match *method {
            Method::DELETE => "image.alias_delete".to_string(),
            _ => "image.alias_create".to_string(),
        };
        return (
            "images",
            action,
            parts.get(2).copied().unwrap_or("").to_string(),
        );
    }
    if parts.len() <= 1 {
        return ("images", format!("image.{verb}"), String::new());
    }
    let fingerprint = parts[1];
    if parts.get(2) == Some(&"aliases") {
        let action = match *method {
            Method::DELETE => "image.alias_delete".to_string(),
            _ => "image.alias_create".to_string(),
        };
        return (
            "images",
            action,
            parts.get(3).copied().unwrap_or(fingerprint).to_string(),
        );
    }
    if parts.get(2) == Some(&"export") {
        return (
            "images",
            "image.export".to_string(),
            fingerprint.to_string(),
        );
    }
    ("images", format!("image.{verb}"), fingerprint.to_string())
}

fn describe_cluster(
    method: &Method,
    parts: &[&str],
    verb: &'static str,
) -> (&'static str, String, String) {
    match parts.get(1).copied() {
        Some("members") => (
            "cluster",
            format!("cluster.member_{verb}"),
            parts.get(2).copied().unwrap_or("").to_string(),
        ),
        Some("groups") => (
            "cluster",
            format!("cluster.group_{verb}"),
            parts.get(2).copied().unwrap_or("").to_string(),
        ),
        _ => {
            let _ = method;
            ("cluster", "cluster.update".to_string(), String::new())
        }
    }
}

/// 解析 WebSocket 终端请求对应的实例资源。
pub fn describe_terminal_resource(path: &str) -> String {
    let stripped = path.trim_end_matches('/');
    let rest: Vec<&str> = stripped
        .strip_prefix("/api/incus-ws")
        .unwrap_or(stripped)
        .split('/')
        .filter(|segment| !segment.is_empty())
        .collect();
    if let Some(index) = rest.iter().position(|segment| *segment == "instances") {
        return rest.get(index + 1).copied().unwrap_or("").to_string();
    }
    rest.get(1).copied().unwrap_or("").to_string()
}

/// 基于请求信息生成审计事件描述。
pub fn describe_request(method: &Method, path: &str, query: Option<&str>) -> AuditDescription {
    if path.starts_with("/api/incus/") || path == "/api/incus" {
        describe_incus(method, path, query)
    } else {
        describe_own_api(method, path)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn describes_instance_actions() {
        let state = describe_incus(
            &Method::POST,
            "/api/incus/1.0/instances/demo/state",
            Some("project=prod"),
        );
        assert_eq!(state.module, "instances");
        assert_eq!(state.action, "instance.state");
        assert_eq!(state.resource, "demo");
        assert_eq!(state.project, "prod");

        let snapshot = describe_incus(
            &Method::DELETE,
            "/api/incus/1.0/instances/demo/snapshots/s1",
            None,
        );
        assert_eq!(snapshot.action, "snapshot.delete");
        assert_eq!(snapshot.resource, "demo/s1");

        let files = describe_incus(
            &Method::POST,
            "/api/incus/1.0/instances/demo/files",
            Some("path=%2Fetc%2Fhosts"),
        );
        assert_eq!(files.action, "instance.file_write");
    }

    #[test]
    fn describes_network_storage_and_own_actions() {
        let forward = describe_incus(&Method::POST, "/api/incus/1.0/networks/br0/forwards", None);
        assert_eq!(forward.action, "network.forward_create");

        let bucket = describe_incus(
            &Method::DELETE,
            "/api/incus/1.0/storage-pools/local/buckets/b1/keys/k1",
            None,
        );
        assert_eq!(bucket.action, "storage.bucket_key_delete");
        assert_eq!(bucket.resource, "local/b1");

        let backend = describe_own_api(&Method::POST, "/api/settings/backends/abc/activate");
        assert_eq!(backend.module, "settings");
        assert_eq!(backend.action, "backend.activate");
        assert_eq!(backend.resource, "abc");

        let user = describe_own_api(&Method::PUT, "/api/users/12");
        assert_eq!(user.action, "user.update");
        assert_eq!(user.resource, "12");
    }

    #[test]
    fn extracts_and_decodes_query_parameter() {
        assert_eq!(
            query_param(Some("recursion=1&project=my%20proj"), "project").as_deref(),
            Some("my proj")
        );
        assert_eq!(query_param(None, "project"), None);
    }
}
