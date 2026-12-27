use std::collections::HashMap;
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};

use base64::Engine;
use rand::rngs::OsRng;
use rand::{Rng, RngCore};
use resvg::tiny_skia;
use resvg::usvg;

const CAPTCHA_TTL_SECS: u64 = 300;
const CAPTCHA_TICKET_TTL_SECS: u64 = 120;
const MAX_CAPTCHAS: usize = 2048;
const MAX_CAPTCHA_TICKETS: usize = 2048;
const RATE_WINDOW: Duration = Duration::from_secs(60);
const CODE_LENGTH: usize = 4;
const ALPHABET: &[u8] = b"ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const TEXT_COLORS: [&str; 6] = [
    "#1d4ed8", "#b91c1c", "#047857", "#6d28d9", "#b45309", "#0e7490",
];

#[derive(Debug)]
struct CaptchaEntry {
    code: String,
    expires_at: Instant,
}

#[derive(Debug)]
struct RateWindow {
    window_start: Instant,
    count: u32,
}

/// 一次性图形验证码：返回验证码 ID、PNG 图像（data URI）与有效期（秒）。
#[derive(Debug)]
pub struct CaptchaChallenge {
    pub id: String,
    pub image: String,
    pub expires_in: u64,
}

fn store() -> &'static Mutex<HashMap<String, CaptchaEntry>> {
    static CAPTCHAS: OnceLock<Mutex<HashMap<String, CaptchaEntry>>> = OnceLock::new();
    CAPTCHAS.get_or_init(|| Mutex::new(HashMap::new()))
}

fn rate_store() -> &'static Mutex<HashMap<String, RateWindow>> {
    static RATE_LIMITS: OnceLock<Mutex<HashMap<String, RateWindow>>> = OnceLock::new();
    RATE_LIMITS.get_or_init(|| Mutex::new(HashMap::new()))
}

fn ticket_store() -> &'static Mutex<HashMap<String, Instant>> {
    static TICKETS: OnceLock<Mutex<HashMap<String, Instant>>> = OnceLock::new();
    TICKETS.get_or_init(|| Mutex::new(HashMap::new()))
}

/// 按客户端键执行固定窗口频率限制（默认 60 秒）；超限时返回建议重试等待秒数。
pub fn check_rate_limit(client_key: &str, limit_per_minute: u32) -> Result<(), u64> {
    check_rate_limit_at(client_key, limit_per_minute, Instant::now())
}

fn check_rate_limit_at(client_key: &str, limit_per_minute: u32, now: Instant) -> Result<(), u64> {
    if limit_per_minute == 0 {
        return Ok(());
    }
    let mut map = rate_store().lock().unwrap_or_else(|err| err.into_inner());
    map.retain(|_, entry| now.saturating_duration_since(entry.window_start) < RATE_WINDOW);

    let entry = map.entry(client_key.to_string()).or_insert(RateWindow {
        window_start: now,
        count: 0,
    });
    let elapsed = now.saturating_duration_since(entry.window_start);
    if elapsed >= RATE_WINDOW {
        entry.window_start = now;
        entry.count = 0;
    }
    if entry.count >= limit_per_minute {
        let remaining =
            RATE_WINDOW.saturating_sub(now.saturating_duration_since(entry.window_start));
        let retry_after = remaining.as_secs().max(1);
        return Err(retry_after);
    }
    entry.count += 1;
    Ok(())
}

pub fn create() -> CaptchaChallenge {
    issue(generate_code())
}

fn issue(code: String) -> CaptchaChallenge {
    let svg = render_svg(&code);
    let png = render_png(&svg).expect("captcha SVG rasterization should succeed");
    let image = format!(
        "data:image/png;base64,{}",
        base64::engine::general_purpose::STANDARD.encode(png)
    );
    let id = random_token();
    let now = Instant::now();
    let expires_at = now + Duration::from_secs(CAPTCHA_TTL_SECS);

    let mut map = store().lock().unwrap_or_else(|err| err.into_inner());
    map.retain(|_, entry| entry.expires_at > now);
    if map.len() >= MAX_CAPTCHAS {
        map.clear();
    }
    map.insert(id.clone(), CaptchaEntry { code, expires_at });

    CaptchaChallenge {
        id,
        image,
        expires_in: CAPTCHA_TTL_SECS,
    }
}

