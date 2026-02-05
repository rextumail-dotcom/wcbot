#!/bin/bash
set -e

# wcbot Discord Bot 一鍵安裝腳本
# 使用方式: curl -fsSL https://raw.githubusercontent.com/USER/wcbot/main/scripts/install.sh | bash

# ========== 設定區 ==========
REPO="${WCBOT_REPO:-rextumail-dotcom/wcbot}"  # GitHub repo
BRANCH="${WCBOT_BRANCH:-main}"
INSTALL_DIR="${WCBOT_DIR:-$HOME/wcbot}"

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
echo -e "${CYAN}║     wcbot Discord Bot 安裝程式        ║${NC}"
echo -e "${CYAN}╚════════════════════════════════════════╝${NC}"
echo ""

# 檢查 Discord Token
DISCORD_TOKEN="${DISCORD_BOT_TOKEN:-$1}"
if [ -z "$DISCORD_TOKEN" ]; then
    # 檢查是否為互動式終端
    if [ -t 0 ]; then
        echo -e "${YELLOW}請輸入 Discord Bot Token${NC}"
        echo "(從 https://discord.com/developers/applications 取得)"
        echo ""
        read -p "Token: " DISCORD_TOKEN
    else
        # 非互動式 (curl | bash)，顯示使用說明
        echo -e "${RED}錯誤: 需要 Discord Bot Token${NC}"
        echo ""
        echo "使用方式:"
        echo -e "  ${CYAN}curl -fsSL https://raw.githubusercontent.com/$REPO/main/scripts/install.sh | bash -s -- YOUR_TOKEN${NC}"
        echo ""
        echo "或使用環境變數:"
        echo -e "  ${CYAN}DISCORD_BOT_TOKEN=xxx curl -fsSL ... | bash${NC}"
        echo ""
        echo "取得 Token: https://discord.com/developers/applications"
        exit 1
    fi
fi
[ -z "$DISCORD_TOKEN" ] && error "需要 Discord Bot Token"

# 檢查 Claude Model
CLAUDE_MODEL="${CLAUDE_MODEL:-sonnet}"

log "安裝目錄: $INSTALL_DIR"
log "Claude 模型: $CLAUDE_MODEL"
echo ""

# 1. 檢查/安裝 Node.js
log "檢查 Node.js..."
if ! command -v node &> /dev/null; then
    log "安裝 Node.js 20.x..."
    if command -v apt-get &> /dev/null; then
        curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
        sudo apt-get install -y nodejs
    elif command -v yum &> /dev/null; then
        curl -fsSL https://rpm.nodesource.com/setup_20.x | sudo bash -
        sudo yum install -y nodejs
    elif command -v brew &> /dev/null; then
        brew install node@20
    else
        error "無法自動安裝 Node.js，請先手動安裝: https://nodejs.org/"
    fi
fi
echo -e "  Node.js: ${GREEN}$(node --version)${NC}"

# 2. 檢查/安裝 PM2
log "檢查 PM2..."
if ! command -v pm2 &> /dev/null; then
    log "安裝 PM2..."
    sudo npm install -g pm2
fi
echo -e "  PM2: ${GREEN}$(pm2 --version)${NC}"

# 3. 檢查/安裝 Claude CLI
log "檢查 Claude CLI..."
CLAUDE_PATH=""
if command -v claude &> /dev/null; then
    CLAUDE_PATH="$(which claude)"
elif [ -f "$HOME/.local/bin/claude" ]; then
    CLAUDE_PATH="$HOME/.local/bin/claude"
elif [ -f "/root/.local/bin/claude" ]; then
    CLAUDE_PATH="/root/.local/bin/claude"
fi

if [ -z "$CLAUDE_PATH" ]; then
    log "安裝 Claude CLI..."
    npm install -g @anthropic-ai/claude-code || {
        warn "npm 全域安裝失敗，嘗試本地安裝..."
        mkdir -p "$HOME/.local/bin"
        npm install @anthropic-ai/claude-code --prefix "$HOME/.local"
        CLAUDE_PATH="$HOME/.local/bin/claude"
    }
    CLAUDE_PATH="$(which claude 2>/dev/null || echo "$HOME/.local/bin/claude")"
fi
echo -e "  Claude CLI: ${GREEN}$CLAUDE_PATH${NC}"

# 4. 下載程式碼
log "下載 wcbot..."
mkdir -p "$INSTALL_DIR"
cd "$INSTALL_DIR"

if [ -d ".git" ]; then
    log "更新現有程式碼..."
    git pull
else
    # 下載並解壓
    curl -fsSL "https://github.com/$REPO/archive/refs/heads/$BRANCH.tar.gz" | tar -xz --strip-components=1
fi

# 5. 使用獨立版本設定
log "設定獨立版本..."
if [ -f "package.standalone.json" ]; then
    cp package.standalone.json package.json
fi
if [ -f "tsconfig.standalone.json" ]; then
    cp tsconfig.standalone.json tsconfig.json
fi

# 6. 安裝依賴
log "安裝依賴套件..."
npm install

# 7. 建立 .env
log "設定環境變數..."
cat > .env << ENVFILE
DISCORD_BOT_TOKEN=$DISCORD_TOKEN
CLAUDE_MODEL=$CLAUDE_MODEL
CLAUDE_PATH=$CLAUDE_PATH
ENVFILE

# 8. 編譯
log "編譯 TypeScript..."
npm run build

# 9. 設定 PM2
log "設定 PM2..."
pm2 delete wcbot-discord 2>/dev/null || true
pm2 start dist/discord-standalone.js --name wcbot-discord
pm2 save
pm2 startup 2>/dev/null || true

echo ""
echo -e "${GREEN}╔════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║         安裝完成！                     ║${NC}"
echo -e "${GREEN}╚════════════════════════════════════════╝${NC}"
echo ""
pm2 status wcbot-discord
echo ""
echo -e "常用指令:"
echo -e "  ${CYAN}pm2 logs wcbot-discord${NC}    - 查看日誌"
echo -e "  ${CYAN}pm2 restart wcbot-discord${NC} - 重啟 Bot"
echo -e "  ${CYAN}pm2 stop wcbot-discord${NC}    - 停止 Bot"
echo ""
echo -e "設定檔位置: ${CYAN}$INSTALL_DIR/.env${NC}"
echo ""
