import os
import logging
from flask import Flask, request, jsonify
from flask_cors import CORS
from requests.exceptions import Timeout, RequestException
from models.ocr_engine import recognize, health_check
from utils.image_processor import process_base64_image
from config import FLASK_PORT

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 16 * 1024 * 1024  # 16MB
CORS(app, origins=["http://localhost:*", "http://127.0.0.1:*", "chrome-extension://*"])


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

    try:
        processed = process_base64_image(data["image"])
        result = recognize(processed)
        return jsonify(result)
    except Timeout:
        logger.warning("OCR 辨識超時")
        return jsonify({"error": "辨識超時，z.ai API 處理時間過長，請稍後重試或使用較小的圖片"}), 504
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
