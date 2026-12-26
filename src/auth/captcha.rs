use std::collections::HashMap;
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};

use rand::rngs::OsRng;
use rand::{Rng, RngCore};

const CAPTCHA_TTL_SECS: u64 = 300;
const MAX_CAPTCHAS: usize = 2048;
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

/// 一次性图形验证码：返回验证码 ID、SVG 图像与有效期（秒）。
#[derive(Debug)]
pub struct CaptchaChallenge {
    pub id: String,
    pub svg: String,
    pub expires_in: u64,
}

fn store() -> &'static Mutex<HashMap<String, CaptchaEntry>> {
    static CAPTCHAS: OnceLock<Mutex<HashMap<String, CaptchaEntry>>> = OnceLock::new();
    CAPTCHAS.get_or_init(|| Mutex::new(HashMap::new()))
}

pub fn create() -> CaptchaChallenge {
    issue(generate_code())
}

fn issue(code: String) -> CaptchaChallenge {
    let svg = render_svg(&code);
    let mut bytes = [0u8; 16];
    OsRng.fill_bytes(&mut bytes);
    let id = hex::encode(bytes);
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
        svg,
        expires_in: CAPTCHA_TTL_SECS,
    }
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
    let mut parts = vec![
        format!(
            r#"<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}" role="img" aria-label="captcha">"#
        ),
        r##"<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#eef4ff"/><stop offset="100%" stop-color="#f6efff"/></linearGradient></defs>"##.to_string(),
        format!(r##"<rect width="{width}" height="{height}" rx="8" fill="url(#bg)"/>"##),
    ];

    for _ in 0..4 {
        let x1 = rng.gen_range(0..width);
        let y1 = rng.gen_range(4..height - 4);
        let x2 = rng.gen_range(0..width);
        let y2 = rng.gen_range(4..height - 4);
        let cx = rng.gen_range(0..height);
        let color = TEXT_COLORS[rng.gen_range(0..TEXT_COLORS.len())];
        parts.push(format!(
            r##"<path d="M{x1} {y1} Q {cx} {y2} {x2} {y2}" stroke="{color}" stroke-opacity="0.28" stroke-width="1.4" fill="none"/>"##
        ));
    }

    for _ in 0..18 {
        let cx = rng.gen_range(0..width);
        let cy = rng.gen_range(0..height);
        let r = rng.gen_range(1..3);
        let color = TEXT_COLORS[rng.gen_range(0..TEXT_COLORS.len())];
        parts.push(format!(
            r##"<circle cx="{cx}" cy="{cy}" r="{r}" fill="{color}" fill-opacity="0.35"/>"##
        ));
    }

    let step = 27;
    let start_x = 16;
    for (index, ch) in code.chars().enumerate() {
        let x = start_x + index * step + rng.gen_range(0..5);
        let y = 31 + rng.gen_range(-3..4);
        let angle = rng.gen_range(-22..23);
        let color = TEXT_COLORS[rng.gen_range(0..TEXT_COLORS.len())];
        parts.push(format!(
            r#"<text x="{x}" y="{y}" font-family="'SF Mono', Menlo, Consolas, monospace" font-size="25" font-weight="700" fill="{color}" transform="rotate({angle} {x} {y})">{ch}</text>"#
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
}
