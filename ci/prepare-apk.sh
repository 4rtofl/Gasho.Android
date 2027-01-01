#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 4rtofl
#
# SPDX-License-Identifier: MPL-2.0

# Puts what the APK takes of the sources (ci/fetch-sources.sh) into target/apk: the icon (res), and the font of the
# emoji and the licenses (assets).
set -euo pipefail
cd "$(dirname "$0")/.."
out=target/apk
rm -rf "$out/res" "$out/assets"
mkdir -p "$out/res/drawable-nodpi" "$out/assets/fonts"
cp target/gasho-gpui/assets/icon-canary/icon-512.png "$out/res/drawable-nodpi/icon_hands.png"
# gpui-mobile draws the emoji with it since Android 13, whose own font it cannot read.
cp target/gpui-mobile/example/android/gradle/app/src/main/assets/fonts/NotoColorEmoji.ttf "$out/assets/fonts/"
node ci/licenses.mjs target/gasho-gpui target/gpui-mobile "$out/assets/licenses"
ls -l "$out/assets/licenses"
