# Nest-Push TypeScript

本目錄提供使用 TypeScript + Nest.js 重寫的 Nest-Push Server 與 CLI。

## Server

位置：`nest-pusher/server`

### 安裝與啟動

```bash
cd nest-pusher/server
npm install
npm run start:dev
```

### 設定檔

使用 `appsettings.json`，欄位與原 .NET 版本相同。

## CLI

位置：`nest-pusher/cli`

### 安裝與使用

```bash
cd nest-pusher/cli
npm install
npm run build
node dist/index.js --help
```

### 常用指令

```bash
node dist/index.js config --url http://localhost:8088
node dist/index.js stat --type runtime --url http://localhost:8088
node dist/index.js push --platform ios --token "device_token" --message "Hello" --title "通知"
```
