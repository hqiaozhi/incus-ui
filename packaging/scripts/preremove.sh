#!/bin/sh
# 卸载前停止并禁用服务；升级过程中的停止与重启由 preinstall/postinstall 负责
set -e

if command -v systemctl >/dev/null 2>&1; then
    case "${1:-}" in
        upgrade|failed-upgrade|1)
            ;;
        *)
            systemctl stop incus-ui.service >/dev/null 2>&1 || true
            systemctl disable incus-ui.service >/dev/null 2>&1 || true
            ;;
    esac
fi

exit 0
