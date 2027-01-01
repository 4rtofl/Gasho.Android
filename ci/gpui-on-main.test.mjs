// SPDX-FileCopyrightText: 2026 4rtofl
//
// SPDX-License-Identifier: MPL-2.0

// ci/gpui-on-main.sh, with a stand-in for gh: `node --test ci/gpui-on-main.test.mjs`.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

const COMMIT = "3999badb59aa2c31d27007132c376019693ca2c1";

/** Runs the check of a Cargo.toml that pins `rev`, where GitHub answers `status`, or nothing. */
function run(rev, status, ...args) {
  const root = mkdtempSync(path.join(os.tmpdir(), "gpui-on-main-"));
  try {
    mkdirSync(path.join(root, "bin"));
    cpSync(import.meta.dirname, path.join(root, "ci"), { recursive: true });
    writeFileSync(
      path.join(root, "Cargo.toml"),
      `[dependencies]\ngasho-gpui = { git = "https://github.com/4rtofl/Gasho.GPUI", rev = "${rev}", features = ["canary"] }\n`,
    );
    const answer = status === undefined ? "echo 'HTTP 404' >&2; exit 1" : `echo "$2" >> "$0.asked"; echo ${status}`;
    writeFileSync(path.join(root, "bin", "gh"), `#!/bin/sh\n${answer}\n`, { mode: 0o755 });
    const env = { ...process.env, PATH: `${path.join(root, "bin")}:${process.env.PATH}` };
    return spawnSync("bash", [path.join(root, "ci", "gpui-on-main.sh"), ...args], { env, encoding: "utf8" });
  } finally {
    rmSync(root, { recursive: true });
  }
}

for (const status of ["ahead", "identical"]) {
  test(`a commit main is ${status} of passes`, () => {
    const { status: code, stdout } = run(COMMIT, status);
    assert.equal(code, 0);
    assert.match(stdout, new RegExp(`${COMMIT} is on main`));
  });
}

for (const status of ["diverged", "behind", undefined]) {
  test(`a commit not on main (${status}) fails, and in a draft only warns`, () => {
    const { status: code, stderr } = run(COMMIT, status);
    assert.equal(code, 1);
    assert.match(stderr, /::error file=Cargo\.toml::/);
    const draft = run(COMMIT, status, "--draft");
    assert.equal(draft.status, 0);
    assert.match(draft.stdout, /::warning file=Cargo\.toml::/);
  });
}

test("a branch, or a short hash, is no pinned commit, not in a draft either", () => {
  for (const rev of ["main", COMMIT.slice(0, 8)]) assert.equal(run(rev, "identical", "--draft").status, 1);
});
