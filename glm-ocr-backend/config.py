import os
from dotenv import load_dotenv

load_dotenv()

# z.ai API（必填）
ZAI_API_KEY = os.getenv("ZAI_API_KEY", "")
ZAI_BASE_URL = os.getenv("ZAI_BASE_URL", "https://open.bigmodel.cn")

MAX_IMAGE_SIZE = 4096

# 支援雲端部署：Zeabur 等平台會自動設定 PORT 環境變數
FLASK_PORT = int(os.getenv("PORT", os.getenv("FLASK_PORT", "5050")))

# 允許的 CORS 來源（雲端部署時自動加入）
CORS_ORIGINS = [
    "http://localhost:5050",
    "http://127.0.0.1:5050",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]
# 從環境變數加入額外允許的網域
EXTRA_ORIGINS = os.getenv("CORS_ORIGINS", "").split(",")
for origin in EXTRA_ORIGINS:
    if origin.strip():
        CORS_ORIGINS.append(origin.strip())
