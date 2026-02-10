// 引用全局 i18n 實例
let i18n = null;

// DOM 元素
const statusEl = document.getElementById("status");
const startBtn = document.getElementById("startBtn");
const languageSelect = document.getElementById("languageSelect");
const subtitleEl = document.getElementById("subtitle");
const shortcutHintEl = document.getElementById("shortcutHint");

// 初始化 i18n
async function initI18n() {
  // 載入 i18n 工具類
  const script = document.createElement('script');
  script.src = chrome.runtime.getURL('utils/i18n.js');
  await new Promise((resolve) => {
    script.onload = resolve;
    document.head.appendChild(script);
  });

  // 等待 i18n 實例可用
  if (window.GLM_I18N) {
    i18n = window.GLM_I18N;
    await i18n.init();

    // 設置語言選擇器當前值
    languageSelect.value = i18n.getCurrentLocale();

    // 更新 UI 文字
    updateUITexts();
  }
}

// 更新 UI 文字
function updateUITexts() {
  if (!i18n) return;

  // 更新副標題（從語言檔案讀取）
  subtitleEl.textContent = i18n.t('popup.subtitle');

  // 更新按鈕文字
  if (startBtn.disabled) {
    startBtn.textContent = i18n.t('popup.startButton') || '開始框選辨識';
  } else {
    startBtn.textContent = i18n.t('popup.startButton') || '開始框選辨識';
  }

  // 更新快捷鍵提示
  const isMac = navigator.platform.toUpperCase().indexOf("MAC") >= 0;
  const shortcutText = i18n.t('popup.shortcuts.start') || '開始辨識';
  shortcutHintEl.innerHTML = isMac
    ? `${shortcutText}：<kbd>⌘</kbd>+<kbd>⇧</kbd>+<kbd>O</kbd>`
    : `${shortcutText}：<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>O</kbd>`;

  // 更新模式切換標籤
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    const text = i18n.t(key);
    if (text) el.textContent = text;
  });

  // 更新上傳提示文字
  const uploadHintEl = uploadArea.querySelector('.upload-hint');
  if (uploadHintEl) {
    const isMac = navigator.platform.toUpperCase().indexOf("MAC") >= 0;
    const hintText = i18n.t('upload.dropzone.hint') || '支援貼上剪貼簿圖片';
    uploadHintEl.textContent = hintText;
  }

  // 重新檢查健康狀態以更新狀態文字
  checkHealth();
}

// 檢查後端健康狀態
async function checkHealth() {
  // 顯示檢查狀態
  const t = (key, fallback) => (i18n ? i18n.t(key) : fallback) || fallback;

  statusEl.textContent = t('popup.status.checking', '檢查後端連線中…');
  statusEl.className = "status checking";

  try {
    const baseUrl = (typeof OCR_API !== 'undefined' && OCR_API && OCR_API.BASE_URL)
      ? OCR_API.BASE_URL
      : "http://127.0.0.1:5050";

    const resp = await new Promise((resolve) => {
      chrome.runtime.sendMessage(
        { action: "api-health", url: `${baseUrl}/api/health` },
        (r) => resolve(r)
      );
    });

    if (resp && resp.ok && resp.data) {
      const data = resp.data;

      if (data.zai_available) {
        statusEl.textContent = t('popup.status.online', '✓ z.ai API 已連線，服務就緒');
        statusEl.className = "status online";
        startBtn.disabled = false;
        startBtn.textContent = t('popup.startButton', '開始框選辨識');
      } else {
        statusEl.textContent = t('popup.status.zaiUnavailable', 'z.ai API 未連線（請檢查 API Key）');
        statusEl.className = "status offline";
        startBtn.disabled = true;
      }
    } else {
      statusEl.textContent = t('popup.status.offline', '無法連線後端（請確認 Flask 已啟動）');
      statusEl.className = "status offline";
      startBtn.disabled = true;
    }
  } catch (err) {
    console.error('Health check failed:', err);
    statusEl.textContent = t('popup.status.offline', '無法連線後端（請確認 Flask 已啟動）');
    statusEl.className = "status offline";
    startBtn.disabled = true;
  }
}

