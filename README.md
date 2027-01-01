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

| 告警中心 | 系统信息 |
| --- | --- |
| ![告警中心](docs/screenshots/warnings.png) | ![系统信息](docs/screenshots/system-info.png) |

| 后端配置 | 证书管理 |
| --- | --- |
| ![后端配置](docs/screenshots/backend.png) | ![证书管理](docs/screenshots/certificates.png) |

| 用户管理 | 修改密码 |
| --- | --- |
| ![用户管理](docs/screenshots/users.png) | ![修改密码](docs/screenshots/change-password.png) |

| 审计日志 | 审计日志详情 |
| --- | --- |
| ![审计日志](docs/screenshots/audit-logs.png) | ![审计日志详情](docs/screenshots/audit-detail.png) |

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
- 系统设置：证书管理（管理员维护多个 API 服务地址及其客户端证书、客户端私钥、服务端证书）、后端配置（管理员查看已添加的 API 服务列表并激活/测试 mTLS 通信）、系统信息（服务器配置查看与编辑，编辑仅管理员）、用户管理（仅管理员）
- 默认简体中文，菜单统一四字，可切换 English；支持浅色/深色主题
- 登录认证（一次性图形验证码，`GET /api/auth/captcha`）、修改密码（需提供旧密码并输入两次新密码）、管理员维护用户账户（用户名首字彩色头像；编辑其他用户并修改密码时同样需要旧密码与新密码二次确认，编辑当前登录账号时提示通过右上角用户菜单修改密码）
- 后端证书固定（SHA-256 指纹校验）与客户端证书双向 TLS

> 对象存储桶依赖 Incus 后端环境（如 `dir` 驱动需要后端安装 MinIO 客户端 `mc`）；后端缺少工具时页面会直接提示后端返回的错误。
>
> 配置文件的 SSH 密钥（`cloud-init.ssh-keys.*`）仅在后端启用 `cloud_init_ssh_keys` API 扩展时显示；表单未覆盖的配置键与设备参数（如 `placement.group`、`mdev`、`mode`）在编辑时会原样保留。

## Incus API 覆盖

已对接的 Incus REST API（均为后端代理透传）：

| 分类 | 接口 | 页面能力 |
| --- | --- | --- |
| 服务器 | `/1.0`（`GET` / `PUT` 配置）、`/1.0/resources` | 资源总览、系统信息、服务器配置编辑（仅管理员） |
| 实例 | `/1.0/instances`（含创建/更新/复制）、`/1.0/instances/{name}`（重命名/移动）、`/state`、`/rebuild`、`/files`、`/snapshots`（含恢复/重命名）、`/backups`（含导出与导入）、`/logs`、`/exec`、`/console` 与操作 WebSocket | 实例生命周期、深度创建/编辑、复制与移动、重建、发布为镜像、文件管理、配置、快照、备份、日志、终端与控制台 |
| 网络 | `/1.0/networks`（含 `/state`、`/forwards`、`/leases`）、`/1.0/network-acls`、`/1.0/network-allocations`、`/1.0/network-zones`（含 `/records`）、`/1.0/network-integrations` | 网络详情与编辑、端口转发、租约、ACL、IPAM、DNS 区域编辑、网络集成编辑 |
| 存储 | `/1.0/storage-pools`（含 `PUT` 编辑）、`/volumes`（含自定义卷快照与 ISO 卷）、`/buckets`（含 `/keys` 与 `PUT` 编辑） | 存储池编辑、卷、卷快照、对象桶编辑与密钥、ISO 上传 |
| 镜像 | `/1.0/images`（含导入、`PUT` 编辑、发布实例、`/export` 导出与 simplestreams 一键下载）、`/1.0/images/aliases`（含重命名）；应用侧 `/api/image-registries` | 镜像与别名管理、镜像编辑/导出/别名重命名、实例发布镜像、本地导入、远程仓库管理与搜索、ISO 卷管理 |
| 其它 | `/1.0/projects`（含 `/state` 与创建/更新）、`/1.0/profiles`（创建/编辑/删除，含配置与设备全量提交）、`/1.0/operations`、`/1.0/warnings`（`PUT` 状态、`DELETE` 删除）、`/1.0/cluster`（含 `/groups`、`/members` 编辑与成员疏散/恢复） | 项目（深度表单与默认配置文件设备）、配置文件（分节表单与 YAML 模式）、操作记录、告警、集群成员/分组管理与疏散恢复 |

