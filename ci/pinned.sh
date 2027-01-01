#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 4rtofl
#
# SPDX-License-Identifier: MPL-2.0

# Prints the commit Cargo.toml pins a dependency at: its `rev`, a full hash.
#
#   pinned.sh <gasho-gpui|gpui-mobile>
set -euo pipefail
cd "$(dirname "$0")/.."
commit="$(sed -nE "s/^$1 = .*[ {]rev = \"([^\"]*)\".*/\1/p" Cargo.toml)"
if ! [[ "$commit" =~ ^[0-9a-f]{40}$ ]]; then
  echo "::error file=Cargo.toml::$1 is not pinned at a full commit hash: ${commit:-none}" >&2
  exit 1
fi
echo "$commit"
