#!/usr/bin/env bash
# Builds an installable Chesskers APK without Gradle: aapt2 + javac + d8 +
# zipalign + apksigner from the Android SDK command line tools.
#
# Needs: node/npm (for the web build), python3 + Pillow (icon), JDK 17 and
# Android SDK build-tools 34 + platform 34. Point ANDROID_SDK_ROOT and JAVA_HOME
# at them; the defaults match the paths used on the build machine.
set -euo pipefail

ROOT=$(cd "$(dirname "$0")/.." && pwd)
SDK=${ANDROID_SDK_ROOT:-${ANDROID_HOME:-/tmp/android-sdk}}
BT="$SDK/build-tools/34.0.0"
PLATFORM="$SDK/platforms/android-34/android.jar"
JAVA_HOME=${JAVA_HOME:-/tmp/jdk17}
export PATH="$JAVA_HOME/bin:$PATH"
JAVAC="$JAVA_HOME/bin/javac"
JAR="$JAVA_HOME/bin/jar"
KEYTOOL="$JAVA_HOME/bin/keytool"

for tool in "$JAVAC" "$JAR" "$KEYTOOL" "$BT/aapt2" "$BT/d8" "$BT/zipalign" "$BT/apksigner" "$PLATFORM"; do
  if [ ! -e "$tool" ]; then
    echo "missing: $tool" >&2
    exit 1
  fi
done

OUT="$ROOT/android/build"
KEYSTORE="$ROOT/android/debug.keystore"
mkdir -p "$ROOT/apk"

echo "== web build =="
(cd "$ROOT" && npm run build --silent)

echo "== assets =="
rm -rf "$OUT"
mkdir -p "$OUT/assets/www" "$OUT/classes" "$OUT/dex" "$OUT/res"
cp -a "$ROOT/dist/." "$OUT/assets/www/"

echo "== resources =="
cp -a "$ROOT/android/res/." "$OUT/res/"
python3 "$ROOT/android/make-icon.py" "$OUT/res"

echo "== resources and manifest =="
"$BT/aapt2" compile --dir "$OUT/res" -o "$OUT/res.zip"
"$BT/aapt2" link -o "$OUT/base.apk" -I "$PLATFORM" \
  --manifest "$ROOT/android/AndroidManifest.xml" \
  -A "$OUT/assets" --auto-add-overlay \
  --min-sdk-version 24 --target-sdk-version 34 \
  --version-code 2 --version-name 0.1.1 \
  "$OUT/res.zip"

echo "== java and dex =="
"$JAVAC" -source 11 -target 11 -classpath "$PLATFORM" -d "$OUT/classes" \
  $(find "$ROOT/android/src" -name '*.java')
"$JAR" cf "$OUT/classes.jar" -C "$OUT/classes" .
"$BT/d8" --release --min-api 24 --lib "$PLATFORM" --output "$OUT/dex" "$OUT/classes.jar"

echo "== package =="
cp "$OUT/base.apk" "$OUT/unsigned.apk"
(cd "$OUT/dex" && zip -q -X "$OUT/unsigned.apk" classes.dex)
"$BT/zipalign" -f -p 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"

if [ ! -f "$KEYSTORE" ]; then
  "$KEYTOOL" -genkeypair -keystore "$KEYSTORE" -storepass chesskers -keypass chesskers \
    -alias chesskers -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=Chesskers debug, O=Chesskers, C=IT" >/dev/null 2>&1
fi

echo "== sign =="
"$BT/apksigner" sign --ks "$KEYSTORE" --ks-pass pass:chesskers --key-pass pass:chesskers \
  --out "$ROOT/apk/chesskers-0.1.1.apk" "$OUT/aligned.apk"
"$BT/apksigner" verify --print-certs "$ROOT/apk/chesskers-0.1.1.apk"
ls -lh "$ROOT/apk/chesskers-0.1.1.apk"
