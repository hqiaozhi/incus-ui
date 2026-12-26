# incus-ui

基于 Vite + React + TypeScript + Ant Design 的 Incus Web 控制台（Apple 风格），配套单 crate Rust 后端服务：通过 mTLS 代理 Incus REST API，使用 SQLite 管理用户账户与登录会话。

## 功能

- 总览、实例（含配置/快照/电源操作）、配置文件、项目、网络、存储池与卷、镜像、告警、设置、用户管理
- 默认简体中文，可切换 English；支持浅色/深色主题
- 登录认证、修改密码、管理员维护用户账户
- 后端证书固定（SHA-256 指纹校验）与客户端证书双向 TLS

## 目录

```
web/        前端项目（Vite + React + TS + antd）
src/        Rust 后端服务（单 crate）
migrations/ SQLite 迁移脚本
```

## 环境要求

- Rust 1.85+（edition 2024）
- Node.js 20+ 与 pnpm
- 访问 Incus 后端的证书材料

## 证书准备

默认读取 `~/.local/share/incus-ui/certs/` 下的文件，私钥不会进入仓库：

```bash
CERT_DIR=~/.local/share/incus-ui/certs
mkdir -p "$CERT_DIR"

# 从客户端 PKCS#12 导出证书与私钥
openssl pkcs12 -in ~/Downloads/incus-ui.pfx -clcerts -nokeys -out "$CERT_DIR/incus-client.crt"
openssl pkcs12 -in ~/Downloads/incus-ui.pfx -nocerts -nodes -out "$CERT_DIR/incus-client.key"

# 拉取后端服务端证书用于固定校验
openssl s_client -connect 10.168.10.230:8443 -showcerts </dev/null 2>/dev/null \
  | openssl x509 -outform PEM > "$CERT_DIR/incus-server.crt"

chmod 600 "$CERT_DIR/incus-client.key"
```

后端证书轮换后需重新导出 `incus-server.crt`。

## 配置

复制 `.env.example` 为 `.env` 并按需修改，常用变量：

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `INCUS_UI_BIND` | `0.0.0.0:8080` | 服务监听地址 |
| `INCUS_UI_DATABASE` | `~/.local/share/incus-ui/incus-ui.db` | SQLite 数据库路径 |
| `INCUS_UI_WEB_DIR` | `web/dist` | 前端静态资源目录 |
| `INCUS_BACKEND_URL` | `https://10.168.10.230:8443` | Incus 后端地址 |
| `INCUS_CLIENT_CERT` | `~/.local/share/incus-ui/certs/incus-client.crt` | 客户端证书 |
| `INCUS_CLIENT_KEY` | `~/.local/share/incus-ui/certs/incus-client.key` | 客户端私钥 |
| `INCUS_SERVER_CERT` | `~/.local/share/incus-ui/certs/incus-server.crt` | 用于固定的后端证书 |
| `INCUS_UI_SESSION_TTL_SECS` | `86400` | 登录会话有效期（秒） |
| `INCUS_UI_COOKIE_SECURE` | `false` | HTTPS 部署时设为 `true` |
| `RUST_LOG` | `incus_ui=info,tower_http=warn` | 日志级别 |

## 使用方式

```bash
# 安装依赖
make web-install

# 开发：后端服务（8080）+ 前端开发服务器（5173，/api 代理到 8080）
cargo run
make dev-web

# 构建当前平台后端并运行（后端直接托管 web/dist）
make run

# 检查与测试
make check

# 构建全部平台二进制与安装包到 dist/
make
```

`make` 使用 `cargo-zigbuild` 交叉编译 Linux（deb/rpm）、macOS（dmg）、Windows（msi）产物，需要本机安装 `zig`、`cargo-zigbuild`、`nfpm`、`wixl` 与 `hdiutil`，并已通过 `rustup target add` 添加对应目标。Linux 安装包将前端资源放在 `/usr/share/incus-ui/web`，Windows 安装包与 macOS 镜像将前端资源放在程序同级 `web/dist`，服务会自动识别；也可用 `INCUS_UI_WEB_DIR` 显式指定。

默认管理员账号：`admin`，默认密码：`admin123456`。首次登录后请在右上角用户菜单中修改密码。

浏览器访问 `http://127.0.0.1:8080`，页面默认显示简体中文，可在顶栏切换语言与主题。
