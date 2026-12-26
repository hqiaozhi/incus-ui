use std::collections::hash_map::DefaultHasher;
use std::fs;
use std::hash::{Hash, Hasher};
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

const PLACEHOLDER_HTML: &str = "<!doctype html><html lang=\"zh-CN\"><meta charset=\"utf-8\"><title>Incus 控制台</title><body><p>前端资源尚未构建，请先执行 <code>make web-build</code>。</p></body></html>";

fn main() {
    let manifest_dir = PathBuf::from(
        std::env::var("CARGO_MANIFEST_DIR").expect("CARGO_MANIFEST_DIR should be set"),
    );
    let dist_dir = manifest_dir.join("web/dist");
    let index_file = dist_dir.join("index.html");

    if !index_file.is_file() {
        if std::env::var("PROFILE").as_deref() == Ok("release") {
            panic!(
                "web/dist/index.html 不存在，请先执行 `make web-build` 构建前端，再进行 release 构建"
            );
        }
        // 开发/检查阶段前端可能尚未构建，写入占位页以满足 rust-embed 编译要求。
        fs::create_dir_all(&dist_dir).expect("failed to create web/dist directory");
        fs::write(&index_file, PLACEHOLDER_HTML).expect("failed to write placeholder index.html");
    }

    let mut entries = Vec::new();
    collect_entries(&dist_dir, &dist_dir, &mut entries);
    entries.sort();

    let mut hasher = DefaultHasher::new();
    for entry in &entries {
        entry.hash(&mut hasher);
    }
    println!(
        "cargo:rustc-env=INCUS_UI_WEB_DIST_HASH={:016x}",
        hasher.finish()
    );
    println!("cargo:rerun-if-changed=web/dist");
    println!("cargo:rerun-if-changed=build.rs");
}

/// 递归收集文件相对路径、大小、修改时间与内容摘要，用于通知 Cargo 重新编译嵌入资源。
fn collect_entries(root: &Path, dir: &Path, out: &mut Vec<String>) {
    let Ok(read_dir) = fs::read_dir(dir) else {
        return;
    };
    for entry in read_dir.flatten() {
        let path = entry.path();
        if path.is_dir() {
            collect_entries(root, &path, out);
            continue;
        }
        let Ok(relative) = path.strip_prefix(root) else {
            continue;
        };
        let metadata = entry.metadata().ok();
        let size = metadata.as_ref().map(|m| m.len()).unwrap_or(0);
        let modified = metadata
            .and_then(|m| m.modified().ok())
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
            .map(|d| d.as_nanos())
            .unwrap_or(0);
        let mut file_hasher = DefaultHasher::new();
        if let Ok(bytes) = fs::read(&path) {
            bytes.hash(&mut file_hasher);
        }
        out.push(format!(
            "{}:{size}:{modified}:{:016x}",
            relative.to_string_lossy(),
            file_hasher.finish()
        ));
    }
}
