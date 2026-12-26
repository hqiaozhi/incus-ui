# incus-ui

基于 Vite + React + TypeScript + Ant Design 的 Incus Web 控制台（Apple 风格），配套单 crate Rust 后端服务：通过 mTLS 代理 Incus REST API，使用 SQLite 管理用户账户与登录会话。前端构建产物在编译时嵌入二进制，发布与安装包均为单一可执行文件，启动后即可直接访问 Web 界面。

## 界面预览

| 登录页 | 资源总览 |
| --- | --- |
| ![登录页](docs/screenshots/login.png) | ![资源总览](docs/screenshots/overview.png) |

| 实例管理 | 实例详情 |
| --- | --- |
| ![实例管理](docs/screenshots/instances.png) | ![实例详情](docs/screenshots/instance-detail.png) |

| 实例终端 | 实例文件管理 |
| --- | --- |
| ![实例终端](docs/screenshots/instance-terminal.png) | ![实例文件管理](docs/screenshots/instance-files.png) |

| 本地镜像 | 远程镜像 |
| --- | --- |
| ![本地镜像](docs/screenshots/images-local.png) | ![远程镜像](docs/screenshots/images-remote.png) |

| 网络管理 | 存储池 |
| --- | --- |
| ![网络管理](docs/screenshots/networks.png) | ![存储池](docs/screenshots/storage-pools.png) |

| 存储池详情 | 配置文件 |
| --- | --- |
| ![存储池详情](docs/screenshots/storage-pool-detail.png) | ![配置文件](docs/screenshots/profiles.png) |

| 项目管理 | 操作记录 |
| --- | --- |
| ![项目管理](docs/screenshots/projects.png) | ![操作记录](docs/screenshots/operations.png) |

| 系统信息 | |
| --- | --- |
| ![系统信息](docs/screenshots/system-info.png) | |

> 截图存放于 `docs/screenshots/`，基于真实 Incus 后端环境（6.0.4）拍摄。

## 功能

- 资源总览、实例管理（含完整创建/编辑分节表单：镜像与配置文件选择、资源限制、安全策略、快照、迁移、启动、Cloud init、磁盘/网络/GPU/代理/其他设备与 YAML 模式；配置/快照/电源操作、快照恢复与重命名、实例备份、日志查看）、配置文件（完整分节表单：主配置、磁盘/网络/GPU/代理/其他设备、资源限制、安全策略、快照、迁移、启动、Cloud init，支持 YAML 整体编辑与详情分组展示）、项目管理（完整创建/编辑分节表单：功能开关、资源限制、实例/设备/网络/集群/镜像仓库限制，创建时可写入默认配置文件存储池与网络；含项目资源用量）
- 实例操作与文件：复制实例、重命名/跨项目或存储池移动、重建、发布为镜像、备份导入导出、实例内文件管理（目录浏览、文本预览、上传/下载、新建目录、删除）
- 实例终端（基于 exec 的交互式 xterm 终端，支持命令切换、窗口大小调整与自动重连）与文本控制台（查看 console 缓冲区、实时输出与强制接管）
- 网络管理：网络列表与网络详情（概览/运行状态、端口转发、地址租约）、访问控制（ACL 创建/删除/规则查看）、地址管理（IPAM 分配查看）、DNS 区域与解析记录、网络集成；支持编辑网络/网络区域/网络集成的描述与配置项
- 存储管理：存储空间（池与卷详情）、自定义卷与卷快照、对象存储（桶与访问密钥管理）；支持编辑存储池与对象桶的描述与配置项
- 镜像管理：本地镜像浏览/别名管理/手动拉取、本地镜像编辑（描述/公开/自动更新）、导出 `tar.gz`、别名重命名、本地镜像导入（单文件或 metadata + rootfs 分离文件，支持别名、公共开关与上传进度）、ISO 上传与 ISO 卷管理、远程镜像仓库管理（内置 `images.linuxcontainers.org`，管理员可增删自定义 simplestreams 仓库）、远程镜像搜索（按架构/类型过滤）与一键下载
- 告警中心（确认与删除）、操作记录（运行中/成功/失败与取消）
- 集群管理：集群节点与集群分组（单机模式展示服务器信息与未启用提示）；支持编辑成员（描述/故障域/角色）、成员疏散与恢复、分组编辑
- 系统设置：后端配置（管理员在线修改后端地址与 mTLS 证书并测试连接）、证书管理（管理员查看/添加/删除后端信任证书，当前控制台所用证书禁止删除）、系统信息（含服务器配置编辑）、用户管理（仅管理员）
- 默认简体中文，菜单统一四字，可切换 English；支持浅色/深色主题
- 登录认证（一次性图形验证码，`GET /api/auth/captcha`）、修改密码、管理员维护用户账户（用户名首字彩色头像）
- 后端证书固定（SHA-256 指纹校验）与客户端证书双向 TLS

