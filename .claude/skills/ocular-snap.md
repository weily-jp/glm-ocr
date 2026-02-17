---
name: ocular-snap
description: Start the Ocular Snap OCR backend server (kill existing process if port is occupied)
---

Run the backend startup script:

```bash
bash scripts/start-backend.sh
```

If the script doesn't exist or fails, perform these steps manually:
1. Kill any process on port 5050: `lsof -ti:5050 | xargs kill -9`
2. `cd glm-ocr-backend && source venv/bin/activate && python app.py`
3. Verify with `curl http://127.0.0.1:5050/api/health`
