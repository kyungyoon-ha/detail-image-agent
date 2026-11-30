#!/bin/bash
# 브릿지 서버 켜기 + Figma 데스크톱 열기. 여러 번 실행해도 안전.
# 사용: ./scripts/start.sh [Figma 파일 링크]
cd "$(dirname "$0")/.." || exit 1
PORT=${BRIDGE_PORT:-38917}

for c in node magick; do
  command -v $c >/dev/null || { echo "❌ $c 없음 → brew install node imagemagick"; exit 1; }
done

health() { curl -s -m 2 "http://127.0.0.1:$PORT/health"; }

H=$(health)
if echo "$H" | grep -q lokalpage-bridge; then
  echo "✅ 브릿지 서버 이미 켜짐"
elif lsof -iTCP:$PORT -sTCP:LISTEN -t >/dev/null 2>&1; then
  PID=$(lsof -iTCP:$PORT -sTCP:LISTEN -t | head -1)
  echo "❌ $PORT 포트를 다른 프로그램(PID $PID: $(ps -o command= -p $PID))이 쓰는 중"
  echo "   구버전 브릿지면 종료 후 다시 실행: kill $PID"
  exit 1
else
  nohup node bridge/server.js > .bridge.log 2>&1 &
  for i in 1 2 3 4 5 6 7 8 9 10; do sleep 0.3; health | grep -q lokalpage-bridge && break; done
  health | grep -q lokalpage-bridge && echo "✅ 브릿지 서버 켬 (로그: .bridge.log)" || { echo "❌ 서버 시작 실패"; cat .bridge.log; exit 1; }
fi

if [ -n "$1" ]; then
  open -a Figma "$1" && echo "✅ Figma에서 파일 여는 중"
else
  open -a Figma && echo "✅ Figma 데스크톱 열림"
fi

if health | grep -q '"plugin":true'; then
  echo "✅ Figma 플러그인 연결됨"
else
  echo "⏳ Figma에서 상세페이지 파일을 열고: 캔버스 우클릭 → Plugins → Development → Lokalpage bridge"
  echo "   (플러그인 창에 '연결됨 · 대기'가 보이면 OK)"
fi
