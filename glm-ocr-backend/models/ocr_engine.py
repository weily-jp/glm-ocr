import requests
from config import ZAI_API_KEY, ZAI_BASE_URL

session = requests.Session()


class APIError(Exception):
    """z.ai API 回傳的錯誤"""
    pass


def recognize(base64_image):
    """呼叫 z.ai layout_parsing API 進行 OCR 辨識（所有模式共用）"""
    resp = session.post(
        f"{ZAI_BASE_URL}/api/paas/v4/layout_parsing",
        headers={
            "Authorization": f"Bearer {ZAI_API_KEY}",
            "Content-Type": "application/json",
        },
        json={
            "model": "glm-ocr",
            "file": f"data:image/png;base64,{base64_image}",
        },
        timeout=25,
    )
    if resp.status_code != 200:
        # 嘗試從 API 回應中提取錯誤訊息
        try:
            err_data = resp.json()
            err_msg = err_data.get("error", {}).get("message", "")
        except Exception:
            err_msg = ""
        if err_msg:
            raise APIError(f"z.ai API 錯誤：{err_msg}")
        resp.raise_for_status()
    data = resp.json()

    # 從 layout_details 提取表格 HTML（label 為 "table" 的元素）
    tables = []
    for page in data.get("layout_details", []):
        if not isinstance(page, list):
            continue
        for item in page:
            if isinstance(item, dict) and item.get("label") == "table" and item.get("content"):
                tables.append(item["content"])

    # md_results 包含 Markdown 格式的辨識結果
    md_text = ""
    md_results = data.get("md_results", [])
    if isinstance(md_results, list):
        md_text = "\n".join(item.get("content", "") if isinstance(item, dict) else str(item) for item in md_results)
    elif isinstance(md_results, str):
        md_text = md_results

    result = {
        "text": md_text,
        "model": "glm-ocr (z.ai)",
        "done": True,
    }
    # 如果有表格 HTML，附加到結果中供前端渲染
    if tables:
        result["tables"] = tables
    return result


def health_check():
    """檢查 z.ai API 是否可用"""
    result = {}

    if ZAI_API_KEY:
        try:
            resp = session.get(
                f"{ZAI_BASE_URL}/api/paas/v4/layout_parsing",
                headers={"Authorization": f"Bearer {ZAI_API_KEY}"},
                timeout=5,
            )
            # GET 可能回傳 405 Method Not Allowed，代表服務存在
            if resp.status_code in (200, 405):
                result["zai_available"] = True
            else:
                result["zai_available"] = False
                try:
                    err_msg = resp.json().get("error", {}).get("message", f"HTTP {resp.status_code}")
                except Exception:
                    err_msg = f"HTTP {resp.status_code}"
                result["error"] = err_msg
        except Exception:
            result["zai_available"] = False
            result["error"] = "無法連線 z.ai API"
    else:
        result["zai_available"] = False
        result["error"] = "未設定 ZAI_API_KEY"

    return result
