#!/usr/bin/env bash
# Installs the APK on a running emulator, starts it and waits until the game's loading screen is gone.
# The app logs "SMF-STATE …" (tag SMF) whenever the loading screen changes; see MainActivity.probe.
# Usage: emulator-smoke.sh path/to/app.apk [out-dir]
set -u
APK="$1"
OUT="${2:-emulator-out}"
PKG=io.github.bkhotey4.scootermayhem
LIMIT=${SMOKE_LIMIT_SECONDS:-300}
mkdir -p "$OUT"

adb install -r "$APK" || { echo "::error::adb install failed"; exit 1; }
adb logcat -c
adb shell am start -W -n "$PKG/.MainActivity"

ok=0
start=$(date +%s)
while :; do
  sleep 3
  elapsed=$(( $(date +%s) - start ))
  if adb logcat -d -s SMF:I | grep -Eq 'SMF-STATE.*loader[^a-z]+(done|gone)'; then ok=1; break; fi
  if [ -z "$(adb shell pidof "$PKG" | tr -d '\r')" ]; then echo "::error::app process died while loading"; break; fi
  if [ "$elapsed" -ge "$LIMIT" ]; then echo "::error::game still loading after ${LIMIT}s"; break; fi
done
elapsed=$(( $(date +%s) - start ))

sleep 5
adb exec-out screencap -p > "$OUT/after-load.png" || true
adb logcat -d -s SMF:* AndroidRuntime:E chromium:E cr_*:E > "$OUT/logcat-smf.txt" || true
adb shell dumpsys meminfo > "$OUT/meminfo.txt" || true

echo "----- loading-screen states -----"
grep 'SMF-STATE' "$OUT/logcat-smf.txt" || true
echo "----- page errors/warnings (first 60) -----"
grep -E ' [EW] SMF' "$OUT/logcat-smf.txt" | head -60 || true
echo "----- memory (app + WebView renderer, PSS) -----"
grep -iE "$PKG|sandboxed_process|webview" "$OUT/meminfo.txt" | head -10 || true

if [ "$ok" = 1 ]; then
  echo "RESULT: game finished loading in the app after ~${elapsed}s"
  exit 0
fi
echo "RESULT: FAILED (see above)"
exit 1
