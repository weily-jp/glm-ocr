#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
BACKEND_DIR="$PROJECT_DIR/glm-ocr-backend"
PORT=5050

# Kill existing process on port if occupied
if lsof -ti:$PORT > /dev/null 2>&1; then
  echo "Port $PORT is occupied, killing existing process..."
  lsof -ti:$PORT | xargs kill -9
  sleep 1
fi

# Activate venv and start server
cd "$BACKEND_DIR"

if [ ! -d "venv" ]; then
  echo "Creating virtual environment..."
  python3 -m venv venv
  source venv/bin/activate
  pip install -r requirements.txt
else
  source venv/bin/activate
fi

echo "Starting Ocular Snap backend on port $PORT..."
python app.py &
SERVER_PID=$!

# Health check
sleep 2
if curl -s http://127.0.0.1:$PORT/api/health > /dev/null 2>&1; then
  echo "Backend is running (PID: $SERVER_PID)"
  curl -s http://127.0.0.1:$PORT/api/health
else
  echo "ERROR: Backend failed to start"
  exit 1
fi
