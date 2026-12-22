#!/bin/sh
# One-command SkillDesk install: downloads the standalone CLI and configures
# the skill + instructions for every detected agent harness on this machine.
#
#   curl -fsSL https://raw.githubusercontent.com/slomo-b/skilldesk/master/install.sh | sh -s -- --url https://skilldesk.169.58.168.180.sslip.io --key sd_live_...
#
# Optional:
#   SKILLDESK_SOURCE_DIR=/path/to/skilldesk   copy CLI files from a local checkout
#   SKILLDESK_REF=master                      git ref for raw GitHub downloads
#   SKILLDESK_INSTALL_DIR=...                 default ~/.local/share/skilldesk/cli
#   SKILLDESK_BIN_DIR=...                     default ~/.local/bin
# Extra arguments are forwarded to `skilldesk setup` (--all, --targets, --project, --dry-run, ...).
set -eu

REPO="${SKILLDESK_REPO:-slomo-b/skilldesk}"
REF="${SKILLDESK_REF:-master}"
BASE_URL="${SKILLDESK_BASE_URL:-https://raw.githubusercontent.com/${REPO}/${REF}}"
INSTALL_DIR="${SKILLDESK_INSTALL_DIR:-${HOME}/.local/share/skilldesk/cli}"
BIN_DIR="${SKILLDESK_BIN_DIR:-${HOME}/.local/bin}"
BIN_PATH="${BIN_DIR}/skilldesk"

fail() {
  printf 'SkillDesk install failed: %s\n' "$1" >&2
  exit 1
}

command -v node >/dev/null 2>&1 || fail "Node.js 20+ is required (node not found on PATH)."
NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)"
[ "${NODE_MAJOR}" -ge 20 ] || fail "Node.js 20+ is required (found $(node -v 2>/dev/null || echo unknown))."

FILES="skilldesk.mjs gate.mjs agent-assets.mjs agent-setup.mjs"

fetch_file() {
  src="$1"
  dest="$2"
  if [ -n "${SKILLDESK_SOURCE_DIR:-}" ]; then
    [ -f "${SKILLDESK_SOURCE_DIR}/cli/${src}" ] || fail "missing ${SKILLDESK_SOURCE_DIR}/cli/${src}"
    cp "${SKILLDESK_SOURCE_DIR}/cli/${src}" "${dest}.tmp"
    mv "${dest}.tmp" "${dest}"
    return
  fi
  if command -v curl >/dev/null 2>&1; then
    curl -fsSL "${BASE_URL}/cli/${src}" -o "${dest}.tmp" || fail "could not download cli/${src} from ${BASE_URL}"
    mv "${dest}.tmp" "${dest}"
  elif command -v wget >/dev/null 2>&1; then
    wget -qO "${dest}.tmp" "${BASE_URL}/cli/${src}" || fail "could not download cli/${src} from ${BASE_URL}"
    mv "${dest}.tmp" "${dest}"
  else
    fail "curl or wget is required to download the SkillDesk CLI."
  fi
}

mkdir -p "${INSTALL_DIR}" "${BIN_DIR}"
for file in ${FILES}; do
  fetch_file "${file}" "${INSTALL_DIR}/${file}"
done
chmod 755 "${INSTALL_DIR}/skilldesk.mjs"

if [ -L "${BIN_PATH}" ] || [ ! -e "${BIN_PATH}" ]; then
  ln -sfn "${INSTALL_DIR}/skilldesk.mjs" "${BIN_PATH}"
else
  printf 'Note: %s already exists and is not a symlink; leaving it in place.\n' "${BIN_PATH}" >&2
fi

# Configure all detected harnesses (or explicit --targets/--all from the forwarded args).
node "${INSTALL_DIR}/skilldesk.mjs" setup "$@"

case ":${PATH}:" in
  *":${BIN_DIR}:"*) ;;
  *)
    printf '\nNote: %s is not on your PATH yet. Add:\n  export PATH="%s:$PATH"\n' "${BIN_DIR}" "${BIN_DIR}"
    ;;
esac

printf '\nSkillDesk CLI ready: %s\n' "${BIN_PATH}"
