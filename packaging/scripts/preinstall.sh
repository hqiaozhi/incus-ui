#!/bin/sh
# 安装或升级前停止正在运行的旧服务，避免二进制替换后仍运行旧进程
set -e

if command -v systemctl >/dev/null 2>&1; then
    systemctl stop incus-ui.service >/dev/null 2>&1 || true
fi

exit 0