后端代理支持流式上传（不再限制请求体大小，透传 `X-Incus-*` / `X-LXD-*` 自定义头），并新增 `/api/incus-ws/*` WebSocket 代理（使用同一套 mTLS 证书连接后端），供实例终端、控制台等长连接使用；部署在 Nginx 等反向代理后时需允许 WebSocket Upgrade 并放宽上传体积限制。

未在界面实现的能力与原因：SFTP、事件与操作 WebSocket 流、`/1.0/metrics` 指标抓取依赖长连接、文件流或独立鉴权；跨远端服务器的实例迁移、文件在线编辑、镜像复制与 Incus 信任证书记录管理暂未提供（客户端证书信任由 Incus 主机通过 `incus config trust add-certificate` 维护）；`incus admin shutdown` 等守护进程关机操作因风险较高未暴露；负载均衡器、网络对等、放置组、集群链接/复制器依赖 OVN 或集群环境（当前单机 bridge 后端会返回不支持）；证书自动签发/OpenID 等认证扩展需后端启用 `auth_openid`、`access_management` 等扩展（当前后端未启用）。`incus top` 对应的资源使用信息已在资源总览与实例列表中展示，未单独实现实时刷新视图。镜像仓库配置由本控制台在 SQLite `app_settings` 中维护并抓取 simplestreams 索引（当前 Incus 6.0 后端未提供 `/1.0/image-registries`）；内置仓库为 `images.linuxcontainers.org`，其索引体积较大，首次加载速度取决于服务器到镜像站的网络状况。

## 目录

```
web/                     前端项目（Vite + React + TS + antd）
src/                     Rust 后端服务（单 crate），SQLite 迁移内嵌在 src/infra/migrations.rs
docs/screenshots/        README 界面预览截图
```

> 数据库迁移 SQL 以 Rust 常量形式保存在 `src/infra/migrations.rs` 中并由代码执行，仓库不包含独立的 `.sql` 脚本文件；迁移校验和与历史脚本保持一致，已有 SQLite 数据库可直接升级。

## Incus 服务说明

incus-ui 是 Incus 的 Web 控制台与 mTLS 代理服务，本身不包含 Incus 服务端。要使用本控制台，需要先在一台 Linux 主机上安装并运行 Incus 守护进程（`incusd`），并允许通过 HTTPS API 访问：

- 控制台通过 Incus REST API（默认端口 `8443`）管理容器、虚拟机、实例模板、网络、存储、镜像、集群、项目与告警。
- 连接 Incus API 时必须使用双向 TLS（mTLS），需要提供客户端证书、客户端私钥与服务端证书，并在 Web 界面「系统设置 → 证书管理」中为每个 API 服务分别维护。
- 客户端证书必须通过 `incus config trust add-certificate` 加入 Incus 信任列表；「系统设置 → 后端配置」中的「测试」会实际请求 `/1.0` 并校验 mTLS 握手、服务端证书与客户端证书信任状态（响应 `auth` 必须为 `trusted`）。
- Incus 的「项目（project）」用于隔离实例、配置文件、网络、存储卷与镜像等资源；控制台默认使用 `default` 项目，可在顶栏切换项目，代理请求会将所选项目作为 `project` 参数传递给 Incus API。

### 安装 Incus 服务端

以下命令适用于常见 Linux 发行版，具体包名与版本请以 Incus 官方文档及系统仓库为准：

```bash
# Ubuntu 24.04+ / Debian 13+（系统仓库提供 Incus 时）
sudo apt update
sudo apt install -y incus

# 或使用 snap（请确认本机已安装 snapd 且可访问 Snap Store）
sudo snap install incus
```

初始化 Incus 并开放 API 监听：