> 对象存储桶依赖 Incus 后端环境（如 `dir` 驱动需要后端安装 MinIO 客户端 `mc`）；后端缺少工具时页面会直接提示后端返回的错误。
>
> 配置文件的 SSH 密钥（`cloud-init.ssh-keys.*`）仅在后端启用 `cloud_init_ssh_keys` API 扩展时显示；表单未覆盖的配置键与设备参数（如 `placement.group`、`mdev`、`mode`）在编辑时会原样保留。

## Incus API 覆盖

已对接的 Incus REST API（均为后端代理透传）：

| 分类 | 接口 | 页面能力 |
| --- | --- | --- |
| 服务器 | `/1.0`（`GET` / `PUT` 配置）、`/1.0/resources` | 资源总览、系统信息、服务器配置编辑 |
| 实例 | `/1.0/instances`（含创建/更新/复制）、`/1.0/instances/{name}`（重命名/移动）、`/state`、`/rebuild`、`/files`、`/snapshots`（含恢复/重命名）、`/backups`（含导出与导入）、`/logs`、`/exec`、`/console` 与操作 WebSocket | 实例生命周期、深度创建/编辑、复制与移动、重建、发布为镜像、文件管理、配置、快照、备份、日志、终端与控制台 |
| 网络 | `/1.0/networks`（含 `/state`、`/forwards`、`/leases`）、`/1.0/network-acls`、`/1.0/network-allocations`、`/1.0/network-zones`（含 `/records`）、`/1.0/network-integrations` | 网络详情与编辑、端口转发、租约、ACL、IPAM、DNS 区域编辑、网络集成编辑 |
| 存储 | `/1.0/storage-pools`（含 `PUT` 编辑）、`/volumes`（含自定义卷快照与 ISO 卷）、`/buckets`（含 `/keys` 与 `PUT` 编辑） | 存储池编辑、卷、卷快照、对象桶编辑与密钥、ISO 上传 |
| 镜像 | `/1.0/images`（含导入、`PUT` 编辑、发布实例、`/export` 导出与 simplestreams 一键下载）、`/1.0/images/aliases`（含重命名）；应用侧 `/api/image-registries` | 镜像与别名管理、镜像编辑/导出/别名重命名、实例发布镜像、本地导入、远程仓库管理与搜索、ISO 卷管理 |
| 其它 | `/1.0/projects`（含 `/state` 与创建/更新）、`/1.0/profiles`（创建/编辑/删除，含配置与设备全量提交）、`/1.0/operations`、`/1.0/warnings`（`PUT` 状态、`DELETE` 删除）、`/1.0/certificates`、`/1.0/cluster`（含 `/groups`、`/members` 编辑与成员疏散/恢复） | 项目（深度表单与默认配置文件设备）、配置文件（分节表单与 YAML 模式）、操作记录、告警、证书、集群成员/分组管理与疏散恢复 |

后端代理支持流式上传（不再限制请求体大小，透传 `X-Incus-*` / `X-LXD-*` 自定义头），并新增 `/api/incus-ws/*` WebSocket 代理（使用同一套 mTLS 证书连接后端），供实例终端、控制台等长连接使用；部署在 Nginx 等反向代理后时需允许 WebSocket Upgrade 并放宽上传体积限制。

