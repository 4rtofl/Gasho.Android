<!--
SPDX-FileCopyrightText: 2026 4rtofl

SPDX-License-Identifier: MPL-2.0
-->

# Gasho.Android

[Gasho](https://github.com/4rtofl/Gasho.Epic) の Android のアプリです。

デスクトップの Gasho Canary（[Gasho.GPUI](https://github.com/4rtofl/Gasho.GPUI)）の画面を、[gpui-mobile](https://github.com/4rtofl/gpui-mobile) を使って、そのまま Android で動かします。画面は Android のために作り直さず、Gasho.GPUI のコードを共有します（[4rtofl/Gasho.Epic#1765](https://github.com/4rtofl/Gasho.Epic/issues/1765)）。

- アプリの名前は Gasho Canary、application ID は `org.Artofl.gasho.canary` です。Gasho（Stable）のビルドはありません
- Android 8.0（API 26）以上で動きます。APK には arm64-v8a と x86_64 が入ります
- APK は CI が組みます。端末への入れ方は [CONTRIBUTING.md の「実機に入れる」](CONTRIBUTING.md#実機に入れる)にあります
- アプリを閉じているあいだの通知はありません

## 中身

| 場所 | 中身 |
| --- | --- |
| `Cargo.toml` | 組み込む Gasho.GPUI と gpui-mobile の固定（`rev`） |
| `src/lib.rs` | アプリの入口（`android_main`）。gpui-mobile の platform で Gasho.GPUI の画面を始める |
| `src/shell.rs` | 画面から頼まれること（端末の名前・設定の保存・通知・バッジ）。約束は Gasho.GPUI の `docs/android-host.md` |
| `src/config_file.rs`・`src/pressed.rs`・`src/stderr.rs` | 設定のファイル、押された通知、標準エラー出力を logcat に写すこと |
| `android/` | Gradle のプロジェクト。Java（`GashoActivity`・`ShellCalls`）、manifest、アイコン |
| `ci/` | ソースの取得、ビルド、ライセンスの一覧、エミュレーターでの確かめ |

設定（端末のトークンを含む）は、アプリの内部ストレージの `no_backup/config.json` に置きます。バックアップと、新しい端末への引き継ぎには入りません。

確認を待つセッションの数は、通知に付けます。Android にはアプリがアイコンに数を出す仕組みが無く、数を出すホーム画面だけが、通知に付いた数を出します。

## ライセンス

このリポジトリのコードは MPL-2.0 です。gpui-mobile は `GPL-3.0-or-later OR AGPL-3.0-or-later OR Apache-2.0` のうち、Apache-2.0 を選んで使います。アプリに入る、ほかの人が作ったもの（crate・フォント・アイコン・Java のライブラリー）のライセンスの一覧は、CI が作り、APK の `assets/licenses/` に入れます（`ci/licenses.mjs`）。

貢献の決まりは [CONTRIBUTING.md](CONTRIBUTING.md) にあります。
