import os

# z.ai API（必填）
ZAI_API_KEY = os.getenv("ZAI_API_KEY", "")
ZAI_BASE_URL = os.getenv("ZAI_BASE_URL", "https://api.z.ai")

MAX_IMAGE_SIZE = 4096
FLASK_PORT = int(os.getenv("FLASK_PORT", "5050"))