fn random_token() -> String {
    let mut bytes = [0u8; 16];
    OsRng.fill_bytes(&mut bytes);
    hex::encode(bytes)
}

/// 验证码通过后签发一次性登录票据，登录接口必须携带该票据。
pub fn issue_ticket() -> (String, u64) {
    let token = random_token();
    let now = Instant::now();
    let expires_at = now + Duration::from_secs(CAPTCHA_TICKET_TTL_SECS);
    let mut map = ticket_store().lock().unwrap_or_else(|err| err.into_inner());
    map.retain(|_, expiry| *expiry > now);
    if map.len() >= MAX_CAPTCHA_TICKETS {
        map.clear();
    }
    map.insert(token.clone(), expires_at);
    (token, CAPTCHA_TICKET_TTL_SECS)
}

/// 校验并立即销毁一次性登录票据。
pub fn consume_ticket(token: &str) -> bool {
    let token = token.trim();
    if token.is_empty() {
        return false;
    }
    let mut map = ticket_store().lock().unwrap_or_else(|err| err.into_inner());
    match map.remove(token) {
        Some(expires_at) => expires_at > Instant::now(),
        None => false,
    }
}

/// 在服务端将 SVG 光栅化为 PNG，避免依赖浏览器字体与 SVG 滤镜实现。
fn system_font_db() -> std::sync::Arc<usvg::fontdb::Database> {
    static FONT_DB: OnceLock<std::sync::Arc<usvg::fontdb::Database>> = OnceLock::new();
    FONT_DB
        .get_or_init(|| {
            let mut fontdb = usvg::fontdb::Database::new();
            fontdb.load_system_fonts();
            std::sync::Arc::new(fontdb)
        })
        .clone()
}

fn render_png(svg: &str) -> Option<Vec<u8>> {
    let options = usvg::Options {
        fontdb: system_font_db(),
        ..Default::default()
    };
    let tree = usvg::Tree::from_str(svg, &options).ok()?;
    let size = tree.size().to_int_size();
    let mut pixmap = tiny_skia::Pixmap::new(size.width(), size.height())?;
    resvg::render(
        &tree,
        tiny_skia::Transform::identity(),
        &mut pixmap.as_mut(),
    );
    pixmap.encode_png().ok()
}

/// 校验并立即销毁验证码（无论成功与否都只能使用一次）。
pub fn verify(id: &str, code: &str) -> bool {
    let id = id.trim();
    let code = code.trim();
    if id.is_empty() || code.is_empty() {
        return false;
    }
    let entry = {
        let mut map = store().lock().unwrap_or_else(|err| err.into_inner());
        map.remove(id)
    };
    match entry {
        Some(entry) => entry.expires_at > Instant::now() && entry.code.eq_ignore_ascii_case(code),
        None => false,
    }
}

fn generate_code() -> String {
    let mut rng = rand::thread_rng();
    (0..CODE_LENGTH)
        .map(|_| ALPHABET[rng.gen_range(0..ALPHABET.len())] as char)
        .collect()
}

