# wcbot

Discord Bot powered by Claude CLI - 讓你在 Discord 上與 Claude AI 對話。

## 一鍵安裝

```bash
curl -fsSL https://raw.githubusercontent.com/rextumail-dotcom/wcbot/main/scripts/install.sh | bash
```

或指定 Discord Bot Token：

```bash
curl -fsSL https://raw.githubusercontent.com/rextumail-dotcom/wcbot/main/scripts/install.sh | bash -s -- YOUR_DISCORD_BOT_TOKEN
```

## 環境變數

| 變數 | 說明 | 預設值 |
|------|------|--------|
| `DISCORD_BOT_TOKEN` | Discord Bot Token (必填) | - |
| `CLAUDE_MODEL` | Claude 模型 | `sonnet` |
| `CLAUDE_PATH` | Claude CLI 路徑 | `claude` |
| `CLAUDE_TIMEOUT_MS` | 超時時間 (ms) | `120000` |

## 前置需求

1. **Node.js 18+**
2. **Claude CLI** - 已登入的 Claude Code CLI
3. **Discord Bot Token**

### 取得 Discord Bot Token

1. 前往 [Discord Developer Portal](https://discord.com/developers/applications)
2. 點擊 "New Application" 建立應用程式
3. 進入 "Bot" 頁面，點擊 "Reset Token" 取得 Token
4. 啟用 "MESSAGE CONTENT INTENT"
5. 進入 "OAuth2" → "URL Generator"
   - Scopes: `bot`
   - Bot Permissions: `Send Messages`, `Read Message History`
6. 使用產生的 URL 邀請 Bot 到你的 Server

### 安裝 Claude CLI

```bash
npm install -g @anthropic-ai/claude-code
claude  # 首次執行會要求登入
```

## 手動安裝

```bash
# 下載
git clone https://github.com/rextumail-dotcom/wcbot.git
cd wcbot

# 安裝依賴
npm install

# 設定環境變數
cp .env.example .env
# 編輯 .env 填入 DISCORD_BOT_TOKEN

# 編譯
npm run build

# 啟動
npm start

# 或使用 PM2
pm2 start dist/discord-standalone.js --name wcbot
```

## 使用方式

在 Discord 中：

- `@YourBot 你的訊息` - 與 Claude 對話
- `@YourBot /help` - 顯示說明
- `@YourBot /model` - 顯示目前模型

也支援私訊 (DM) 對話。

## 更新

```bash
# 一鍵更新
curl -fsSL https://raw.githubusercontent.com/rextumail-dotcom/wcbot/main/scripts/update.sh | bash

# 或在 wcbot 目錄執行
./scripts/update.sh
```

更新會自動：
- 備份並還原你的 `.env` 設定
- 下載最新程式碼
- 重新編譯並重啟 Bot

## PM2 管理

```bash
pm2 status wcbot          # 查看狀態
pm2 logs wcbot            # 查看日誌
pm2 restart wcbot         # 重啟
pm2 stop wcbot            # 停止
pm2 delete wcbot          # 刪除
```

## 多主機部署

每台主機需要：
1. 獨立的 Discord Bot Token
2. 已安裝並登入的 Claude CLI

批次部署範例：

```bash
HOSTS=("user@host1" "user@host2" "user@host3")
TOKENS=("token1" "token2" "token3")

for i in ${!HOSTS[@]}; do
  ssh ${HOSTS[$i]} "curl -fsSL https://raw.githubusercontent.com/rextumail-dotcom/wcbot/main/scripts/install.sh | bash -s -- ${TOKENS[$i]}"
done
```

## License

MIT
