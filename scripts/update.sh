#!/bin/bash
set -e

# wcbot 更新腳本
# 使用方式: curl -fsSL https://raw.githubusercontent.com/USER/wcbot/main/scripts/update.sh | bash

INSTALL_DIR="${WCBOT_DIR:-$HOME/wcbot}"
REPO="${WCBOT_REPO:-rextumail-dotcom/wcbot}"
BRANCH="${WCBOT_BRANCH:-main}"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

log() { echo -e "${GREEN}[wcbot]${NC} $1"; }
warn() { echo -e "${YELLOW}[wcbot]${NC} $1"; }
error() { echo -e "${RED}[wcbot]${NC} $1"; exit 1; }

echo ""
echo -e "${CYAN}╔════════════════════════════════════════╗${NC}"
echo -e "${CYAN}║       wcbot 更新程式                   ║${NC}"
echo -e "${CYAN}╚════════════════════════════════════════╝${NC}"
echo ""

# 檢查安裝目錄
if [ ! -d "$INSTALL_DIR" ]; then
    error "找不到 wcbot 安裝目錄: $INSTALL_DIR"
fi

cd "$INSTALL_DIR"

# 備份 .env
if [ -f ".env" ]; then
    log "備份設定檔..."
    cp .env .env.backup
fi

# 取得目前版本
OLD_VERSION="unknown"
if [ -f "package.json" ]; then
    OLD_VERSION=$(grep '"version"' package.json | head -1 | sed 's/.*: *"\([^"]*\)".*/\1/')
fi
log "目前版本: $OLD_VERSION"

# 下載新版本
log "下載最新版本..."
curl -fsSL "https://github.com/$REPO/archive/refs/heads/$BRANCH.tar.gz" -o /tmp/wcbot-update.tar.gz

# 解壓到暫存目錄
rm -rf /tmp/wcbot-update
mkdir -p /tmp/wcbot-update
tar -xzf /tmp/wcbot-update.tar.gz -C /tmp/wcbot-update --strip-components=1

# 複製新檔案 (保留 .env 和 node_modules)
log "更新檔案..."
cp /tmp/wcbot-update/src/discord-standalone.ts src/ 2>/dev/null || true
cp /tmp/wcbot-update/package.standalone.json . 2>/dev/null || true
cp /tmp/wcbot-update/tsconfig.standalone.json . 2>/dev/null || true
cp /tmp/wcbot-update/scripts/*.sh scripts/ 2>/dev/null || true

# 使用獨立版本設定
if [ -f "package.standalone.json" ]; then
    cp package.standalone.json package.json
fi
if [ -f "tsconfig.standalone.json" ]; then
    cp tsconfig.standalone.json tsconfig.json
fi

# 取得新版本
NEW_VERSION=$(grep '"version"' package.json | head -1 | sed 's/.*: *"\([^"]*\)".*/\1/')
log "新版本: $NEW_VERSION"

# 還原 .env
if [ -f ".env.backup" ]; then
    log "還原設定檔..."
    mv .env.backup .env
fi

# 更新依賴
log "更新依賴套件..."
npm install

# 重新編譯
log "編譯..."
npm run build

# 重啟服務
log "重啟 Bot..."
pm2 restart wcbot-discord

# 清理
rm -rf /tmp/wcbot-update /tmp/wcbot-update.tar.gz

echo ""
echo -e "${GREEN}╔════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║         更新完成！                     ║${NC}"
echo -e "${GREEN}╚════════════════════════════════════════╝${NC}"
echo ""
echo -e "  版本: ${YELLOW}$OLD_VERSION${NC} → ${GREEN}$NEW_VERSION${NC}"
echo ""
pm2 status wcbot-discord
echo ""
echo -e "查看日誌: ${CYAN}pm2 logs wcbot-discord${NC}"
echo ""
