/**
 * Ocular Snap 國際化工具類
 * 支持多語言 UI 和動態 OCR 提示詞
 */

class I18n {
  constructor() {
    this.locale = null;
    this.messages = {};
    this.fallbackLocale = 'zh-TW';
    this.supportedLocales = ['zh-TW', 'zh-CN', 'en', 'ja', 'ko'];
  }

  /**
   * 初始化 i18n，載入語言檔案
   */
  async init() {
    try {
      // 從 storage 讀取用戶設定的語言
      const result = await chrome.storage.sync.get(['locale']);
      this.locale = result.locale || this.detectLocale();

      // 如果設定的語言不支援，使用回退語言
      if (!this.supportedLocales.includes(this.locale)) {
        this.locale = this.fallbackLocale;
      }

      // 載入語言檔案
      await this.loadMessages(this.locale);

      console.log(`[i18n] Loaded locale: ${this.locale}`);
    } catch (error) {
      console.error('[i18n] Initialization failed:', error);
      // 初始化失敗時使用回退語言
      this.locale = this.fallbackLocale;
      await this.loadMessages(this.fallbackLocale);
    }
  }

  /**
   * 載入指定語言的訊息檔案
   */
  async loadMessages(locale) {
    try {
      const url = chrome.runtime.getURL(`locales/${locale}.json`);
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Failed to load locale file: ${locale}`);
      }
      this.messages = await response.json();
    } catch (error) {
      console.error(`[i18n] Failed to load messages for ${locale}:`, error);
      if (locale !== this.fallbackLocale) {
        // 如果不是回退語言，嘗試載入回退語言
        await this.loadMessages(this.fallbackLocale);
      } else {
        // 如果連回退語言都載入失敗，使用空物件
        this.messages = {};
      }
    }
  }

  /**
   * 檢測用戶的瀏覽器語言
   */
  detectLocale() {
    const browserLocale = navigator.language || navigator.userLanguage;

    // 直接匹配（完全相同，如 zh-TW === zh-TW）
    if (this.supportedLocales.includes(browserLocale)) {
      return browserLocale;
    }

    // 改進的語言代碼匹配（如 ko-KR -> ko, zh-HK -> zh-TW）
    const langCode = browserLocale.split('-')[0];

    // 先找語言代碼前綴完全匹配的（如 ko -> ko）
    const exactMatch = this.supportedLocales.find(locale =>
      locale.split('-')[0] === langCode
    );

    if (exactMatch) {
      // 特殊處理：中文需要區分簡繁體
      if (langCode === 'zh') {
        if (browserLocale.includes('CN') || browserLocale.includes('Hans') || browserLocale.includes('SG')) {
          return 'zh-CN'; // 簡體：中國大陸、新加坡
        }
        return 'zh-TW'; // 繁體：台灣、香港、澳門
      }
      return exactMatch;
    }

    // 如果沒有匹配，嘗試找語言代碼開頭相同的（回退機制）
    const prefixMatch = this.supportedLocales.find(locale =>
      locale.startsWith(langCode)
    );

    if (prefixMatch) {
      return prefixMatch;
    }

    // 預設返回英文
    return 'en';
  }

  /**
   * 切換語言
   */
  async setLocale(locale) {
    if (!this.supportedLocales.includes(locale)) {
      console.warn(`[i18n] Unsupported locale: ${locale}`);
      return false;
    }

    this.locale = locale;
    await this.loadMessages(locale);

    // 保存到 storage
    await chrome.storage.sync.set({ locale });

    console.log(`[i18n] Switched to locale: ${locale}`);
    return true;
  }

  /**
   * 獲取翻譯文字
   * @param {string} key - 支持 nested key，例如 "sidebar.title"
   * @param {object} params - 參數物件，用於字串替換
   */
  t(key, params = {}) {
    // 處理 nested key
    const keys = key.split('.');
    let value = this.messages;

    for (const k of keys) {
      if (value && typeof value === 'object' && k in value) {
        value = value[k];
      } else {
        // 找不到翻譯，返回 key 本身
        console.warn(`[i18n] Missing translation for key: ${key}`);
        return key;
      }
    }

    // 如果不是字串，返回 key
    if (typeof value !== 'string') {
      console.warn(`[i18n] Invalid translation value for key: ${key}`);
      return key;
    }

    // 參數替換：{name} -> params.name
    return value.replace(/\{(\w+)\}/g, (match, paramKey) => {
      return paramKey in params ? params[paramKey] : match;
    });
  }

  /**
   * 獲取 OCR 提示詞
   * @param {string} type - 提示詞類型（'ocr', 'table', 'code' 等）
   */
  getPrompt(type = 'ocr') {
    return this.t(`prompts.${type}`);
  }

  /**
   * 獲取當前語言代碼
   */
  getCurrentLocale() {
    return this.locale;
  }

  /**
   * 獲取所有支援的語言
   */
  getSupportedLocales() {
    return this.supportedLocales.map(locale => ({
      code: locale,
      name: this.t(`languages.${locale}`)
    }));
  }
}

// 創建全局單例
const i18n = new I18n();

// 導出給其他模組使用
if (typeof window !== 'undefined') {
  window.GLM_I18N = i18n;
}
