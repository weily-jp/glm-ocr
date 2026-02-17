// 監聽快捷鍵，通知 content script 啟動框選
chrome.commands.onCommand.addListener((command) => {
  if (command === "start-ocr") {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, { action: "start-selection" });
      }
    });
  }
});

// 接收訊息
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === "start-ocr-from-popup") {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, { action: "start-selection" });
        sendResponse({ ok: true });
      }
    });
    return true;
  }

  // content script 請求截取當前 tab 畫面
  if (msg.action === "capture-tab") {
    chrome.tabs.captureVisibleTab(null, { format: "png" }, (dataUrl) => {
      if (chrome.runtime.lastError) {
        sendResponse(null);
        return;
      }
      sendResponse(dataUrl);
    });
    return true;
  }

  // content script 請求呼叫 OCR API（避免頁面 CSP 阻擋）
  if (msg.action === "api-health") {
    fetch(msg.url)
      .then((res) => res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`)))
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  if (msg.action === "api-recognize") {
    const payload = { image: msg.image };
    // 如果提供了自定義提示詞，加入 payload
    if (msg.prompt) {
      payload.prompt = msg.prompt;
    }
    if (msg.mode) {
      payload.mode = msg.mode;
    }

    fetch(msg.url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
      .then((res) => {
        if (res.ok) return res.json();
        return res.text().then((text) => {
          try {
            const d = JSON.parse(text);
            return Promise.reject(new Error(d.error || `HTTP ${res.status}`));
          } catch {
            return Promise.reject(new Error(`HTTP ${res.status}: ${text.substring(0, 100)}`));
          }
        });
      })
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }
});
