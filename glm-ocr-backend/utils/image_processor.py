import base64
import io
from PIL import Image
from config import MAX_IMAGE_SIZE


def process_base64_image(base64_str):
    """解碼 base64 圖片，壓縮後回傳 base64（供 z.ai API 使用）"""
    # 移除 data URI 前綴
    if "," in base64_str:
        base64_str = base64_str.split(",", 1)[1]

    try:
        image_data = base64.b64decode(base64_str)
    except Exception:
        raise ValueError("Base64 圖片格式無效，請確認編碼正確")

    try:
        img = Image.open(io.BytesIO(image_data))
    except Exception:
        raise ValueError("無法解析圖片，請確認圖片格式正確")

    try:
        # 若圖片過大則等比縮小
        if max(img.size) > MAX_IMAGE_SIZE:
            ratio = MAX_IMAGE_SIZE / max(img.size)
            new_size = (int(img.width * ratio), int(img.height * ratio))
            img = img.resize(new_size, Image.LANCZOS)

        # 轉為 PNG base64
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        return base64.b64encode(buf.getvalue()).decode("utf-8")
    finally:
        img.close()
