use tracing_subscriber::EnvFilter;

/// 初始化全局日志：默认输出到 stdout，过滤级别来自命令行 / RUST_LOG / 默认值。
pub fn init(filter: &str) {
    let filter = EnvFilter::new(filter);
    let _ = tracing_subscriber::fmt()
        .with_env_filter(filter)
        .with_target(false)
        .try_init();
}
