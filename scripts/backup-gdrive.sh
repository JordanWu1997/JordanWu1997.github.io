#!/usr/bin/env bash
set -euo pipefail

# Automated Whole-Project Backup to Google Drive via rclone
#
# Backs up:
#   1. Live Mirror  -> ${RCLONE_REMOTE}:Purrfolio/mirror/     (all notes, projects, cats, sheets, media, code)
#   2. Daily Archive -> ${RCLONE_REMOTE}:Purrfolio/snapshots/ (compressed .tar.gz, auto-pruned after 30 days)
#   3. Encrypted Private Vault -> ${RCLONE_CRYPT_REMOTE}:     (.env, auth, LLM settings, inbox, telemetry, material/)
#
# Usage:
#   bash scripts/backup-gdrive.sh --dry-run
#   bash scripts/backup-gdrive.sh

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export PATH="${HOME}/.local/bin:${PATH}"
RCLONE_REMOTE="${RCLONE_REMOTE:-gdrive}"
RCLONE_CRYPT_REMOTE="${RCLONE_CRYPT_REMOTE:-gdrive-crypt}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"
DRY_RUN=0
if [ "${1:-}" = "--dry-run" ]; then
  DRY_RUN=1
fi

if ! command -v rclone >/dev/null 2>&1; then
  echo "ERROR: rclone is not installed yet." >&2
  echo "Install with: curl -fsSL https://rclone.org/install.sh | sudo bash" >&2
  echo "Then follow: docs/DEPLOYMENT_AND_BACKUP_GUIDE.md" >&2
  exit 1
fi

REMOTES=$(rclone listremotes 2>/dev/null || true)
if ! printf '%s\n' "${REMOTES}" | grep -qx "${RCLONE_REMOTE}:"; then
  echo "ERROR: rclone remote '${RCLONE_REMOTE}:' is not configured yet." >&2
  echo "Run 'rclone config' to connect Google Drive (see docs/DEPLOYMENT_AND_BACKUP_GUIDE.md)." >&2
  exit 1
fi

DRY_FLAG=()
if [ "${DRY_RUN}" -eq 1 ]; then
  DRY_FLAG=(--dry-run)
  echo "=== DRY RUN MODE (no files will be uploaded or deleted) ==="
fi

echo "[1/3] Syncing live mirror (notes, projects, cats, sheets, media, code) -> ${RCLONE_REMOTE}:Purrfolio/mirror/"
rclone sync "${ROOT}" "${RCLONE_REMOTE}:Purrfolio/mirror" \
  "${DRY_FLAG[@]}" \
  --exclude 'node_modules/**' \
  --exclude 'dist/**' \
  --exclude '.astro/**' \
  --exclude '.git/**' \
  --exclude '__pycache__/**' \
  --exclude 'docs/logs/screenshots/**' \
  --exclude '.env' \
  --exclude '.studio_auth.json' \
  --exclude '.llm_settings.json' \
  --exclude '.contact_messages.json' \
  --exclude '.site_telemetry.json' \
  --exclude 'material/**' \
  --fast-list \
  --transfers 4

TODAY="$(date +%Y-%m-%d)"
SNAP_FILE="/tmp/purrfolio-${TODAY}.tar.gz"
trap 'rm -f "${SNAP_FILE}"' EXIT

echo "[2/3] Creating dated snapshot ${SNAP_FILE} -> ${RCLONE_REMOTE}:Purrfolio/snapshots/"
tar -czf "${SNAP_FILE}" \
  --exclude='node_modules' \
  --exclude='dist' \
  --exclude='.astro' \
  --exclude='.git' \
  --exclude='__pycache__' \
  --exclude='docs/logs/screenshots' \
  --exclude='.env' \
  --exclude='.studio_auth.json' \
  --exclude='.llm_settings.json' \
  --exclude='.contact_messages.json' \
  --exclude='.site_telemetry.json' \
  --exclude='material' \
  -C "${ROOT}" .

SNAP_SIZE="$(du -sh "${SNAP_FILE}" | awk '{print $1}')"
echo "      Snapshot size: ${SNAP_SIZE}"
rclone copy "${SNAP_FILE}" "${RCLONE_REMOTE}:Purrfolio/snapshots" "${DRY_FLAG[@]}"

echo "      Pruning snapshots older than ${RETENTION_DAYS} days..."
if rclone lsf "${RCLONE_REMOTE}:Purrfolio/snapshots" >/dev/null 2>&1; then
  rclone delete "${RCLONE_REMOTE}:Purrfolio/snapshots" --min-age "${RETENTION_DAYS}d" "${DRY_FLAG[@]}"
else
  echo "      (Snapshots folder does not exist yet — skipping prune)"
fi

if printf '%s\n' "${REMOTES}" | grep -qx "${RCLONE_CRYPT_REMOTE}:"; then
  echo "[3/3] Backing up private dotfiles & material/ -> encrypted ${RCLONE_CRYPT_REMOTE}:"
  PRIV_STAGE="/tmp/purrfolio-priv-stage"
  rm -rf "${PRIV_STAGE}"
  mkdir -p "${PRIV_STAGE}"
  trap 'rm -rf "${SNAP_FILE}" "${PRIV_STAGE}"' EXIT
  for f in .env .studio_auth.json .llm_settings.json .contact_messages.json .site_telemetry.json; do
    [ -f "${ROOT}/${f}" ] && cp -a "${ROOT}/${f}" "${PRIV_STAGE}/"
  done
  [ -d "${ROOT}/material" ] && cp -a "${ROOT}/material" "${PRIV_STAGE}/material"
  rclone sync "${PRIV_STAGE}" "${RCLONE_CRYPT_REMOTE}:Purrfolio-Private" "${DRY_FLAG[@]}"
else
  echo "[3/3] SKIPPED encrypted private secrets backup ('${RCLONE_CRYPT_REMOTE}:' not configured yet)."
  echo "      Tip: Configure an rclone 'crypt' remote named '${RCLONE_CRYPT_REMOTE}' to safely back up .env, auth & material/."
fi

echo "✓ Google Drive backup finished ($(date '+%Y-%m-%d %H:%M:%S'))."
