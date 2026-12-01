#!/bin/bash
# GORBA server starter — production build preferred, fully detached.
# Usage: scripts/start-server.sh [dev|prod|auto]
set -u
cd /home/z/my-project

MODE="${1:-auto}"
PORT=3000

pkill -f "next dev" 2>/dev/null
pkill -f "next-server" 2>/dev/null
pkill -f "next start" 2>/dev/null
sleep 1

if [ "$MODE" = "auto" ]; then
  if [ -f .next/BUILD_ID ]; then
    MODE="prod"
  else
    MODE="dev"
  fi
fi

if [ "$MODE" = "prod" ]; then
  setsid nohup ./node_modules/.bin/next start -p $PORT > server.log 2>&1 < /dev/null &
else
  setsid nohup ./node_modules/.bin/next dev -p $PORT > dev.log 2>&1 < /dev/null &
fi

# internal watchdog: within this sandbox session, heal the server if it dies
setsid nohup bash /home/z/my-project/scripts/watchdog.sh > /tmp/gorba-watchdog.log 2>&1 < /dev/null &

echo "gorba $MODE server + watchdog launched (pid $!)"