```bash
sudo incus admin init
# 按需修改默认存储池/网桥，或使用最小化初始化：
# sudo incus admin init --minimal

# 推荐监听 8443 端口（仅内网或通过防火墙/反向代理保护）
sudo incus config set core.https_address :8443
sudo systemctl restart incus   # snap 安装请改用：sudo snap restart incus

# 确认 API 地址与服务状态
incus config get core.https_address
incus list
```

## 安装 incus-ui

以下命令中的架构与版本号以 `dist/` 实际产物为准（示例为 `0.1.2`、`amd64`/`arm64`）。所有安装包均已内嵌前端资源并提供默认监听端口 `18628`。

### Linux（deb / rpm，内置 systemd 服务）

```bash
# Debian / Ubuntu（amd64）
sudo dpkg -i dist/incus-ui_0.1.2_amd64.deb

# RHEL / Rocky / Alma / Fedora（x86_64）
sudo rpm -Uvh dist/incus-ui-0.1.2-1.x86_64.rpm

# arm64 请替换为 incus-ui_0.1.2_arm64.deb 或 incus-ui-0.1.2-1.aarch64.rpm

# 安装后服务会自动启用并启动，可检查状态
sudo systemctl status incus-ui
```

### macOS（dmg）

```bash
open dist/incus-ui-0.1.2-arm64.dmg   # 打开后拖入 Applications；Intel 请使用 amd64
```

### Windows（msi）

```powershell
msiexec /i dist\incus-ui-0.1.2-amd64.msi
```

### 直接运行二进制

不使用安装包时，可直接运行对应平台的单一可执行文件：

```bash
./dist/incus-ui-0.1.2-darwin-arm64 --bind 0.0.0.0:18628
./dist/incus-ui-0.1.2-linux-amd64 --bind 0.0.0.0:18628
```

安装后访问 `http://<服务器地址>:18628`，首次登录使用默认管理员账号 `admin` / `admin123456`，随后按「后端连接配置（通过 Web）」添加并激活 Incus API 服务。

## 环境要求

- Rust 1.85+（edition 2024）
- Node.js 20+ 与 pnpm
- 首次启动后通过 Web 页面配置 Incus 后端 API 地址与 mTLS 证书

## 后端连接配置（通过 Web）

后端连接相关的配置全部在 Web 界面完成，包括 Incus API 地址、客户端证书、客户端私钥与服务端证书，不通过环境变量或本地证书文件初始化。首次启动时服务无需任何后端证书即可正常启动，仅记录警告并处于「未配置」状态。

管理员首次登录后按以下步骤配置：

1. 进入「系统设置 → 证书管理」，在「API 服务与证书」中点击「添加 API 服务」。
2. 填写 Incus API 地址（例如 `https://10.168.10.230:8443`），并粘贴客户端证书、客户端私钥、服务端证书三段 PEM 内容，保存后会校验 URL 与证书有效性并生成证书指纹。
3. 进入「系统设置 → 后端配置」，页面以列表形式展示已添加的 API 服务地址与证书指纹；点击「激活」即可热切换代理连接，点击「测试」会使用对应客户端证书与服务端证书请求 `/1.0`，检查 mTLS 握手、服务端证书校验以及客户端证书是否已被 Incus 信任（响应 `auth` 必须为 `trusted`）。第一个添加的 API 服务会自动激活，当前激活的服务不能删除，需先激活其他服务。

「证书管理」页面支持对 API 服务进行新增、编辑（可只改地址或留空证书字段保持原证书，也可粘贴新 PEM 轮换证书）、查看已保存的三段 PEM 以及删除。客户端证书加入 Incus 服务端信任列表需在 Incus 主机通过 `incus config trust add-certificate` 完成，不在 incus-ui 中管理。

API 服务元数据保存在 SQLite `backend_profiles` 表，当前激活的 API 服务 ID 保存在 `app_settings.active_backend_id`；每个服务的三份证书写入数据库同级的 `certs/profiles/<id>/` 目录（目录 0700、文件 0600，默认位于 `~/.local/share/incus-ui/certs/profiles/`）。服务重启后自动恢复当前激活连接。旧版单后端配置（`app_settings.backend_url` + `certs/runtime/`）会在启动时自动迁移为第一个 API 服务并设为激活。未配置或未激活状态下，前端页面会有提示，代理请求返回 503 并说明需先完成 Web 配置。非管理员无法访问相关页面及接口。