fn render_svg(code: &str) -> String {
    let mut rng = rand::thread_rng();
    let width = 132;
    let height = 44;
    let seed = rng.gen_range(1..=9999u32);
    let freq_x = rng.gen_range(14..=24) as f32 / 1000.0;
    let freq_y = rng.gen_range(45..=85) as f32 / 1000.0;
    let displace = rng.gen_range(24..=36) as f32 / 10.0;
    let blur = rng.gen_range(50..=80) as f32 / 100.0;
    let mut parts = vec![
        format!(
            r#"<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}" role="img" aria-label="captcha">"#
        ),
        format!(
            r##"<defs>
<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#e8efff"/><stop offset="100%" stop-color="#f3ebff"/></linearGradient>
<filter id="warp" x="-15%" y="-20%" width="130%" height="140%">
<feTurbulence type="fractalNoise" baseFrequency="{freq_x:.3} {freq_y:.3}" numOctaves="2" seed="{seed}" result="noise"/>
<feDisplacementMap in="SourceGraphic" in2="noise" scale="{displace:.1}" xChannelSelector="R" yChannelSelector="G"/>
<feGaussianBlur stdDeviation="{blur:.2}"/>
</filter>
</defs>"##
        ),
        format!(r##"<rect width="{width}" height="{height}" rx="8" fill="url(#bg)"/>"##),
    ];

    for _ in 0..6 {
        let cx = rng.gen_range(0..width);
        let cy = rng.gen_range(0..height);
        let r = rng.gen_range(8..22);
        let color = TEXT_COLORS[rng.gen_range(0..TEXT_COLORS.len())];
        let opacity = rng.gen_range(4..=7) as f32 / 100.0;
        parts.push(format!(
            r##"<circle cx="{cx}" cy="{cy}" r="{r}" fill="{color}" fill-opacity="{opacity:.2}"/>"##
        ));
    }

    for _ in 0..4 {
        let x1 = rng.gen_range(0..width);
        let y1 = rng.gen_range(2..height - 2);
        let x2 = rng.gen_range(0..width);
        let y2 = rng.gen_range(2..height - 2);
        let cx = rng.gen_range(-20..width + 20);
        let cy = rng.gen_range(0..height);
        let color = TEXT_COLORS[rng.gen_range(0..TEXT_COLORS.len())];
        let opacity = rng.gen_range(38..=58) as f32 / 100.0;
        let stroke_width = rng.gen_range(14..=22) as f32 / 10.0;
        parts.push(format!(
            r##"<path d="M{x1} {y1} Q {cx} {cy} {x2} {y2}" stroke="{color}" stroke-opacity="{opacity:.2}" stroke-width="{stroke_width:.1}" fill="none"/>"##
        ));
    }

    for _ in 0..24 {
        let cx = rng.gen_range(0..width);
        let cy = rng.gen_range(0..height);
        let r = rng.gen_range(1..4) as f32 / 2.0;
        let color = TEXT_COLORS[rng.gen_range(0..TEXT_COLORS.len())];
        let opacity = rng.gen_range(14..=36) as f32 / 100.0;
        parts.push(format!(
            r##"<circle cx="{cx}" cy="{cy}" r="{r:.1}" fill="{color}" fill-opacity="{opacity:.2}"/>"##
        ));
    }

    parts.push(r##"<g filter="url(#warp)" fill-opacity="0.88">"##.to_string());
    let step: i32 = 26;
    let start_x: i32 = 20;
    for (index, ch) in code.chars().enumerate() {
        let x = start_x + index as i32 * step + rng.gen_range(-3..=3);
        let y = 32 + rng.gen_range(-3..=3);
        let angle = rng.gen_range(-20..=20);
        let skew = rng.gen_range(-8..=8);
        let font_size = rng.gen_range(24..=28);
        let scale_x = rng.gen_range(90..=108) as f32 / 100.0;
        let weight = [600, 700, 800][rng.gen_range(0..3)];
        let color = TEXT_COLORS[rng.gen_range(0..TEXT_COLORS.len())];
        parts.push(format!(
            r#"<text x="0" y="0" font-family="Menlo, Consolas, 'DejaVu Sans Mono', 'Liberation Mono', monospace" font-size="{font_size}" font-weight="{weight}" fill="{color}" transform="translate({x} {y}) rotate({angle}) skewX({skew}) scale({scale_x:.2} 1)">{ch}</text>"#
        ));
    }
    parts.push("</g>".to_string());

    for _ in 0..3 {
        let x1 = rng.gen_range(0..width);
        let y1 = rng.gen_range(4..height - 4);
        let x2 = rng.gen_range(0..width);
        let y2 = rng.gen_range(4..height - 4);
        let cx = rng.gen_range(0..width);
        let cy = rng.gen_range(0..height);
        let color = TEXT_COLORS[rng.gen_range(0..TEXT_COLORS.len())];
        let opacity = rng.gen_range(55..=78) as f32 / 100.0;
        let stroke_width = rng.gen_range(16..=25) as f32 / 10.0;
        parts.push(format!(
            r##"<path d="M{x1} {y1} Q {cx} {cy} {x2} {y2}" stroke="{color}" stroke-opacity="{opacity:.2}" stroke-width="{stroke_width:.1}" fill="none"/>"##
        ));
    }

    for _ in 0..12 {
        let cx = rng.gen_range(0..width);
        let cy = rng.gen_range(0..height);
        let r = rng.gen_range(1..5) as f32 / 2.0;
        let color = TEXT_COLORS[rng.gen_range(0..TEXT_COLORS.len())];
        let opacity = rng.gen_range(10..=28) as f32 / 100.0;
        parts.push(format!(
            r##"<circle cx="{cx}" cy="{cy}" r="{r:.1}" fill="{color}" fill-opacity="{opacity:.2}"/>"##
        ));
    }

    parts.push("</svg>".to_string());
    parts.join("")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn generated_code_uses_readable_alphabet() {
        for _ in 0..20 {
            let code = generate_code();
            assert_eq!(code.len(), CODE_LENGTH);
            assert!(code.chars().all(|ch| ALPHABET.contains(&(ch as u8))));
        }
    }

    #[test]
    fn svg_contains_code_characters() {
        let svg = render_svg("AB23");
        assert!(svg.starts_with("<svg"));
        assert!(svg.ends_with("</svg>"));
        assert!(svg.contains(">A</text>"));
        assert!(svg.contains(">B</text>"));
        assert!(svg.contains(">2</text>"));
        assert!(svg.contains(">3</text>"));
    }

    #[test]
    fn captcha_ticket_is_consumed_once() {
        let (token, expires_in) = issue_ticket();
        assert!(expires_in > 0);
        assert!(consume_ticket(&token));
        assert!(!consume_ticket(&token));
        assert!(!consume_ticket(""));
    }

    #[test]
    fn captcha_image_is_png_data_uri() {
        let challenge = issue("AB23".into());
        assert!(challenge.image.starts_with("data:image/png;base64,"));
        let png = render_png(&render_svg("AB23")).expect("png render should work");
        assert!(png.starts_with(&[0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a]));
    }

    #[test]
    fn captcha_is_verified_once() {
        let challenge = issue("AB23".into());
        assert!(verify(&challenge.id, "ab23"));
        assert!(!verify(&challenge.id, "ab23"));
        assert!(!verify(&challenge.id, "zzzz"));
    }

    #[test]
    fn wrong_code_also_consumes_captcha() {
        let challenge = issue("XY78".into());
        assert!(!verify(&challenge.id, "XY7"));
        assert!(!verify(&challenge.id, "XY78"));
        assert!(!verify("", "XY78"));
    }

    #[test]
    fn rate_limit_blocks_and_resets_after_window() {
        let start = Instant::now();
        assert!(check_rate_limit_at("rate-test-1", 2, start).is_ok());
        assert!(check_rate_limit_at("rate-test-1", 2, start).is_ok());
        let retry_after = check_rate_limit_at("rate-test-1", 2, start)
            .expect_err("third request should be limited");
        assert!((1..=60).contains(&retry_after));
        assert!(check_rate_limit_at("rate-test-2", 2, start).is_ok());

        let after_window = start + RATE_WINDOW;
        assert!(check_rate_limit_at("rate-test-1", 2, after_window).is_ok());
    }
}
