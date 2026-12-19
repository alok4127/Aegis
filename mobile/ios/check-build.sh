#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
test -s Aegis.html
out="$(mktemp -d)"
xcodegen generate
xcodebuild -project Aegis.xcodeproj -scheme Aegis -configuration Debug \
  -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath "$out" CODE_SIGNING_ALLOWED=NO build
app="$out/Build/Products/Debug-iphonesimulator/Aegis.app"
cmp Aegis.html "$app/Aegis.html"
cmp Aegis.html "$app/PlugIns/Share.appex/Aegis.html"
echo "Verified both embedded checkers in $app"