### mTLS 证书生成与获取

incus-ui 通过双向 TLS（mTLS）连接 Incus API，需要三段 PEM 内容，对应关系如下：

| 后端配置字段 | 典型文件路径 | 来源 |
| --- | --- | --- |
| 客户端证书 (PEM) | `/root/incus-client/client.crt` | 为 incus-ui 单独生成，并加入 Incus 信任列表 |
| 客户端私钥 (PEM) | `/root/incus-client/client.key` | 与客户端证书配对生成，仅保存在本机 |
| 服务端证书 (PEM) | `/var/lib/incus/server.crt` | Incus 初始化时自动生成的自签名证书 |

**服务端证书（由 Incus 自动生成）**

- Incus 首次初始化或首次启动守护进程时会自动生成服务端证书与私钥：
  - `/var/lib/incus/server.crt`：公开证书，填入 incus-ui 的「服务端证书 (PEM)」
  - `/var/lib/incus/server.key`：服务端私钥，仅保留在 Incus 主机，**不要填写或上传到 incus-ui**
- snap 安装的数据目录通常为 `/var/snap/incus/common/var-lib-incus/`，请以实际路径为准。
- 该证书为自签名证书（主题形如 `CN=root@<主机名>`，有效期约 10 年），不是公共 CA 签发；请勿随意删除或覆盖服务端证书，否则客户端证书指纹校验会失效。

获取服务端证书：

```bash
# 方式一：在 Incus 主机直接读取（推荐）
cat /var/lib/incus/server.crt

# 方式二：没有主机 SSH 权限时，从网络抓取自签名证书
openssl s_client -connect 10.168.10.230:8443 </dev/null 2>/dev/null \
  | openssl x509 -outform PEM > server.crt
```

获取后可在本机核对证书指纹，与 Web「证书管理」或「后端配置」列表中显示的「服务端证书指纹」比对：

```bash
openssl x509 -in server.crt -noout -fingerprint -sha256
```

**客户端证书与私钥（需单独生成并加入信任）**

`/root/incus-client/` 不是 Incus 自动生成的目录，只是部署时的存放约定；Incus 服务端不会自动为 incus-ui 生成客户端证书。可使用 `openssl` 生成一对客户端证书与私钥：

```bash
mkdir -p /root/incus-client
openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes \
  -keyout /root/incus-client/client.key \
  -out /root/incus-client/client.crt \
  -days 3650 -subj "/CN=incus-ui"
chmod 600 /root/incus-client/client.key

# 将客户端证书加入 Incus 信任列表（否则 mTLS 请求会被拒绝）
incus config trust add-certificate /root/incus-client/client.crt --name incus-ui
```

也可以把 `client.crt` 复制到 Incus 主机后，在 Incus 主机或已有受信任的 Incus 客户端上执行 `incus config trust add-certificate` 将其加入 Incus 信任列表。

**在 Web 中配置**

1. 在「系统设置 → 证书管理」点击「添加 API 服务」，分别粘贴以下命令输出的完整 PEM 内容并保存：

```bash
cat /root/incus-client/client.crt   # 客户端证书 (PEM)
cat /root/incus-client/client.key   # 客户端私钥 (PEM)
cat /var/lib/incus/server.crt       # 服务端证书 (PEM)
```

2. 在「系统设置 → 后端配置」的 API 服务列表中找到刚添加的服务，点击「激活」并测试 mTLS 通信。

保存后证书会复制到 incus-ui 数据目录的 `certs/profiles/<id>/` 并持久化，后续服务重启无需再次读取这些源文件；更换或轮换证书时，在「证书管理」编辑对应 API 服务并粘贴新 PEM 保存即可立即生效。

## 配置

