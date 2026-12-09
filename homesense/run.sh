#!/usr/bin/env bash
# =============================================================================
# HomeSense 知家 — 加载项启动脚本
# 职责：把 HA 加载项配置（/data/options.json）翻译成应用需要的环境变量，
#       首次启动生成安全空白配置、可选地预先建好管理员，然后交给上游入口脚本。
#
# DATA_ROOT / APP_ROOT 仅供本机调试时改路径，加载项运行时不设置。
# =============================================================================
set -euo pipefail

DATA_ROOT="${HOMESENSE_ADDON_DATA_ROOT:-/data}"
APP_ROOT="${HOMESENSE_ADDON_APP_ROOT:-/app}"
OPTIONS="$DATA_ROOT/options.json"
DATA_DIR="$DATA_ROOT/runtime"
CONFIG_PATH="$DATA_ROOT/config/config.json"
ACCOUNTS_PATH="$DATA_DIR/accounts.json"

log() { echo "[homesense] $*"; }

# 用 node 读 options.json（避免额外依赖 jq），值原样输出不经过 shell 解析
export OPTIONS_PATH="$OPTIONS"
option() {
  node -e '
    let raw = {};
    try { raw = require(process.env.OPTIONS_PATH); } catch { raw = {}; }
    const value = raw[process.argv[1]];
    process.stdout.write(typeof value === "string" ? value : value == null ? "" : String(value));
  ' "$1"
}

mkdir -p "$DATA_ROOT/config" "$DATA_DIR" "$DATA_ROOT/snapshots" "$DATA_ROOT/audio"
chmod 700 "$DATA_ROOT/config" "$DATA_DIR" 2>/dev/null || true

TZ_VALUE="$(option timezone)"
export TZ="${TZ_VALUE:-Asia/Shanghai}"

export HOMESENSE_DATA_DIR="$DATA_DIR"
export HOMESENSE_CONFIG_PATH="$CONFIG_PATH"
export HOMESENSE_HOST=0.0.0.0
export NODE_ENV=production

# 产品统计默认关闭（上游默认开启 GA4），需要时在加载项配置里填 measurement id
export HOMESENSE_GA_MEASUREMENT_ID="$(option ga_measurement_id)"

# 局域网 API 兼容凭据，上游要求 >= 24 位；不合格就交给入口脚本自动生成
ACCESS_TOKEN="$(option access_token)"
if [ -n "$ACCESS_TOKEN" ]; then
  if [ "${#ACCESS_TOKEN}" -ge 24 ]; then
    export HOMESENSE_ACCESS_TOKEN="$ACCESS_TOKEN"
  else
    log "access_token 少于 24 位，已忽略；自动生成的令牌保存在 $DATA_DIR/.access-token"
  fi
fi

# 远程初始化码：上游要求 32 位以上 [A-Za-z0-9_-]
SETUP_CODE="$(option setup_code)"
if [ -n "$SETUP_CODE" ]; then
  if [[ "${#SETUP_CODE}" -ge 32 && "$SETUP_CODE" =~ ^[A-Za-z0-9_-]+$ ]]; then
    export HOMESENSE_SETUP_TOKEN="$SETUP_CODE"
  else
    log "setup_code 需为 32 位以上字母数字（可含 - 或 _），已忽略并改为自动生成"
  fi
fi

# 首次启动：生成空白配置；配置里同时给了 HA 地址与令牌就直接预填
if [ ! -f "$CONFIG_PATH" ]; then
  ADDON_HA_URL="$(option ha_url)" ADDON_HA_TOKEN="$(option ha_token)" \
    HOMESENSE_CONFIG_PATH="$CONFIG_PATH" node "$APP_ROOT/addon-bootstrap.js"
fi

# 可选：用配置里的账号预先创建管理员，免去抄写初始化码
ADMIN_USER="$(option admin_username)"
ADMIN_PASSWORD="$(option admin_password)"
if [ ! -f "$ACCOUNTS_PATH" ] && [ -n "$ADMIN_USER" ] && [ -n "$ADMIN_PASSWORD" ]; then
  HOMESENSE_ADMIN_USER="$ADMIN_USER" HOMESENSE_ADMIN_PASSWORD="$ADMIN_PASSWORD" \
    node "$APP_ROOT/scripts/init-admin.js" || log "预设管理员创建失败，改走网页初始化"
fi

log "数据目录：$DATA_DIR（含配置、账号、快照与 SQLite 账本，备份整个 /data 即可）"
log "控制台：http://<HA 地址>:8090/  首次未建管理员时，日志里会打印初始化码"

exec node "$APP_ROOT/scripts/container-entrypoint.js"
