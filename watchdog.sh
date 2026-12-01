#!/bin/bash
# GORBA internal watchdog — keeps the server answering on :3000.
# Checks every 45s; on 3 consecutive failures restarts (prod first).
set -u
cd /home/z/my-project

FAILS=0
while true; do
  CODE=$(curl -s -o /dev/null -w "%{http_code}" --max-time 8 http://localhost:3000/ 2>/dev/null || echo "000")
  if [ "$CODE" = "200" ] || [ "$CODE" = "307" ] || [ "$CODE" = "304" ]; then
    FAILS=0
  else
    FAILS=$((FAILS + 1))
    echo "$(date '+%H:%M:%S') fail #$FAILS (code $CODE)" >> /tmp/gorba-watchdog.log
    if [ "$FAILS" -ge 3 ]; then
      echo "$(date '+%H:%M:%S') restarting server" >> /tmp/gorba-watchdog.log
      if [ -f .next/BUILD_ID ]; then
        setsid nohup ./node_modules/.bin/next start -p 3000 > server.log 2>&1 < /dev/null &
      else
        setsid nohup ./node_modules/.bin/next dev -p 3000 > dev.log 2>&1 < /dev/null &
      fi
      FAILS=0
      sleep 15
    fi
  fi
  sleep 45
done