复制 `.env.example` 为 `.env` 并按需修改，常用变量：

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `INCUS_UI_BIND` | `0.0.0.0:18628` | 服务监听地址 |
| `INCUS_UI_DATABASE` | `~/.local/share/incus-ui/incus-ui.db` | SQLite 数据库路径 |
| `INCUS_UI_WEB_DIR` | 未设置（使用内嵌前端） | 可选：覆盖为外部前端静态目录（调试时无需重新编译二进制） |
| `INCUS_UI_SESSION_TTL_SECS` | `86400` | 登录会话有效期（秒） |
| `INCUS_UI_ACCESS_TOKEN_TTL_SECS` | `900` | JWT 访问令牌有效期（秒，范围 30-3600） |
| `INCUS_UI_JWT_SECRET` | 自动生成并持久化 | JWT HS256 签名密钥（至少 32 字符；未设置时自动生成并保存到数据库） |
| `INCUS_UI_COOKIE_SECURE` | `false` | HTTPS 部署时设为 `true` |
| `RUST_LOG` | `incus_ui=info,tower_http=warn` | 日志级别 |

### 命令行参数

以上配置均支持通过命令行参数指定，优先级为：命令行参数 > 环境变量 / `.env` > 默认值。查看简短英文帮助：

```bash
incus-ui --help
```

| 参数 | 对应变量 | 说明 |
| --- | --- | --- |
| `-b, --bind <ADDR>` | `INCUS_UI_BIND` | 服务监听地址 |
| `-d, --database <PATH>` | `INCUS_UI_DATABASE` | SQLite 数据库路径 |
| `-w, --web-dir <DIR>` | `INCUS_UI_WEB_DIR` | 覆盖为外部前端静态目录 |
| `-t, --session-ttl-secs <SECS>` | `INCUS_UI_SESSION_TTL_SECS` | 登录会话有效期（秒） |
| `--cookie-secure [<BOOL>]` | `INCUS_UI_COOKIE_SECURE` | 使用 Secure Cookie，单独写 `--cookie-secure` 等价于 `true` |
| `-l, --log-level <FILTER>` | `RUST_LOG` | 日志过滤级别 |

## 使用方式

```bash
# 安装依赖
make web-install

# 开发：后端服务（18628）+ 前端开发服务器（5173，/api 代理到 18628）
cargo run
make dev-web

# 构建当前平台后端并运行（先构建 web/dist，再嵌入二进制）
make run

# 检查与测试
make check

# 构建全部平台二进制与安装包到 dist/
make
```

release 构建要求先存在 `web/dist/index.html`，`make build` 与 `make dist` 会自动执行 `web-install` 与 `web-build`，按最新前端代码重新构建并嵌入二进制；直接执行 `cargo build --release` 前请先运行 `make web-build`。开发/测试阶段若尚未构建前端，`build.rs` 会写入占位页以便 `cargo check`、`cargo test` 通过。

`make` 使用 `cargo-zigbuild` 交叉编译 Linux（deb/rpm）、macOS（dmg）、Windows（msi）产物，需要本机安装 `zig`、`cargo-zigbuild`、`nfpm`、`wixl` 与 `hdiutil`，并已通过 `rustup target add` 添加对应目标。前端资源已嵌入二进制，各安装包只包含单一可执行文件（Linux 安装至 `/usr/bin/incus-ui`，Windows 与 macOS 为独立 exe / 应用二进制）；如调试时需要改用外部目录，可设置 `INCUS_UI_WEB_DIR` 覆盖内嵌资源。

默认管理员账号：`admin`，默认密码：`admin123456`。首次登录后请在右上角用户菜单中打开「修改密码」，填写旧密码并两次输入新密码；管理员在「用户管理」中为其他用户修改密码时同样需要提供旧密码并两次输入新密码，编辑当前登录账号时会提示通过右上角用户菜单修改密码。

浏览器访问 `http://127.0.0.1:18628`，页面默认显示简体中文，可在顶栏切换语言与主题。

## 安装包与内嵌前端

