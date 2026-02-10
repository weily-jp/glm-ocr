// 後端 API 通訊工具（透過 background service worker 發送，避免頁面 CSP 阻擋）
const OCR_API = {
  BASE_URL: "http://127.0.0.1:5050",

  async health() {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage(
        { action: "api-health", url: `${this.BASE_URL}/api/health` },
        (resp) => {
          if (chrome.runtime.lastError || !resp || !resp.ok) {
            resolve(null);
          } else {
            resolve(resp.data);
          }
        }
      );
    });
  },

  async recognize(base64Image, prompt = null, mode = null) {
    const TIMEOUT = 30000; // 30 秒超時

    return new Promise((resolve, reject) => {
      let timeoutId = null;
      let hasResponded = false;

      // 設置超時計時器
      timeoutId = setTimeout(() => {
        if (!hasResponded) {
          hasResponded = true;
          reject(new Error("辨識超時（30秒），後端可能繁忙，請稍後重試"));
        }
      }, TIMEOUT);

      chrome.runtime.sendMessage(
        {
          action: "api-recognize",
          url: `${this.BASE_URL}/api/ocr`,
          image: base64Image,
          prompt: prompt,  // 傳遞 OCR 提示詞
          mode: mode       // 傳遞辨識模式
        },
        (resp) => {
          if (hasResponded) return; // 如果已超時，忽略後續響應
          hasResponded = true;
          clearTimeout(timeoutId);

          if (chrome.runtime.lastError) {
            reject(new Error("Extension 連線失敗"));
            return;
          }
          if (!resp || !resp.ok) {
            reject(new Error(resp?.error || "OCR 呼叫失敗"));
            return;
          }
          resolve(resp.data);
        }
      );
    });
  },
};
