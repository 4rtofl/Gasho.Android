#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 4rtofl
#
# SPDX-License-Identifier: MPL-2.0

# Gets the sources of Gasho.GPUI and gpui-mobile, at the commits Cargo.toml pins, into target/: what the APK takes of
# them beside the library cargo builds (gpui-mobile's Java, the icon, the font of the emoji, the licenses;
# ci/prepare-apk.sh, android/app/build.gradle.kts) and the stand-in for gasho-hub (ci/emulator.mjs).
#
#   fetch-sources.sh [gasho-gpui] [gpui-mobile]    both without a name
set -euo pipefail
cd "$(dirname "$0")/.."
[ $# -gt 0 ] || set -- gasho-gpui gpui-mobile
for name in "$@"; do
  case "$name" in
    gasho-gpui) repository=Gasho.GPUI ;;
    gpui-mobile) repository=gpui-mobile ;;
    *) echo "not a source: $name" >&2; exit 1 ;;
  esac
  commit="$(ci/pinned.sh "$name")"
  git init -q "target/$name"
  git -C "target/$name" fetch -q --depth 1 "https://github.com/4rtofl/$repository" "$commit"
  git -C "target/$name" checkout -q --detach FETCH_HEAD
  echo "$repository $commit: $(git -C "target/$name" log -1 --format=%s)"
done