未在界面实现的能力与原因：SFTP、事件与操作 WebSocket 流、`/1.0/metrics` 指标抓取依赖长连接、文件流或独立鉴权；跨远端服务器的实例迁移、文件在线编辑、镜像复制与证书记录编辑暂未提供；`incus admin shutdown` 等守护进程关机操作因风险较高未暴露；负载均衡器、网络对等、放置组、集群链接/复制器依赖 OVN 或集群环境（当前单机 bridge 后端会返回不支持）；证书自动签发/OpenID 等认证扩展需后端启用 `auth_openid`、`access_management` 等扩展（当前后端未启用）。`incus top` 对应的资源使用信息已在资源总览与实例列表中展示，未单独实现实时刷新视图。镜像仓库配置由本控制台在 SQLite `app_settings` 中维护并抓取 simplestreams 索引（当前 Incus 6.0 后端未提供 `/1.0/image-registries`）；内置仓库为 `images.linuxcontainers.org`，其索引体积较大，首次加载速度取决于服务器到镜像站的网络状况。

## 目录

```
web/                     前端项目（Vite + React + TS + antd）
src/                     Rust 后端服务（单 crate），SQLite 迁移内嵌在 src/infra/migrations.rs
docs/screenshots/        README 界面预览截图
```

> 数据库迁移 SQL 以 Rust 常量形式保存在 `src/infra/migrations.rs` 中并由代码执行，仓库不包含独立的 `.sql` 脚本文件；迁移校验和与历史脚本保持一致，已有 SQLite 数据库可直接升级。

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

后端证书轮换后需重新导出 `incus-server.crt`，或在管理员登录后的「系统设置 → 后端配置」页面直接粘贴新证书并保存。

## 运行时后端配置

管理员可在「系统设置 → 后端配置」中修改 Incus 后端地址，并按需粘贴新的客户端证书、客户端私钥、服务端证书 PEM（留空表示保持当前证书）。保存时会校验 URL 与证书有效性、立即热切换代理连接，并将配置持久化到 SQLite `app_settings` 表，证书写入 `~/.local/share/incus-ui/certs/runtime/`（目录 0700、文件 0600）。重启后优先使用数据库中的运行时配置；也可点击「测试连接」检查与后端的连通性。非管理员无法访问该页面及接口。

## 配置

复制 `.env.example` 为 `.env` 并按需修改，常用变量：

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `INCUS_UI_BIND` | `0.0.0.0:8080` | 服务监听地址 |
| `INCUS_UI_DATABASE` | `~/.local/share/incus-ui/incus-ui.db` | SQLite 数据库路径 |
| `INCUS_UI_WEB_DIR` | 未设置（使用内嵌前端） | 可选：覆盖为外部前端静态目录（调试时无需重新编译二进制） |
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

# 构建当前平台后端并运行（先构建 web/dist，再嵌入二进制）
make run

# 检查与测试
make check

# 构建全部平台二进制与安装包到 dist/
make
```

release 构建要求先存在 `web/dist/index.html`，`make build` 与 `make dist` 会自动执行 `web-build`；直接执行 `cargo build --release` 前请先运行 `make web-build`。开发/测试阶段若尚未构建前端，`build.rs` 会写入占位页以便 `cargo check`、`cargo test` 通过。

`make` 使用 `cargo-zigbuild` 交叉编译 Linux（deb/rpm）、macOS（dmg）、Windows（msi）产物，需要本机安装 `zig`、`cargo-zigbuild`、`nfpm`、`wixl` 与 `hdiutil`，并已通过 `rustup target add` 添加对应目标。前端资源已嵌入二进制，各安装包只包含单一可执行文件（Linux 安装至 `/usr/bin/incus-ui`，Windows 与 macOS 为独立 exe / 应用二进制）；如调试时需要改用外部目录，可设置 `INCUS_UI_WEB_DIR` 覆盖内嵌资源。

默认管理员账号：`admin`，默认密码：`admin123456`。首次登录后请在右上角用户菜单中修改密码。

浏览器访问 `http://127.0.0.1:8080`，页面默认显示简体中文，可在顶栏切换语言与主题。
