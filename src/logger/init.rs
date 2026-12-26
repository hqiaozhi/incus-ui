use tracing_subscriber::EnvFilter;

/// 初始化全局日志：默认输出到 stdout，级别由 RUST_LOG 控制。
pub fn init(default_filter: &str) {
    let filter =
        EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new(default_filter));
    let _ = tracing_subscriber::fmt()
        .with_env_filter(filter)
        .with_target(false)
        .try_init();
}