// 語言切換事件
languageSelect.addEventListener("change", async (e) => {
  const newLocale = e.target.value;

  if (i18n) {
    // 切換語言
    const success = await i18n.setLocale(newLocale);

    if (success) {
      // 更新 popup UI
      updateUITexts();

      // 通知所有 content-script 重新載入語言
      chrome.tabs.query({}, (tabs) => {
        tabs.forEach((tab) => {
          chrome.tabs.sendMessage(tab.id, { action: "reload-i18n" }, () => {
            // 忽略錯誤（某些 tab 可能沒有 content-script）
            if (chrome.runtime.lastError) {
              // 靜默忽略
            }
          });
        });
      });

      console.log(`[popup] Language switched to: ${newLocale}`);
    }
  }
});

// 開始辨識按鈕事件
startBtn.addEventListener("click", () => {
  chrome.runtime.sendMessage({ action: "start-ocr-from-popup" });
  window.close();
});

// ========== 上傳辨識功能 ==========

// 上傳模式 DOM 元素
const modeTabs = document.querySelectorAll('.mode-tabs .tab');
const selectionMode = document.getElementById('selectionMode');
const uploadMode = document.getElementById('uploadMode');
const uploadArea = document.getElementById('uploadArea');
const fileInput = document.getElementById('fileInput');
const previewArea = document.getElementById('previewArea');
const previewImage = document.getElementById('previewImage');
const resetBtn = document.getElementById('resetBtn');
const recognizeBtn = document.getElementById('recognizeBtn');
const recognizingState = document.getElementById('recognizingState');
const resultState = document.getElementById('resultState');
const viewDetailsBtn = document.getElementById('viewDetailsBtn');

// 全域變數
let currentImageBase64 = null;

// 初始化模式切換
function initModeTabs() {
  modeTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const mode = tab.dataset.mode;

      // 更新標籤狀態
      modeTabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');

      // 切換模式內容
      if (mode === 'selection') {
        selectionMode.classList.add('active');
        selectionMode.classList.remove('hidden');
        uploadMode.classList.remove('active');
        uploadMode.classList.add('hidden');
      } else if (mode === 'upload') {
        uploadMode.classList.add('active');
        uploadMode.classList.remove('hidden');
        selectionMode.classList.remove('active');
        selectionMode.classList.add('hidden');

        // 切換到上傳模式時重置狀態
        resetUploadState();
      }
    });
  });
}

// 重置上傳狀態
function resetUploadState() {
  currentImageBase64 = null;

  // 顯示上傳區域，隱藏其他狀態
  uploadArea.classList.remove('hidden');
  previewArea.classList.add('hidden');
  recognizingState.classList.add('hidden');
  resultState.classList.add('hidden');

  // 清空錯誤提示
  const existingError = uploadArea.querySelector('.upload-error');
  if (existingError) {
    existingError.remove();
  }

  // 重置檔案輸入
  fileInput.value = '';

  // 重置模式選擇器為「一般」
  document.querySelectorAll('.mode-option').forEach(b => b.classList.remove('active'));
  const defaultMode = document.querySelector('.mode-option[data-mode="ocr"]');
  if (defaultMode) defaultMode.classList.add('active');
}

// 顯示上傳錯誤
function showUploadError(message, { target } = {}) {
  const container = target || uploadArea;
  if (!container) return;

  // 移除現有錯誤提示
  const existingError = container.querySelector('.upload-error');
  if (existingError) {
    existingError.remove();
  }

  // 添加新錯誤提示
  const errorDiv = document.createElement('div');
  errorDiv.className = 'upload-error';
  errorDiv.textContent = message;
  container.appendChild(errorDiv);

  // 3秒後自動移除
  setTimeout(() => {
    if (errorDiv.parentNode) {
      errorDiv.remove();
    }
  }, 3000);
}

// 讀取檔案為 Data URL
function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.onerror = () => reject(new Error('讀取檔案失敗'));
    reader.readAsDataURL(file);
  });
}

