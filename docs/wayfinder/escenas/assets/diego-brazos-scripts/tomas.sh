#!/usr/bin/env bash
# tomas.sh <port> <tag>: stop 1 + Diego close-ups at 1440 and 390
cd "/mnt/e/Cursor Projects/MTO-babygirldrone"
export PW='E:\tmp\pw-vivo\node_modules\playwright-core' CHROME='C:\Program Files\Google\Chrome\Application\chrome.exe' WSLENV=PW:CHROME:ANCHOS
node.exe scripts/g63/toma_diego.mjs "http://127.0.0.1:$1/escena/" 'E:\tmp\mto-diego-brazos\tomas' "$2"
