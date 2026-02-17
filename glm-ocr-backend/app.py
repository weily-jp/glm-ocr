import os
import re
import logging
from flask import Flask, request, jsonify
from flask_cors import CORS
from requests.exceptions import Timeout, RequestException
from models.ocr_engine import recognize, health_check, APIError
from utils.image_processor import process_base64_image
from config import FLASK_PORT, ZAI_API_KEY, CORS_ORIGINS

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 16 * 1024 * 1024  # 16MB

# CORS 設定：支援本地端與雲端部署
cors_origins = [re.compile(r"^chrome-extension://.*$")]  # Chrome 擴充功能
for origin in CORS_ORIGINS:
    cors_origins.append(re.compile(f"^{re.escape(origin)}(:\\d+)?$"))
CORS(app, origins=cors_origins)


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify(health_check())


@app.route("/api/ocr", methods=["POST"])
def ocr():
    data = request.get_json(silent=True)
    if data is None:
        return jsonify({"error": "請求格式錯誤，需為合法的 JSON"}), 400
    if "image" not in data:
        return jsonify({"error": "缺少 image 欄位"}), 400

    if not ZAI_API_KEY:
        return jsonify({"error": "伺服器未設定 ZAI_API_KEY，請聯絡管理員"}), 503

    try:
        processed = process_base64_image(data["image"])
        result = recognize(processed)
        return jsonify(result)
    except Timeout:
        logger.warning("OCR 辨識超時")
        return jsonify({"error": "辨識超時，z.ai API 處理時間過長，請稍後重試或使用較小的圖片"}), 504
    except APIError as e:
        logger.warning(f"z.ai API 錯誤: {e}")
        return jsonify({"error": str(e)}), 502
    except RequestException as e:
        logger.error(f"z.ai API 請求失敗: {e}")
        return jsonify({"error": "無法連線到 z.ai API，請檢查網路連線或 API Key 設定"}), 503
    except ValueError as e:
        logger.warning(f"圖片處理錯誤: {e}")
        return jsonify({"error": str(e)}), 400
    except Exception as e:
        logger.exception("OCR 處理失敗")
        return jsonify({"error": "處理圖片時發生錯誤，請稍後再試"}), 500


if __name__ == "__main__":
    debug = os.getenv("FLASK_DEBUG", "false").lower() == "true"
    app.run(host="127.0.0.1", port=FLASK_PORT, debug=debug)
