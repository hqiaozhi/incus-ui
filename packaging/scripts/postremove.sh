#!/bin/sh
# 卸载完成后刷新 systemd 状态；用户数据与证书目录保留，不自动删除
set -e

if command -v systemctl >/dev/null 2>&1; then
    systemctl daemon-reload >/dev/null 2>&1 || true
    systemctl reset-failed incus-ui.service >/dev/null 2>&1 || true
fi

exit 0