// 處理檔案上傳
async function handleFileUpload(file) {
  // 允許的圖片類型白名單
  const ALLOWED_IMAGE_TYPES = [
    'image/png',
    'image/jpeg',
    'image/jpg',
    'image/webp',
    'image/gif',
    'image/bmp'
  ];

  // 驗證檔案類型（使用白名單）
  if (!ALLOWED_IMAGE_TYPES.includes(file.type.toLowerCase())) {
    const errorMsg = i18n ? i18n.t('upload.error.invalidType') : '請上傳圖片檔案（支援 PNG、JPG、WEBP、GIF）';
    showUploadError(errorMsg);
    return;
  }

  // 驗證檔案大小（10MB）
  const maxSize = 10 * 1024 * 1024;
  if (file.size > maxSize) {
    const errorMsg = i18n ? i18n.t('upload.error.fileTooLarge') : '檔案大小超過 10MB';
    showUploadError(errorMsg);
    return;
  }

  try {
    // 讀取檔案
    const dataUrl = await readFileAsDataURL(file);

    // 檢查圖片尺寸（避免過大圖片導致記憶體問題）
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error('無法載入圖片'));
      img.src = dataUrl;
    });

    // 如果圖片過大，發出警告（但仍允許上傳，因為後端會自動縮放）
    if (img.width > 4096 || img.height > 4096) {
      console.warn(`Large image detected: ${img.width}x${img.height}px. Backend will resize it.`);
    }

    currentImageBase64 = dataUrl;

    // 顯示預覽
    showPreview(dataUrl);
  } catch (error) {
    console.error('Failed to read file:', error);
    const errorMsg = i18n ? i18n.t('upload.error.readFailed') : '讀取檔案失敗';
    showUploadError(errorMsg);
  }
}

// 顯示預覽
function showPreview(base64) {
  previewImage.src = base64;
  uploadArea.classList.add('hidden');
  previewArea.classList.remove('hidden');
}

// 初始化上傳區域事件
function initUploadArea() {
  // 點擊上傳
  uploadArea.addEventListener('click', () => {
    fileInput.click();
  });

  // 檔案選擇
  fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
      handleFileUpload(file);
    }
  });

  // 拖拽上傳
  uploadArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadArea.classList.add('drag-over');
  });

  uploadArea.addEventListener('dragleave', () => {
    uploadArea.classList.remove('drag-over');
  });

  uploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadArea.classList.remove('drag-over');

    const file = e.dataTransfer.files[0];
    if (file) {
      handleFileUpload(file);
    }
  });
}

// 初始化剪貼簿貼上
function initClipboardPaste() {
  document.addEventListener('paste', async (e) => {
    // 只在上傳模式且上傳區可見時處理
    if (!uploadMode.classList.contains('active')) return;
    if (uploadArea.classList.contains('hidden')) return;

    const items = e.clipboardData.items;
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          handleFileUpload(file);
          break;
        }
      }
    }
  });
}

// 複製到剪貼簿（含降級方案）
async function copyToClipboard(text) {
  try {
    // 嘗試使用 Clipboard API
    await navigator.clipboard.writeText(text);
    console.log('Text copied to clipboard successfully');
    return true;
  } catch (err) {
    console.warn('Clipboard API failed, trying fallback:', err);

    // 降級方案：使用 textarea
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);

    try {
      textarea.select();
      textarea.setSelectionRange(0, text.length); // 確保選取全部內容

      const success = document.execCommand('copy');
      document.body.removeChild(textarea);

      if (success) {
        console.log('Text copied using fallback method');
        return true;
      } else {
        console.error('Fallback copy method failed');
        // 即使複製失敗，文字仍然儲存在 storage 中供側邊欄查看
        return false;
      }
    } catch (err2) {
      console.error('Fallback copy exception:', err2);
      if (textarea.parentNode) {
        document.body.removeChild(textarea);
      }
      return false;
    }
  }
}

