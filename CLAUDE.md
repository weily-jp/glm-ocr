# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 專案概述

這是一個 OCR 文字辨識系統（**Ocular Snap**），由兩個獨立子專案組成：

1. **glm-ocr-backend**: Flask REST API 後端，透過 z.ai `layout_parsing` API（使用 GLM-OCR 模型）進行文字、表格、公式、手寫辨識
2. **glm-ocr-extension**: Chrome Extension 前端（Ocular Snap），提供網頁框選截圖與辨識介面

## 核心架構

### 後端（glm-ocr-backend）

- **app.py**: Flask 應用主入口，定義 `/api/health` 和 `/api/ocr` 兩個端點
- **models/ocr_engine.py**: 透過 z.ai `layout_parsing` API 執行 OCR 辨識（所有模式共用）
- **utils/image_processor.py**: 處理 base64 圖片解碼、壓縮、格式轉換
- **config.py**: 環境變數配置，包含 z.ai API 設定、圖片大小限制

**依賴外部服務**:
- z.ai API Key（必填）— 透過 `layout_parsing` endpoint 進行所有 OCR 辨識

### 前端（glm-ocr-extension）

- **background.js**: Service Worker，處理快捷鍵、截圖、API 請求代理
- **content-script.js**: 注入網頁的腳本，實現框選介面、截圖裁切、側邊欄顯示
- **utils/api.js**: API 客戶端，透過 background 發送請求避免 CSP 阻擋
- **popup/**: 擴充功能彈出視窗，可手動觸發辨識

**通訊流程**:
1. 使用者按下快捷鍵（Cmd+Shift+O）或點擊 popup 按鈕
2. background.js 通知 content-script.js 啟動框選模式
3. content-script.js 捕獲滑鼠事件繪製選區
4. 請求 background.js 截取當前 tab 畫面
5. 在 canvas 中裁切指定區域
6. 透過 background.js 代理呼叫後端 API
7. 將辨識結果顯示在側邊欄

## 開發指令

### 後端開發

```bash
# 安裝依賴
cd glm-ocr-backend
pip install -r requirements.txt

# 設定 z.ai API Key（必填）
export ZAI_API_KEY=your-api-key-here

# 啟動開發伺服器（預設端口 5050）
python app.py

# 使用環境變數覆蓋配置
FLASK_PORT=8080 python app.py

# 健康檢查
curl http://127.0.0.1:5050/api/health
```

### 前端開發

```bash
# 載入 Chrome Extension
# 1. 開啟 chrome://extensions/
# 2. 啟用「開發人員模式」
# 3. 點擊「載入未封裝項目」
# 4. 選擇 glm-ocr-extension 目錄
```

**測試快捷鍵**: Cmd+Shift+O (macOS) 或 Ctrl+Shift+O (Windows/Linux)

## 環境配置

### 後端環境變數

- `ZAI_API_KEY`: z.ai API 金鑰（**必填**，用於所有 OCR 辨識）
- `ZAI_BASE_URL`: z.ai API 位址（預設 `https://api.z.ai`）
- `MAX_IMAGE_SIZE`: 圖片最大尺寸（預設 4096px）
- `FLASK_PORT`: API 伺服器端口（預設 5050）
- `FLASK_DEBUG`: 是否啟用 debug 模式（預設 false）

### 前端硬編碼配置

- API 端點寫死在 `utils/api.js` 的 `BASE_URL: "http://127.0.0.1:5050"`
- 若修改後端端口，需同步更新此處

## 錯誤處理設計

- 後端在 `/api/ocr` 捕獲所有 Exception，回傳 500 錯誤與通用錯誤訊息
- 前端在 content-script.js 的 `onMouseUp` 捕獲錯誤，顯示於側邊欄
- background.js 的 API 代理使用 `chrome.runtime.lastError` 檢查錯誤
- 圖片處理在 `image_processor.py` 拋出 `ValueError` 並由上層捕獲

## 安全限制

- Flask 設定 16MB 請求大小限制（`MAX_CONTENT_LENGTH`）
- CORS 允許 localhost 與 chrome-extension:// 來源
- 圖片在後端自動縮放至 4096px 以內
- Extension 透過 background Service Worker 代理 API 請求，避免頁面 CSP 阻擋

## 常見修改場景

### 調整 API 端口
1. 修改 `glm-ocr-backend/config.py` 的 `FLASK_PORT`
2. 同步修改 `glm-ocr-extension/utils/api.js` 的 `BASE_URL`

### 修改快捷鍵
編輯 `glm-ocr-extension/manifest.json` 的 `commands.start-ocr.suggested_key`。

## 部署注意事項

- 後端依賴 z.ai API，需確保 `ZAI_API_KEY` 已正確設定
- Extension 目前為開發版本，需手動載入，若要發布需打包為 .crx 或上架 Chrome Web Store
- API 僅監聽 `127.0.0.1`，不對外網暴露，適合本地使用
