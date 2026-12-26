#!/usr/bin/env bash
set -euo pipefail

# Install and enable Kuan-Hsien Wu's single-port Python sidecar as a 24/7 systemd user daemon
# Usage: bash scripts/install-service.sh

UNIT_DIR="${HOME}/.config/systemd/user"
mkdir -p "${UNIT_DIR}"
cp -f "$(dirname "$0")/khw-web.service" "${UNIT_DIR}/khw-web.service"

systemctl --user daemon-reload
systemctl --user enable --now khw-web.service
loginctl enable-linger "${USER}" 2>/dev/null || true

echo "✓ khw-web.service installed and started."
systemctl --user status khw-web.service --no-pager || true
