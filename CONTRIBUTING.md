<!--
SPDX-FileCopyrightText: 2026 4rtofl

SPDX-License-Identifier: MPL-2.0
-->

# Gasho.Android への貢献

貢献の決まり（Issue の立て方、ブランチ、PR、レビューとマージ、リリース）は、Gasho のすべてのリポジトリで共通で、[Gasho.Epic の CONTRIBUTING.md](https://github.com/4rtofl/Gasho.Epic/blob/main/CONTRIBUTING.md) にあります。ここには、このリポジトリだけのことを書きます。

## 必須のチェック

main のルールセットは、PR に次のチェックを求めます。通らないと、マージできません。

- `epic-approved`（出どころは Gasho Triage の App。承認の要る Epic の sub PR を、その Epic の PR が承認されるまで main に入れない。[4rtofl/Gasho.Epic#894](https://github.com/4rtofl/Gasho.Epic/issues/894)）
  - 承認の要る Epic（Epic の bot が、その Epic の PR に承認を求めるもの）の sub PR では、Epic の PR が承認されるまで pending のままです。承認されると、Epic の bot が success にします
  - ほかの PR（承認の要らない Epic の sub PR、sub PR でない PR）には、Gasho.Epic の sub PR の bot（Gasho Triage の App。`.github/workflows/sub-pr-auto-merge.yml`）が、すぐ success を付けます
  - fork からの PR には付きません。fork からの PR は受け付けません（[Gasho.Epic の CONTRIBUTING.md](https://github.com/4rtofl/Gasho.Epic/blob/main/CONTRIBUTING.md)）
  - 判定と付け方は、[Gasho.Epic の README の「sub PR の自動マージ」](https://github.com/4rtofl/Gasho.Epic/blob/main/README.md#承認の要る-epic-の-sub-prepic-approved)にあります

CI（`.github/workflows/ci.yml`）の job（`fmt`・`test`・`rust (arm64-v8a)`・`rust (x86_64)`・`apk`・`emulator`。することは下の「[CI](#ci)」）は、まだ必須のチェックではありません。ルールセットに足すのは、組織の管理者です（[4rtofl/Gasho.Epic#1768](https://github.com/4rtofl/Gasho.Epic/issues/1768)）。足すときは、6 つすべてを足します。前の job が落ちて飛ばされた job は、GitHub が通ったものとして数えるためです。

必須のチェックや、下の「手元で確かめる」のコマンドを変えたときは、このファイルを同じ PR で直します。[Gasho.Epic の CONTRIBUTING.md](https://github.com/4rtofl/Gasho.Epic/blob/main/CONTRIBUTING.md) の必須のチェックの表も、同じ親の Issue の中で直します（[この決まりを変えるとき](https://github.com/4rtofl/Gasho.Epic/blob/main/CONTRIBUTING.md#この決まりを変えるとき)）。

### 組織の管理者が行うこと

GitHub App の Gasho Epic と Chusai-Bot の Repository access に、Gasho.Android が入っているかを確かめ、無ければ足します（[4rtofl/Gasho.Epic#1766](https://github.com/4rtofl/Gasho.Epic/issues/1766)）。Repository access を変えられるのは、組織 4rtofl のオーナーだけです。

Gasho Triage の App と、bot の workflow（`sub-pr-auto-merge.yml`）が使う secret の `TRIAGE_APP_PRIVATE_KEY` は、Gasho.Android に入っています（2026-12-21）。

Issue が立った・閉じた・開き直したことは、Cloudflare の Worker（Gasho.Epic の `infra/github-events`）が Gasho.Epic に知らせます。このリポジトリに、知らせを送る workflow はありません（[4rtofl/Gasho.Epic#1800](https://github.com/4rtofl/Gasho.Epic/issues/1800)）。

## 手元で確かめる

PR を出す前に、手元で流すのは次の軽い確かめだけです（[Gasho.Epic の CONTRIBUTING.md の「ビルドと試験」](https://github.com/4rtofl/Gasho.Epic/blob/main/CONTRIBUTING.md#ビルドと試験)）。

```sh
pipx run reuse==6.3.0 lint
cargo fmt --all --check
node --test ci/gpui-on-main.test.mjs
```

Rust と Gradle のビルドと試験（`cargo build`・`cargo clippy`・`cargo test`・`./gradlew`）は手元で流さず、PR の CI に任せます。落ちたら、次で読んで直します。

```sh
gh pr checks <PR の番号> -R 4rtofl/Gasho.Android
gh run view <run の ID> -R 4rtofl/Gasho.Android --log-failed
```

試す前にマージされたくないときは、Draft の PR（`gh pr create --draft`）で CI を回します。sub PR の自動マージは Draft を対象にしませんが、CI の `pull_request` は Draft でも走ります。手元でビルドするのは、利用者が頼んだときと、GitHub Actions が使えないときだけです。

## CI

| job | すること |
| --- | --- |
| `fmt` | `reuse lint`、`cargo fmt`、固定した Gasho.GPUI のコミットが Gasho.GPUI の main にあること（`ci/gpui-on-main.sh`。Draft の PR では警告だけ） |
| `test` | Android の要らない所の試験（`tests/`）と、全体の clippy |
| `rust (arm64-v8a)`・`rust (x86_64)` | アプリのライブラリー（`libgasho_android.so`）を組む |
| `apk` | APK を組み、Artifact の `gasho-canary-apk` に残す |
| `emulator` | APK を x86_64 のエミュレーター（API 34）で動かし、試験用のサーバーに登録して確かめる（`ci/emulator.mjs`）。画像・logcat・結果を Artifact の `emulator` に残す |

`ci/emulator.mjs` は、画面の文字を読めません（画面全体が 1 枚の絵で、Android の UI の一覧に文字が出ないため）。決まった位置を押し、試験用のサーバーに届いたもので確かめます。画面の配置が変わって落ちたら、Artifact の画像を見て、台本の初めにある位置を直します。

## 固定するコミットを進める

組み込む Gasho.GPUI と gpui-mobile のコミットは、`Cargo.toml` の `rev` だけで決めます。

1. `Cargo.toml` の `rev` を、新しいコミット（40 桁）に書き換える。gpui-mobile は、[4rtofl/gpui-mobile](https://github.com/4rtofl/gpui-mobile) のブランチ `gasho` のものにする
2. `cargo update --workspace` で `Cargo.lock` を合わせる。`gpui` が 1 つだけであることを確かめる（`grep -A1 '^name = "gpui"$' Cargo.lock`）。2 つになったときは、Gasho.GPUI と gpui-mobile の gpui の版がそろっていない。版が決まらずに止まったときは、3 を先に行い、誤りに出た crate を `cargo update -p <名前>` で上げる
3. `[patch.crates-io.…]` を、Gasho.GPUI の `Cargo.toml` のものに合わせる（足す・直す・消す）。cargo は、組むワークスペースの `[patch]` だけを使うので、Gasho.GPUI に書いてあるだけでは効かない。いま要るのは次のもの。合わせたら、もう一度 2 を行う
   - `markdown`：Gasho.GPUI と同じ `rev`
   - `gpui`：Gasho.GPUI と同じ `rev` の fork（[4rtofl/gpui](https://github.com/4rtofl/gpui)）。進めたときは、gpui-mobile の `Cargo.toml` の `[patch]` と、gpui-mobile が実装する trait の形も合わせる
   - `gpui_renderer_wgpu`：`gpui` と同じ `rev`。gpui-mobile が直接使うので、Gasho.GPUI には無い
   - `oxml-layout`：Gasho.GPUI の `vendor/` のもの。`rev` は、1 で書き換えた Gasho.GPUI のコミットにする。Android では組まないが、無いと 2 で版が決まらない
4. Rust の版（`rust-toolchain.toml`）を、Gasho.GPUI のものに合わせる
5. PR を出し、`emulator` の画像を見る

main に入れるときの Gasho.GPUI のコミットは、Gasho.GPUI の main にあるものにします。まだ main に無いコミットは、Draft の PR で試します。

## 実機に入れる

1. CI の実行（PR の「Checks」か [Actions](https://github.com/4rtofl/Gasho.Android/actions/workflows/ci.yml)）から、Artifact の `gasho-canary-apk` を受け取って、zip を開く

   ```sh
   gh run download <run の ID> -R 4rtofl/Gasho.Android -n gasho-canary-apk
   ```

2. 端末に入れる。どちらかで行う
   - パソコンから：端末の「開発者向けオプション」で USB デバッグを有効にしてつなぎ、`adb install -r gasho-canary.apk`
   - 端末だけで：`gasho-canary.apk` を端末に移して開き、「この提供元のアプリを許可」してからインストールする
3. 「署名が一致しない」と言われて入らないときは、前のアプリをアンインストールしてから入れ、登録し直す。APK は debug の署名で、鍵は CI の実行ごとに変わる

落ちたときや、動きがおかしいときの記録は、`adb logcat -s gasho stderr AndroidRuntime libc` で読めます。

## 残ったこと

- **長く裏にあるあいだの通知**：確かめたのは、アプリを裏に回して数秒後に届く知らせまでです。Android 11 以降は、裏に回ったアプリをしばらくすると止めるので、そのあとは届かない見込みです。届くようにするには、常駐の通知を出すフォアグラウンドサービスが要ります
- **リンクを開く・ファイルを別のアプリで開く・保存先を選ぶ**：gpui-mobile に実装がまだありません

## 著作権とライセンスの表示

全てのファイルに、[REUSE](https://reuse.software/) の形で著作権とライセンスを書きます。CI の `fmt` が `reuse lint` で確かめ、表示の無いファイルがあると落ちます。

- ファイルを足したら、先頭に表示を入れます: `pipx run reuse==6.3.0 annotate --copyright 4rtofl --year <今年> --license MPL-2.0 <ファイル>`
- コメントを書けないファイル（JSON・lock ファイルなど）は、`REUSE.toml` に書きます
- 第三者が作ったものを入れるときは、元の著作者とライセンスで書き、そのライセンスの本文を `LICENSES/` に置きます（`pipx run reuse==6.3.0 download <SPDX の ID>`）