// 開始辨識
async function startUploadRecognition() {
  if (!currentImageBase64) return;

  // 切換到辨識中狀態
  previewArea.classList.add('hidden');
  recognizingState.classList.remove('hidden');

  try {
    recognizeBtn.disabled = true;
    resetBtn.disabled = true;

    // 獲取選中的辨識模式
    const activeMode = document.querySelector('.mode-option.active');
    const selectedMode = activeMode ? activeMode.dataset.mode : 'ocr';

    // 獲取當前語言的提示詞（根據選中模式）
    const prompt = (i18n && typeof i18n.getPrompt === 'function')
      ? i18n.getPrompt(selectedMode)
      : undefined;

    // 調用 API（如果成功會返回包含 text 的對象，如果失敗會拋出錯誤）
    const result = await OCR_API.recognize(currentImageBase64, prompt, selectedMode);

    // API 成功時直接返回 { text, model, done }
    // 失敗時會 reject Promise，直接進入 catch 塊
    // 複製到剪貼簿
    const copied = await copyToClipboard(result.text);

    // 儲存結果到 storage
    await chrome.storage.local.set({
      lastUploadRecognitionResult: {
        text: result.text,
        mode: selectedMode,
        timestamp: Date.now(),
        copied: copied
      }
    });

    // 切換到完成狀態
    recognizingState.classList.add('hidden');
    resultState.classList.remove('hidden');
  } catch (error) {
    console.error('Recognition failed:', error);

    // 顯示錯誤並返回預覽
    recognizingState.classList.add('hidden');
    previewArea.classList.remove('hidden');

    const fallbackMsg = i18n ? i18n.t('upload.error.recognitionFailed') : '辨識失敗';
    const message = error && typeof error.message === 'string' && error.message.trim()
      ? error.message
      : fallbackMsg;
    showUploadError(message, { target: previewArea });
  } finally {
    recognizeBtn.disabled = false;
    resetBtn.disabled = false;
  }
}

// 查看詳情（打開側邊欄）
async function viewDetails() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab) {
      showUploadError(i18n ? i18n.t('errors.captureFailed') : '無法取得當前分頁');
      return;
    }

    // 檢查是否為不可注入的頁面（chrome://, edge://, about: 等）
    if (tab.url && /^(chrome|edge|about|chrome-extension):/.test(tab.url)) {
      showUploadError('請切換到一般網頁後再查看詳情', { target: resultState });
      return;
    }

    try {
      await chrome.tabs.sendMessage(tab.id, { action: 'show-upload-result' });
      window.close();
    } catch (sendError) {
      // content script 未載入，嘗試注入後重試
      console.warn('Content script not ready, injecting...', sendError);
      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ['utils/i18n.js', 'utils/api.js', 'content-script.js']
        });
        await chrome.scripting.insertCSS({
          target: { tabId: tab.id },
          files: ['styles/variables.css', 'content-styles.css']
        });
        // 等待 content script 初始化
        await new Promise(resolve => setTimeout(resolve, 300));
        await chrome.tabs.sendMessage(tab.id, { action: 'show-upload-result' });
        window.close();
      } catch (injectError) {
        console.error('Failed to inject content script:', injectError);
        showUploadError('無法在此頁面顯示側邊欄，請切換到一般網頁後重試', { target: resultState });
      }
    }
  } catch (error) {
    console.error('Failed to show details:', error);
    showUploadError('開啟側邊欄失敗，請重試', { target: resultState });
  }
}

// 初始化上傳功能
function initUploadMode() {
  initUploadArea();
  initClipboardPaste();

  // 模式選擇按鈕
  document.querySelectorAll('.mode-option').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.mode-option').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  // 重選按鈕
  resetBtn.addEventListener('click', resetUploadState);

  // 開始辨識按鈕
  recognizeBtn.addEventListener('click', startUploadRecognition);

  // 查看詳情按鈕
  viewDetailsBtn.addEventListener('click', viewDetails);
}

// 初始化
(async () => {
  await initI18n();
  await checkHealth();
  initModeTabs();
  initUploadMode();
})();
