#!/bin/sh
# 安装或升级后重新加载 systemd 配置，启用并启动 incus-ui 服务
set -e

if command -v systemctl >/dev/null 2>&1; then
    systemctl daemon-reload >/dev/null 2>&1 || true
    systemctl enable incus-ui.service >/dev/null 2>&1 || true
    if ! systemctl restart incus-ui.service >/dev/null 2>&1; then
        echo "incus-ui: 无法自动启动服务，请检查 systemd 环境后手动执行 systemctl enable --now incus-ui" >&2
    fi
fi

exit 0
