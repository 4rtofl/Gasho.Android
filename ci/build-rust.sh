#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 4rtofl
#
# SPDX-License-Identifier: MPL-2.0

# Builds the library (src/lib.rs) for the APK, into target/apk/jniLibs. Needs cargo-ndk and the NDK (ANDROID_NDK_HOME).
# Linked against Android 8.0 (API 26), the oldest the app is for: what only a later one has is an error here, not on the
# phone.
#
#   build-rust.sh [arm64-v8a] [x86_64]    both without a name
set -euo pipefail
cd "$(dirname "$0")/.."
[ $# -gt 0 ] || set -- arm64-v8a x86_64
targets=()
for abi in "$@"; do targets+=(-t "$abi"); done
cargo ndk "${targets[@]}" -P 26 -o target/apk/jniLibs build --release --locked --lib
# gpui-mobile is a cdylib too, and cargo-ndk copies its own library as well, which nothing loads: the app's has it in it.
rm -f target/apk/jniLibs/*/libgpui_mobile.so
ls -l target/apk/jniLibs/*/