- 前端 `web/dist` 资源在编译时通过 `rust-embed` 嵌入可执行文件，运行时不依赖工作目录、`/usr/share/incus-ui/web` 或可执行文件同级的 `web/dist`。
- `make` 生成的 `dist/` 目录中，各平台二进制以及 deb/rpm/msi/dmg 安装包均已包含前端资源，只包含单一可执行文件；安装或解压后直接启动即可访问 Web 界面，无需单独部署前端文件或配置静态站点。
- 构建顺序：`make build` 与 `make dist` 会自动先安装前端依赖并执行 `make web-build` 更新 `web/dist`，再编译 Rust 内嵌最新前端资源；单独执行 `cargo build --release` 前需确保 `web/dist/index.html` 已存在，否则 `build.rs` 会直接报错提示。开发/检查构建在前端尚未构建时会写入占位页，不影响 `cargo check` 与 `cargo test`。
- 后端直接响应内嵌资源：`index.html` 使用 `no-cache`，`/assets/*` 哈希资源使用长期不可变缓存，前端路由未命中时回退到 `index.html`，缺失静态资源返回 404。
- 如需在调试时改用外部前端目录，可设置 `INCUS_UI_WEB_DIR=/path/to/web/dist` 覆盖内嵌资源；留空或不设置则使用内嵌前端。
- 升级时只需替换可执行文件（或升级安装包）并重启服务，前后端会同步更新。

### Linux 系统服务（systemd）

Linux 的 deb/rpm 安装包内置 `incus-ui.service`（安装路径 `/usr/lib/systemd/system/incus-ui.service`）及安装/卸载生命周期脚本：

- **安装前**：如果旧服务正在运行，先停止旧进程，避免替换二进制后仍运行旧实例。
- **安装后**：执行 `systemctl daemon-reload`，启用开机自启并启动 `incus-ui.service`。
- **卸载前**：真正卸载时停止并禁用 `incus-ui.service`；升级场景保留启用状态，避免误停服务。
- **卸载后**：刷新 systemd 配置并清理失败状态；不会自动删除数据库、证书等用户数据。

安装完成后常用管理命令：

```bash
systemctl status incus-ui
systemctl restart incus-ui
systemctl stop incus-ui
journalctl -u incus-ui -f
```

服务默认以 `root` 运行 `/usr/bin/incus-ui`，默认监听 `0.0.0.0:18628`，数据与运行时证书默认位于 `/root/.local/share/incus-ui/`；如需修改监听地址或数据库路径，可创建 `/etc/default/incus-ui` 写入对应环境变量（例如 `INCUS_UI_BIND=0.0.0.0:18628`、`INCUS_UI_DATABASE=/var/lib/incus-ui/incus-ui.db`），然后重启服务。Incus API 地址与 mTLS 证书统一在登录后的「系统设置 → 证书管理」中添加，并在「系统设置 → 后端配置」中激活。如需以其他用户运行，可在 systemd 覆盖配置中设置 `User`/`Group` 及 `HOME`。

## 参考项目

本项目在界面交互、页面结构与 Incus Web 管理能力规划上参考了以下开源项目：

- [zabbly/incus-ui-canonical](https://github.com/zabbly/incus-ui-canonical)：Zabbly 基于 [canonical/lxd-ui](https://github.com/canonical/lxd-ui) 维护的 Incus 适配版本（会频繁 rebase），使用 TypeScript + React 实现，采用 GPL-3.0 协议。该项目面向 Incus 的浏览器管理体验为本项目提供了重要参考。

本项目是独立实现的 Web 控制台与 Rust 后端（认证、SQLite 用户管理、mTLS API 代理、前端资源内嵌与多平台打包），并非上述项目的官方版本或分发；相关名称、商标与版权归各自权利人所有。

## 开源协议

本项目采用 [GNU General Public License v3.0](LICENSE)（SPDX：`GPL-3.0-only`）授权，完整协议条款见根目录 [LICENSE](LICENSE) 文件。

GPL-3.0 的核心内容：

- 允许用户自由运行、研究、修改和分发本项目及其衍生作品，包括商业使用。
- 分发本项目或基于本项目修改的衍生作品时，必须以 GPL-3.0 协议开源，并提供完整的对应源代码。
- 分发时必须保留版权声明与许可证声明，不得附加额外的法律或技术限制。
- 本软件按“现状”提供，不附带任何明示或默示担保；作者不对使用本软件造成的损失承担责任。
- 分发安装包或二进制产物时，应同时附带本协议文本；Linux 安装包会将 `LICENSE` 安装到 `/usr/share/doc/incus-ui/LICENSE`。
