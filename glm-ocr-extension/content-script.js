(() => {
  let overlay = null;
  let selectionBox = null;
  let sidebar = null;
  let startX = 0, startY = 0, isSelecting = false;
  let i18n = null;

  // 初始化 i18n（帶重試機制）
  async function initI18n(maxRetries = 5, delay = 100) {
    for (let i = 0; i < maxRetries; i++) {
      if (window.GLM_I18N) {
        i18n = window.GLM_I18N;
        await i18n.init();
        console.log('[content-script] i18n initialized successfully');
        return true;
      }

      // 如果還有重試次數，等待後重試
      if (i < maxRetries - 1) {
        console.log(`[content-script] i18n not ready, retrying (${i + 1}/${maxRetries})...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }

    // 所有重試都失敗
    console.error('[content-script] i18n not available after retries');
    return false;
  }

  // 監聽來自 background 的指令
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.action === "start-selection") {
      startSelection();
      sendResponse({ ok: true });
    }
    if (msg.action === "reload-i18n") {
      reloadUI();
      sendResponse({ ok: true });
    }
    if (msg.action === "show-upload-result") {
      showUploadResult().then(() => sendResponse({ ok: true }))
        .catch((err) => sendResponse({ ok: false, error: err.message }));
      return true; // 保持訊息通道開啟，等待 async 完成
    }
  });

  // 顯示上傳辨識結果
  async function showUploadResult() {
    try {
      const result = await chrome.storage.local.get(['lastUploadRecognitionResult']);
      if (result.lastUploadRecognitionResult) {
        ensureSidebar();
        const { text, mode, tables } = result.lastUploadRecognitionResult;
        addResult(text, false, mode || 'ocr', tables);
      }
    } catch (error) {
      console.error('Failed to show upload result:', error);
    }
  }

  // 重新載入 UI（語言切換後）
  async function reloadUI() {
    if (i18n) {
      await i18n.init();
      // 如果側邊欄已開啟，更新其內容
      if (sidebar && sidebar.classList.contains('open')) {
        updateSidebarTexts();
      }
    }
  }

  // 更新側邊欄文字（語言切換時）
  function updateSidebarTexts() {
    if (!sidebar || !i18n) return;

    const header = sidebar.querySelector('.glm-sidebar-header h2');
    if (header) header.textContent = i18n.t('sidebar.title');

    const emptyText = sidebar.querySelector('.glm-empty > div:last-child');
    if (emptyText) emptyText.textContent = i18n.t('sidebar.empty.text');
  }

  function startSelection() {
    removeOverlay();
    overlay = document.createElement("div");
    overlay.id = "glm-ocr-overlay";
    document.body.appendChild(overlay);

    overlay.addEventListener("mousedown", onMouseDown);
    overlay.addEventListener("mousemove", onMouseMove);
    overlay.addEventListener("mouseup", onMouseUp);
    document.addEventListener("keydown", onEscape);
  }

  function onEscape(e) {
    if (e.key === "Escape") {
      removeModeToolbar();
      removeOverlay();
    }
  }

  function onMouseDown(e) {
    isSelecting = true;
    startX = e.clientX;
    startY = e.clientY;
    selectionBox = document.createElement("div");
    selectionBox.id = "glm-ocr-selection";
    document.body.appendChild(selectionBox);
  }

  function onMouseMove(e) {
    if (!isSelecting || !selectionBox) return;
    const x = Math.min(e.clientX, startX);
    const y = Math.min(e.clientY, startY);
    const w = Math.abs(e.clientX - startX);
    const h = Math.abs(e.clientY - startY);
    Object.assign(selectionBox.style, {
      left: x + "px", top: y + "px", width: w + "px", height: h + "px",
    });
  }

  async function onMouseUp(e) {
    if (!isSelecting) return;
    isSelecting = false;

    const rect = {
      x: Math.min(e.clientX, startX),
      y: Math.min(e.clientY, startY),
      width: Math.abs(e.clientX - startX),
      height: Math.abs(e.clientY - startY),
    };

    removeOverlay();

    if (rect.width < 10 || rect.height < 10) return;

    try {
      const dataUrl = await requestTabCapture(rect);
      if (!dataUrl) {
        throw new Error(i18n ? i18n.t('errors.captureFailed') : '截圖失敗');
      }
      showModeToolbar(rect, dataUrl);
    } catch (err) {
      ensureSidebar();
      addResult(err.message, true);
    }
  }

  // 顯示浮動模式工具列
  function showModeToolbar(rect, dataUrl) {
    removeModeToolbar();

    const toolbar = document.createElement('div');
    toolbar.className = 'glm-mode-toolbar';
    toolbar.id = 'glm-mode-toolbar';

    const modes = [
      { key: 'ocr', label: i18n ? i18n.t('modeToolbar.general') : '一般' },
      { key: 'table', label: i18n ? i18n.t('modeToolbar.table') : '表格' },
      { key: 'code', label: i18n ? i18n.t('modeToolbar.code') : '程式碼' },
      { key: 'math', label: i18n ? i18n.t('modeToolbar.math') : '公式' },
    ];

    modes.forEach((mode, idx) => {
      const btn = document.createElement('button');
      btn.className = 'glm-mode-btn' + (idx === 0 ? ' active' : '');
      btn.textContent = mode.label;
      btn.dataset.mode = mode.key;
      btn.addEventListener('click', () => {
        executeOCRWithMode(mode.key, dataUrl);
      });
      toolbar.appendChild(btn);
    });

    document.body.appendChild(toolbar);

    // 定位：框選區域下方 8px，右對齊
    const toolbarRect = toolbar.getBoundingClientRect();
    let top = rect.y + rect.height + 8;
    let left = rect.x + rect.width - toolbarRect.width;

    // 超出視窗底部時移到框選區域上方
    if (top + toolbarRect.height > window.innerHeight) {
      top = rect.y - toolbarRect.height - 8;
    }
    // 超出左邊界
    if (left < 8) left = 8;
    // 超出右邊界
    if (left + toolbarRect.width > window.innerWidth - 8) {
      left = window.innerWidth - toolbarRect.width - 8;
    }

    toolbar.style.top = top + 'px';
    toolbar.style.left = left + 'px';

    // 點擊外部關閉
    setTimeout(() => {
      document.addEventListener('mousedown', onToolbarOutsideClick);
      document.addEventListener('keydown', onToolbarEscape);
    }, 0);
  }

  function onToolbarOutsideClick(e) {
    const toolbar = document.getElementById('glm-mode-toolbar');
    if (toolbar && !toolbar.contains(e.target)) {
      removeModeToolbar();
    }
  }

  function onToolbarEscape(e) {
    if (e.key === 'Escape') {
      removeModeToolbar();
    }
  }

  function removeModeToolbar() {
    const toolbar = document.getElementById('glm-mode-toolbar');
    if (toolbar) toolbar.remove();
    document.removeEventListener('mousedown', onToolbarOutsideClick);
    document.removeEventListener('keydown', onToolbarEscape);
  }

  // 使用指定模式執行 OCR
  async function executeOCRWithMode(mode, dataUrl) {
    removeModeToolbar();
    ensureSidebar();
    showLoading();
    try {
      const prompt = i18n ? i18n.getPrompt(mode) : undefined;
      const result = await OCR_API.recognize(dataUrl, prompt, mode);
      if (result.error) throw new Error(result.error);
      addResult(result.text, false, mode, result.tables);
    } catch (err) {
      addResult(err.message, true);
    }
  }

  function requestTabCapture(rect) {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage({ action: "capture-tab" }, (dataUrl) => {
        if (chrome.runtime.lastError) {
          resolve(null);
          return;
        }
        if (!dataUrl) { resolve(null); return; }
        // 裁切指定區域
        const img = new Image();
        img.onload = () => {
          const dpr = window.devicePixelRatio || 1;
          const canvas = document.createElement("canvas");
          canvas.width = rect.width * dpr;
          canvas.height = rect.height * dpr;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(
            img,
            rect.x * dpr, rect.y * dpr, rect.width * dpr, rect.height * dpr,
            0, 0, canvas.width, canvas.height
          );
          resolve(canvas.toDataURL("image/png"));
        };
        img.onerror = () => {
          resolve(null);
        };
        img.src = dataUrl;
      });
    });
  }

  function removeOverlay() {
    isSelecting = false;
    if (overlay) { overlay.remove(); overlay = null; }
    if (selectionBox) { selectionBox.remove(); selectionBox = null; }
    document.removeEventListener("keydown", onEscape);
  }

  // ── 側邊欄 ──

  function ensureSidebar() {
    if (sidebar) { sidebar.classList.add("open"); return; }
    sidebar = document.createElement("div");
    sidebar.id = "glm-ocr-sidebar";
    sidebar.innerHTML = `
      <div class="glm-sidebar-header">
        <h2></h2>
        <button class="glm-sidebar-close">&times;</button>
      </div>
      <div class="glm-sidebar-body">
        <div class="glm-empty">
          <div class="glm-empty-icon"></div>
          <div></div>
        </div>
      </div>
    `;
    // 用 textContent 設定 i18n 文字，避免 XSS
    sidebar.querySelector('.glm-sidebar-header h2').textContent = i18n ? i18n.t('sidebar.title') : 'Ocular Snap 辨識結果';
    sidebar.querySelector('.glm-empty-icon').textContent = i18n ? i18n.t('sidebar.empty.icon') : '🔍';
    sidebar.querySelector('.glm-empty > div:last-child').textContent = i18n ? i18n.t('sidebar.empty.text') : '框選區域後即可開始辨識';
    document.body.appendChild(sidebar);
    sidebar.querySelector(".glm-sidebar-close").addEventListener("click", () => {
      sidebar.classList.remove("open");
    });
    requestAnimationFrame(() => sidebar.classList.add("open"));
  }

  function showLoading() {
    const body = sidebar.querySelector(".glm-sidebar-body");
    const empty = body.querySelector(".glm-empty");
    if (empty) empty.remove();
    const el = document.createElement("div");
    el.className = "glm-loading";
    el.id = "glm-ocr-loading";
    el.innerHTML = `
      <div class="glm-loading-spinner"></div>
      <div class="glm-loading-content">
        <div class="glm-loading-text">${i18n ? i18n.t('loading.text') : '辨識中…'}</div>
        <div class="glm-loading-timeout">${i18n ? i18n.t('loading.timeout') : '若超過 30 秒將自動取消'}</div>
      </div>
    `;
    body.prepend(el);
  }

  // 清理表格 HTML，只保留表格相關標籤，防止 XSS
  function sanitizeTableHtml(html) {
    const ALLOWED_TAGS = new Set([
      'TABLE', 'THEAD', 'TBODY', 'TFOOT', 'TR', 'TH', 'TD',
      'CAPTION', 'COLGROUP', 'COL'
    ]);
    const ALLOWED_ATTRS = new Set(['colspan', 'rowspan']);
    const doc = new DOMParser().parseFromString(html, 'text/html');
    function clean(node) {
      for (const child of [...node.childNodes]) {
        if (child.nodeType === 1) {
          if (!ALLOWED_TAGS.has(child.tagName)) {
            child.remove();
          } else {
            for (const attr of [...child.attributes]) {
              if (!ALLOWED_ATTRS.has(attr.name)) {
                child.removeAttribute(attr.name);
              }
            }
            clean(child);
          }
        }
      }
    }
    clean(doc.body);
    return doc.body.innerHTML;
  }

  // 去除程式碼圍欄
  function stripCodeFences(text) {
    return text.replace(/^```\w*\n?/, '').replace(/\n?```\s*$/, '');
  }

  // 純文字轉 HTML 表格（fallback：模型未輸出 Markdown 表格語法時使用）
  // 以空行分段，每段第一行作為表頭，其餘行作為資料行，每行一個 cell
  function plainTextToHtml(text) {
    const sections = text.trim().split(/\n\s*\n/);
    let html = '';
    for (const section of sections) {
      const lines = section.trim().split('\n').map(l => l.trim()).filter(l => l);
      if (lines.length === 0) continue;
      if (lines.length === 1) {
        // 單行段落作為標題
        html += `<table><thead><tr><th>${escapeHtml(lines[0])}</th></tr></thead></table>`;
      } else {
        // 多行：第一行表頭，其餘為資料行
        html += '<table><thead><tr>';
        html += `<th>${escapeHtml(lines[0])}</th>`;
        html += '</tr></thead><tbody>';
        for (let i = 1; i < lines.length; i++) {
          html += `<tr><td>${escapeHtml(lines[i])}</td></tr>`;
        }
        html += '</tbody></table>';
      }
    }
    return html || `<table><tr><td>${escapeHtml(text)}</td></tr></table>`;
  }

  // Markdown 表格轉 HTML
  function markdownTableToHtml(md) {
    const lines = md.trim().split('\n').filter(l => l.trim().startsWith('|'));
    if (lines.length < 2) return `<table><tr><td>${escapeHtml(md)}</td></tr></table>`;

    // 解析一行中的欄位，容錯處理行尾有無 | 的情況
    const parseRow = (line) => {
      const trimmed = line.trim();
      const stripped = trimmed.startsWith('|') ? trimmed.slice(1) : trimmed;
      const withoutEnd = stripped.endsWith('|') ? stripped.slice(0, -1) : stripped;
      return withoutEnd.split('|').map(c => c.trim());
    };

    // 檢查 lines[1] 是否為分隔行（只含 -、:、|、空白）
    const isSeparator = (line) => /^[\s|:\-]+$/.test(line.trim());

    const headers = parseRow(lines[0]);
    const startIdx = (lines.length > 1 && isSeparator(lines[1])) ? 2 : 1;
    const bodyRows = lines.slice(startIdx);

    let html = '<table><thead><tr>';
    headers.forEach(h => { html += `<th>${escapeHtml(h)}</th>`; });
    html += '</tr></thead><tbody>';
    bodyRows.forEach(row => {
      html += '<tr>';
      parseRow(row).forEach(cell => { html += `<td>${escapeHtml(cell)}</td>`; });
      html += '</tr>';
    });
    html += '</tbody></table>';
    return html;
  }

  // 複製文字的三層 fallback 邏輯
  function copyTextWithFallback(textToCopy, btn, labelText, copiedText) {
    return async () => {
      try {
        await navigator.clipboard.writeText(textToCopy);
        btn.textContent = copiedText;
        btn.classList.add("copied");
        setTimeout(() => { btn.textContent = labelText; btn.classList.remove("copied"); }, 1500);
      } catch (clipboardError) {
        try {
          const textarea = document.createElement('textarea');
          textarea.value = textToCopy;
          textarea.style.position = 'fixed';
          textarea.style.opacity = '0';
          textarea.style.left = '-9999px';
          document.body.appendChild(textarea);
          textarea.select();
          const success = document.execCommand('copy');
          document.body.removeChild(textarea);
          if (success) {
            btn.textContent = copiedText;
            btn.classList.add("copied");
            setTimeout(() => { btn.textContent = labelText; btn.classList.remove("copied"); }, 1500);
          } else {
            throw new Error("execCommand 複製失敗");
          }
        } catch (fallbackError) {
          showManualCopyPrompt(textToCopy, btn);
        }
      }
    };
  }

  // HTML 表格轉 Markdown 表格
  function htmlTableToMarkdown(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const tables = doc.querySelectorAll('table');
    if (tables.length === 0) return html;
    const results = [];
    tables.forEach(table => {
      const rows = [];
      table.querySelectorAll('tr').forEach(tr => {
        const cells = [];
        tr.querySelectorAll('th, td').forEach(cell => {
          cells.push(cell.textContent.trim().replace(/\|/g, '\\|'));
        });
        if (cells.length > 0) rows.push(cells);
      });
      if (rows.length === 0) return;
      const colCount = Math.max(...rows.map(r => r.length));
      const normalize = (row) => {
        while (row.length < colCount) row.push('');
        return row;
      };
      const mdLines = [];
      mdLines.push('| ' + normalize(rows[0]).join(' | ') + ' |');
      mdLines.push('| ' + normalize(rows[0]).map(() => '---').join(' | ') + ' |');
      for (let i = 1; i < rows.length; i++) {
        mdLines.push('| ' + normalize(rows[i]).join(' | ') + ' |');
      }
      results.push(mdLines.join('\n'));
    });
    return results.join('\n\n');
  }

  // 根據 mode 產生複製按鈕配置
  function getCopyButtons(mode, text, tables = null) {
    const copiedText = i18n ? i18n.t('result.copied') : '✓ 已複製！';

    if (mode === 'table' || (tables && tables.length > 0)) {
      let htmlContent;
      if (tables && tables.length > 0) {
        htmlContent = tables.join('\n');
      } else if (text && text.includes('<table')) {
        htmlContent = text;
      } else {
        const cleaned = stripCodeFences(text);
        const tableLines = cleaned.trim().split('\n').filter(l => l.trim().startsWith('|'));
        htmlContent = tableLines.length >= 2 ? markdownTableToHtml(cleaned) : plainTextToHtml(cleaned);
      }
      // 如果 text 包含 HTML table，轉為 Markdown 格式供複製
      const mdText = (text && text.includes('<table')) ? htmlTableToMarkdown(text) : text;
      return [
        { label: i18n ? i18n.t('result.copyMarkdown') : '📋 複製 Markdown', text: mdText },
        { label: i18n ? i18n.t('result.copyHtml') : '📋 複製 HTML', text: htmlContent },
      ];
    }
    if (mode === 'code') {
      return [
        { label: i18n ? i18n.t('result.copyCode') : '📋 複製程式碼', text: stripCodeFences(text) },
      ];
    }
    if (mode === 'math') {
      return [
        { label: i18n ? i18n.t('result.copyLatex') : '📋 複製 LaTeX', text: text },
      ];
    }
    // ocr (default)
    return [
      { label: i18n ? i18n.t('result.copyButton') : '📋 複製', text: text },
    ];
  }

  function addResult(text, isError = false, mode = 'ocr', tables = null) {
    const loading = sidebar.querySelector("#glm-ocr-loading");
    if (loading) loading.remove();

    const body = sidebar.querySelector(".glm-sidebar-body");
    const empty = body.querySelector(".glm-empty");
    if (empty) empty.remove();

    const time = new Date().toLocaleTimeString();
    const card = document.createElement("div");
    card.className = isError ? "glm-result-card glm-result-error" : "glm-result-card";

    const errorIcon = isError ? '<span class="glm-error-icon">⚠️</span>' : '';
    const errorLabel = isError ? `<span class="glm-error-label">${i18n ? i18n.t('result.errorLabel') : '辨識失敗'}</span>` : '';

    let displayContent;
    // 判斷是否有表格需要渲染（僅限 table 模式或後端明確回傳 tables）
    const hasApiTables = tables && tables.length > 0;
    const hasHtmlTable = text && text.includes('<table');
    if (!isError && (mode === 'table' || hasApiTables)) {
      if (hasApiTables) {
        displayContent = `<div class="glm-result-text glm-table-view">${sanitizeTableHtml(tables.join('\n'))}</div>`;
      } else if (hasHtmlTable) {
        displayContent = `<div class="glm-result-text glm-table-view">${sanitizeTableHtml(text)}</div>`;
      } else {
        const cleaned = stripCodeFences(text);
        const tableLines = cleaned.trim().split('\n').filter(l => l.trim().startsWith('|'));
        if (tableLines.length >= 2) {
          displayContent = `<div class="glm-result-text glm-table-view">${markdownTableToHtml(cleaned)}</div>`;
        } else {
          displayContent = `<div class="glm-result-text glm-table-view">${plainTextToHtml(cleaned)}</div>`;
        }
      }
    } else {
      displayContent = `<p class="glm-result-text">${escapeHtml(text)}</p>`;
    }

    card.innerHTML = `
      <div class="glm-result-header">
        ${errorIcon}${errorLabel}
      </div>
      ${displayContent}
      <div style="display:flex;align-items:center;justify-content:space-between;">
        <div class="glm-copy-buttons"></div>
        <span class="glm-result-time">${escapeHtml(time)}</span>
      </div>
    `;

    const copiedText = i18n ? i18n.t('result.copied') : '✓ 已複製！';
    const buttonsContainer = card.querySelector('.glm-copy-buttons');
    const buttons = isError
      ? [{ label: i18n ? i18n.t('result.copyButton') : '📋 複製', text: text }]
      : getCopyButtons(mode, text, tables);

    buttons.forEach(({ label, text: copyText }) => {
      const btn = document.createElement('button');
      btn.className = 'glm-copy-btn';
      btn.textContent = label;
      btn.addEventListener('click', copyTextWithFallback(copyText, btn, label, copiedText));
      buttonsContainer.appendChild(btn);
    });

    body.prepend(card);
  }

  function escapeHtml(s) {
    if (s == null) return '';
    const d = document.createElement("div");
    d.textContent = s;
    return d.innerHTML;
  }

  function showManualCopyPrompt(text, btnElement) {
    // DOM 安全檢查
    if (!btnElement || !btnElement.parentElement) {
      console.warn('showManualCopyPrompt: 無效的 DOM 元素');
      return;
    }

    // 移除舊的提示框（如果存在）
    const oldTooltip = btnElement.parentElement.querySelector(".glm-copy-tooltip");
    if (oldTooltip) oldTooltip.remove();

    const headerText = i18n ? i18n.t('copy.manualPrompt.header') : '⚠️ 自動複製失敗';
    const hintText = i18n ? i18n.t('copy.manualPrompt.hint') : '請手動選取並複製文字（Ctrl+C / Cmd+C）';

    const tooltip = document.createElement("div");
    tooltip.className = "glm-copy-tooltip";
    tooltip.innerHTML = `
      <div class="glm-copy-tooltip-header">${escapeHtml(headerText)}</div>
      <textarea readonly class="glm-copy-tooltip-textarea"></textarea>
      <div class="glm-copy-tooltip-hint">${escapeHtml(hintText)}</div>
    `;

    btnElement.parentElement.appendChild(tooltip);

    // 用 .value 設定文字，避免 innerHTML 雙重編碼問題
    const textarea = tooltip.querySelector(".glm-copy-tooltip-textarea");
    textarea.value = text;
    textarea.select();
    textarea.focus();

    // 5 秒後自動移除
    setTimeout(() => {
      if (tooltip.parentElement) tooltip.remove();
    }, 5000);
  }

  // 頁面載入時初始化 i18n
  initI18n();
})();
