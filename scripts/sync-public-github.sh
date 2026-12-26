#!/usr/bin/env bash
set -euo pipefail

# Leak-proof Public GitHub Sync for Purrfolio
#
# Exports a CLEAN public copy of the codebase + Work/Resume/Engineering showcase
# while STRICTLY stripping all personal notes, cat albums, music sheets, personal uploads,
# sparks, Noir memory, secrets, and private history.
#
# Usage:
#   bash scripts/sync-public-github.sh --dry-run      # Export to /tmp & verify zero personal files
#   bash scripts/sync-public-github.sh --push-code    # Push clean code to JordanWu1997/Purrfolio
#   bash scripts/sync-public-github.sh --push-pages   # Push clean showcase to JordanWu1997/JordanWu1997.github.io
#   bash scripts/sync-public-github.sh --push-all     # Push to BOTH Purrfolio and JordanWu1997.github.io

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
EXPORT_DIR="/tmp/purrfolio-public-export"
CACHE_GIT="${HOME}/.cache/purrfolio-public-git"
CODE_REMOTE="${GITHUB_CODE_REMOTE:-git@github.com:JordanWu1997/Purrfolio.git}"
PAGES_REMOTE="${GITHUB_PAGES_REMOTE:-git@github.com:JordanWu1997/JordanWu1997.github.io.git}"

MODE="${1:---dry-run}"

rm -rf "${EXPORT_DIR}"
mkdir -p "${EXPORT_DIR}"

rsync -a --delete \
  --exclude='.git/' \
  --exclude='node_modules/' \
  --exclude='dist/' \
  --exclude='.astro/' \
  --exclude='__pycache__/' \
  --exclude='.env' \
  --exclude='.studio_auth.json' \
  --exclude='.llm_settings.json' \
  --exclude='.contact_messages.json' \
  --exclude='.site_telemetry.json' \
  --exclude='material/' \
  --exclude='legacy_public/' \
  --exclude='editor_server.py' \
  --exclude='PLAN.md' \
  --exclude='docs/logs/screenshots/' \
  --exclude='src/content/notes/*.md' \
  --exclude='src/content/cats/*.md' \
  --exclude='src/content/sheets/*.md' \
  --exclude='public/images/cats/*' \
  --exclude='public/images/sheets/*' \
  --exclude='public/images/uploads/*' \
  --exclude='src/data/sparks.json' \
  --exclude='src/data/noir-memory.json' \
  "${ROOT}/" "${EXPORT_DIR}/"

# Keep empty collection directories & clean empty sparks.json so public repo clones build out of the box
mkdir -p "${EXPORT_DIR}/src/content/notes" "${EXPORT_DIR}/src/content/cats" "${EXPORT_DIR}/src/content/sheets"
mkdir -p "${EXPORT_DIR}/public/images/cats" "${EXPORT_DIR}/public/images/sheets" "${EXPORT_DIR}/public/images/uploads"
touch "${EXPORT_DIR}/src/content/notes/.gitkeep" \
      "${EXPORT_DIR}/src/content/cats/.gitkeep" \
      "${EXPORT_DIR}/src/content/sheets/.gitkeep" \
      "${EXPORT_DIR}/public/images/cats/.gitkeep" \
      "${EXPORT_DIR}/public/images/sheets/.gitkeep" \
      "${EXPORT_DIR}/public/images/uploads/.gitkeep"
printf '[]\n' > "${EXPORT_DIR}/src/data/sparks.json"

# Hard safety assertions — abort immediately if ANY personal file or secret slipped through!
LEAKED=0
for check in ".env" ".studio_auth.json" ".llm_settings.json" ".contact_messages.json" ".site_telemetry.json" "material" "src/data/noir-memory.json"; do
  if [ -e "${EXPORT_DIR}/${check}" ]; then
    echo "ERROR: Private path leaked into export: ${check}" >&2
    LEAKED=1
  fi
done
NOTE_CNT=$(find "${EXPORT_DIR}/src/content/notes" -name '*.md' | wc -l)
CAT_CNT=$(find "${EXPORT_DIR}/src/content/cats" -name '*.md' | wc -l)
SHEET_CNT=$(find "${EXPORT_DIR}/src/content/sheets" -name '*.md' | wc -l)
if [ "${NOTE_CNT}" -ne 0 ] || [ "${CAT_CNT}" -ne 0 ] || [ "${SHEET_CNT}" -ne 0 ]; then
  echo "ERROR: Personal collection markdown files leaked (notes=${NOTE_CNT}, cats=${CAT_CNT}, sheets=${SHEET_CNT})" >&2
  LEAKED=1
fi
if [ "${LEAKED}" -ne 0 ]; then
  exit 1
fi

SIZE=$(du -sh "${EXPORT_DIR}" | awk '{print $1}')
PROJ_CNT=$(find "${EXPORT_DIR}/src/content/projects" -name '*.md' | wc -l)
echo "✓ Clean public export ready at ${EXPORT_DIR} (${SIZE})"
echo "  Projects: ${PROJ_CNT} | Notes: 0 | Cats: 0 | Sheets: 0 | Secrets: 0"

if [ "${MODE}" = "--dry-run" ]; then
  echo "Dry run complete (nothing pushed). Use --push-code, --push-pages, or --push-all when ready."
  exit 0
fi

# Maintain a clean dedicated public git working tree (never exposes local private commit history!)
mkdir -p "${CACHE_GIT}"
if [ ! -d "${CACHE_GIT}/.git" ]; then
  git -C "${CACHE_GIT}" init -b main
  git -C "${CACHE_GIT}" config user.name "Kuan-Hsien Wu"
  git -C "${CACHE_GIT}" config user.email "jordankhwu@gmail.com"
fi

rsync -a --delete --exclude='.git/' "${EXPORT_DIR}/" "${CACHE_GIT}/"
git -C "${CACHE_GIT}" add -A
if ! git -C "${CACHE_GIT}" diff --cached --quiet; then
  COMMIT_MSG="sync: update Purrfolio public showcase ($(date -u +%Y-%m-%d\ %H:%M\ UTC))"
  git -C "${CACHE_GIT}" commit -m "${COMMIT_MSG}"
else
  echo "No file changes since last public sync."
fi

push_target() {
  local name="$1"
  local url="$2"
  if git -C "${CACHE_GIT}" remote get-url "${name}" >/dev/null 2>&1; then
    git -C "${CACHE_GIT}" remote set-url "${name}" "${url}"
  else
    git -C "${CACHE_GIT}" remote add "${name}" "${url}"
  fi
  echo "→ Pushing clean public snapshot to ${name} (${url})..."
  git -C "${CACHE_GIT}" push -u "${name}" main
}

case "${MODE}" in
  --push-code)
    push_target code "${CODE_REMOTE}"
    ;;
  --push-pages)
    push_target pages "${PAGES_REMOTE}"
    ;;
  --push-all)
    push_target code "${CODE_REMOTE}"
    push_target pages "${PAGES_REMOTE}"
    ;;
  *)
    echo "Unknown option: ${MODE}. Use --dry-run, --push-code, --push-pages, or --push-all." >&2
    exit 1
    ;;
esac

echo "✓ Public GitHub sync complete!"
