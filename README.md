# Ocular Snap 文字辨識系統 - 操作手冊

> 一個基於 z.ai 雲端 API 的 OCR 文字辨識系統，支援繁體中文、簡體中文、英文、日文、韓文多語言辨識

## 目錄

- [系統簡介](#系統簡介)
- [系統需求](#系統需求)
- [安裝步驟](#安裝步驟)
  - [步驟 1：取得 z.ai API Key](#步驟-1取得-zai-api-key)
  - [步驟 2：設定後端服務](#步驟-2設定後端服務)
  - [步驟 3：安裝 Chrome 擴充功能](#步驟-3安裝-chrome-擴充功能)
- [使用方式](#使用方式)
- [常見問題](#常見問題)
- [進階設定](#進階設定)

---

## 系統簡介

Ocular Snap 文字辨識系統由兩個元件組成：

- **後端服務**：Flask REST API，透過 z.ai `layout_parsing` API 進行文字辨識
- **Chrome 擴充功能**：提供網頁框選截圖與辨識介面

**主要功能**：
- ✅ 網頁任意區域框選截圖
- ✅ 即時 OCR 文字辨識
- ✅ 支援快捷鍵操作（Cmd+Shift+O / Ctrl+Shift+O）
- ✅ 支援中英文混合辨識
- ✅ 上傳圖片辨識（支援拖拽、剪貼簿貼上）
- ✅ 智慧模式選擇（一般 / 表格 / 程式碼 / 公式）
- ✅ 多格式複製（Markdown、HTML、程式碼、LaTeX）
- ✅ 五語言介面（繁中、簡中、英、日、韓）

---

## 系統需求

### 軟體需求
- **作業系統**：macOS / Linux / Windows
- **Python**：3.8 或以上版本
- **瀏覽器**：Google Chrome 或 Microsoft Edge（基於 Chromium）
- **z.ai API Key**：必須取得有效的 API Key

---

## 安裝步驟

### 步驟 1：取得 z.ai API Key

1. 前往 [z.ai](https://z.ai) 註冊帳號
2. 在控制台中建立 API Key
3. 複製 API Key 備用

---

### 步驟 2：設定後端服務

#### 2.1 進入後端目錄
```bash
cd /path/to/glm/glm-ocr-backend
```

#### 2.2 建立 Python 虛擬環境（建議）
```bash
# 建立虛擬環境
python3 -m venv venv

# 啟動虛擬環境
# macOS/Linux:
source venv/bin/activate

# Windows:
venv\Scripts\activate
```

#### 2.3 安裝 Python 依賴套件
```bash
pip install -r requirements.txt
```

安裝的主要套件包括：
- `flask` - Web 框架
- `flask-cors` - 跨域請求處理
- `Pillow` - 圖片處理
- `requests` - HTTP 客戶端

#### 2.4 設定環境變數

```bash
# 複製環境變數範本
cp .env.example .env

# 編輯 .env 填入你的 z.ai API Key（必填）
# ZAI_API_KEY=your-api-key-here
```

或直接使用環境變數：
```bash
export ZAI_API_KEY=your-api-key-here
```

> **注意**：`ZAI_API_KEY` 為必填項目，未設定將無法進行辨識。

#### 2.5 啟動後端服務
```bash
# 啟動開發伺服器（預設端口 5050）
python app.py
```

成功啟動後會看到：
```
 * Running on http://127.0.0.1:5050
 * Debug mode: off
```

#### 2.6 測試後端服務
開啟新的終端視窗，執行：
```bash
# 健康檢查
curl http://127.0.0.1:5050/api/health

# 預期回應（API Key 已設定且 z.ai 可連線）
{"zai_available": true}
```

**注意**：後端服務需要保持運行狀態，建議在背景執行或使用獨立終端視窗。

---

### 步驟 3：安裝 Chrome 擴充功能

#### 3.1 開啟 Chrome 擴充功能管理頁面

1. 開啟 Google Chrome 瀏覽器
2. 在網址列輸入 `chrome://extensions/` 並按 Enter
3. 或從選單選擇：**更多工具 → 擴充功能**

#### 3.2 啟用開發人員模式

在擴充功能頁面右上角，開啟「**開發人員模式**」開關。

#### 3.3 載入擴充功能

1. 點擊左上角的「**載入未封裝項目**」按鈕
2. 瀏覽至專案的 `glm-ocr-extension` 目錄
3. 選擇該資料夾並確認

#### 3.4 確認安裝成功

安裝成功後，你應該能在擴充功能列表中看到「**Ocular Snap**」，圖示為一個藍色的方框。

#### 3.5 檢查權限

確保擴充功能已授予以下權限：
- ✅ 截取螢幕內容
- ✅ 讀取及變更所有網站資料
- ✅ 與 localhost 通訊

---

## 使用方式

### 方法 1：使用快捷鍵框選辨識（推薦）

1. **開啟任何網頁**
2. **按下快捷鍵**：
   - macOS：`Cmd + Shift + O`
   - Windows/Linux：`Ctrl + Shift + O`
3. **框選要辨識的區域**：
   - 滑鼠游標會變成十字準線
   - 按住左鍵並拖曳繪製選取框
   - 釋放滑鼠左鍵後進入下一步
4. **選擇辨識模式**：
   - 浮動工具列出現，可選擇：一般 / 表格 / 程式碼 / 公式
   - 點擊對應模式按鈕開始辨識
5. **查看辨識結果**：
   - 右側會滑出側邊欄顯示辨識結果
   - 依模式不同，提供對應的複製格式按鈕（Markdown、HTML、程式碼、LaTeX）

### 方法 2：使用擴充功能圖示

1. 點擊 Chrome 工具列的 **Ocular Snap** 圖示
2. 在彈出視窗選擇「**框選辨識**」模式
3. 點擊「**開始辨識**」按鈕
4. 按照方法 1 的步驟 3-5 操作

### 方法 3：上傳圖片辨識

1. 點擊 Chrome 工具列的 **Ocular Snap** 圖示
2. 在彈出視窗選擇「**上傳辨識**」模式
3. 透過以下任一方式提供圖片：
   - **拖拽上傳**：將圖片檔案拖入上傳區域
   - **點擊上傳**：點擊上傳區域選擇檔案
   - **剪貼簿貼上**：按 `Cmd+V`（macOS）或 `Ctrl+V`（Windows/Linux）貼上剪貼簿中的圖片
4. 預覽圖片後，點擊「**開始辨識**」
5. 辨識完成後結果會自動複製到剪貼簿，也可點擊「查看詳情」在側邊欄中查看

### 操作技巧

- **取消框選**：在框選過程中按 `Esc` 鍵
- **重新辨識**：再次按快捷鍵或點擊圖示
- **關閉側邊欄**：點擊側邊欄右上角的「✕」按鈕
- **模式選擇**：辨識表格時選「表格」模式會輸出 Markdown 表格；辨識數學公式選「公式」模式會輸出 LaTeX
- **多格式複製**：側邊欄結果區提供對應格式的複製按鈕，一鍵複製到剪貼簿
- **剪貼簿貼上**：在上傳模式中，直接按 `Cmd+V` / `Ctrl+V` 即可貼上截圖
- **切換介面語言**：在 Popup 設定中可切換繁中、簡中、英、日、韓五種語言

---

## 常見問題

### Q1：按快捷鍵沒有反應

**可能原因**：
- 擴充功能未正確安裝
- 快捷鍵衝突

**解決方法**：
1. 檢查 `chrome://extensions/` 確認擴充功能已啟用
2. 前往 `chrome://extensions/shortcuts` 檢查快捷鍵設定
3. 嘗試重新指定快捷鍵

### Q2：辨識時出現「z.ai API 連線失敗」

**可能原因**：
- 後端服務未啟動
- `ZAI_API_KEY` 未設定或無效
- 網路連線問題

**解決方法**：
```bash
# 檢查後端服務是否運行
curl http://127.0.0.1:5050/api/health

# 如果失敗，重新啟動後端
cd glm-ocr-backend
export ZAI_API_KEY=your-api-key-here
python app.py

# 確認 API Key 已設定
echo $ZAI_API_KEY
```

### Q3：辨識結果不準確

**可能原因**：
- 圖片解析度過低
- 文字過小或模糊
- 圖片包含複雜背景

**建議做法**：
- 盡量框選清晰、對比度高的文字區域
- 避免包含過多非文字內容
- 確保截圖區域足夠大

### Q4：Popup 顯示「z.ai API 未連線」

**解決方法**：
1. 確認 `.env` 檔中已填入有效的 `ZAI_API_KEY`
2. 確認後端服務已啟動（`python app.py`）
3. 確認網路可連線至 z.ai API

---

## 進階設定

### 修改 API 端口

如果 5050 端口已被佔用，可以修改為其他端口：

#### 1. 修改後端配置
編輯 `glm-ocr-backend/config.py`：
```python
FLASK_PORT = 8080  # 改為你想要的端口
```

或使用環境變數：
```bash
FLASK_PORT=8080 python app.py
```

#### 2. 修改前端配置
編輯 `glm-ocr-extension/utils/api.js`：
```javascript
const BASE_URL = "http://127.0.0.1:8080";  // 改為與後端一致的端口
```

### 自訂快捷鍵

編輯 `glm-ocr-extension/manifest.json`：
```json
{
  "commands": {
    "start-ocr": {
      "suggested_key": {
        "default": "Ctrl+Shift+O",
        "mac": "Command+Shift+O"
      }
    }
  }
}
```

修改後需要重新載入擴充功能：
1. 前往 `chrome://extensions/`
2. 找到 Ocular Snap
3. 點擊重新載入圖示 🔄

### 調整圖片壓縮參數

如果辨識大圖片時速度過慢，可調整壓縮參數。

編輯 `glm-ocr-backend/config.py`：
```python
MAX_IMAGE_SIZE = 2048  # 降低圖片最大尺寸（預設 4096）
```

### 啟用 Debug 模式

開發或除錯時可啟用詳細日誌：

```bash
FLASK_DEBUG=1 python app.py
```

**注意**：生產環境請勿啟用 Debug 模式。

---

## 系統架構說明

```
┌─────────────────┐
│  Chrome Browser │
│  ┌───────────┐  │
│  │ Web Page  │  │
│  └─────┬─────┘  │
│        │        │
│  ┌─────▼─────────────────┐
│  │ Content Script        │  框選、模式工具列、截圖、顯示結果
│  │ (content-script.js)   │
│  └──────┬────────────────┘
│         │
│  ┌──────▼────────────────┐
│  │ Background Service    │  快捷鍵、截圖、API 代理、上傳辨識
│  │ (background.js)       │
│  └──────┬────────────────┘
└─────────┼──────────────────┘
          │ HTTP Request
          │
┌─────────▼──────────────┐
│ Flask REST API         │  端口 5050
│ (app.py)               │
│  ┌──────────────────┐  │
│  │ OCR Engine       │  │
│  │ (ocr_engine.py)  │  │
│  └────┬─────────────┘  │
└───────┼────────────────┘
        │ HTTPS API
        │
┌───────▼────────────────┐
│ z.ai API               │
│ layout_parsing         │
│ (GLM-OCR 模型)        │
└────────────────────────┘

i18n: locales/*.json 提供五語言介面與各模式提示詞
上傳流程: Popup → 拖拽/點擊/貼上圖片 → Background 代理 API → 結果
```

---

## 授權與貢獻

本專案為個人學習與實驗用途。

**相關連結**：
- [z.ai](https://z.ai) - OCR API 服務
- [GLM-4 模型資訊](https://github.com/THUDM/GLM-4) - 底層使用的 GLM-OCR 模型

---

## 更新日誌

### v2.0.0 (2026-02)
- 🔄 全面切換至 z.ai 雲端 API，移除 Ollama 依賴
- ✨ 所有辨識模式統一使用 `layout_parsing` API
- 🗑️ 移除 Ollama 相關配置與程式碼
- 📝 `ZAI_API_KEY` 改為必填

### v1.2.0 (2026-02)
- ✨ 表格模式支援 z.ai `layout_parsing` API，結構化表格辨識更精確
- ✨ 健康檢查新增 z.ai 可用性狀態
- 🔧 API Key 不再硬編碼，改由環境變數設定
- 🔧 錯誤訊息依模式區分 Ollama / z.ai

### v1.1.0 (2025-02)
- ✨ 新增上傳辨識模式（支援拖拽、剪貼簿貼上）
- ✨ 新增智慧模式選擇（一般 / 表格 / 程式碼 / 公式）
- ✨ 新增多格式複製按鈕（Markdown、HTML、程式碼、LaTeX）
- ✨ 新增五語言介面支援（繁中、簡中、英、日、韓）
- ✅ 健康檢查狀態訊息完整 i18n 化

### v1.0.0 (2024-02)
- ✨ 初始版本發布
- ✅ 支援網頁框選截圖
- ✅ 整合 GLM-OCR 模型進行文字辨識
- ✅ Chrome Extension 介面

---

**最後更新**：2026-02-10
**維護者**：專案作者

如有問題或建議，歡迎提出 Issue！
