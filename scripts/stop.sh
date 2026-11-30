#!/bin/bash
# 이 폴더의 브릿지 서버만 끈다.
PORT=${BRIDGE_PORT:-38917}
if curl -s -m 2 "http://127.0.0.1:$PORT/health" | grep -q lokalpage-bridge; then
  kill "$(lsof -iTCP:$PORT -sTCP:LISTEN -t | head -1)" && echo "브릿지 서버 끔"
else
  echo "켜진 브릿지 서버 없음"
fi
