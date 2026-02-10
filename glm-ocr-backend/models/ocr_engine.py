import requests
from config import ZAI_API_KEY, ZAI_BASE_URL

session = requests.Session()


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
        raise RuntimeError(f"z.ai API 呼叫失敗（狀態碼 {resp.status_code}）")
    data = resp.json()
    # md_results 包含 Markdown 格式的辨識結果（表格以 HTML、公式以 LaTeX 呈現）
    md_text = ""
    md_results = data.get("md_results", [])
    if isinstance(md_results, list):
        md_text = "\n".join(item.get("content", "") if isinstance(item, dict) else str(item) for item in md_results)
    elif isinstance(md_results, str):
        md_text = md_results
    return {
        "text": md_text,
        "model": "glm-ocr (z.ai)",
        "done": True,
    }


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
            # 能連線即視為可用（即使回傳 4xx 方法不允許等，代表服務存在）
            result["zai_available"] = resp.status_code < 500
        except Exception:
            result["zai_available"] = False
            result["error"] = "無法連線 z.ai API"
    else:
        result["zai_available"] = False
        result["error"] = "未設定 ZAI_API_KEY"

    return result
