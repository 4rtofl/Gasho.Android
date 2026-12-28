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

CI（`.github/workflows/ci.yml`）の `fmt`（`reuse lint`）は、まだ必須のチェックではありません。CI の job は、アプリの CI ができてから、[4rtofl/Gasho.Epic#1768](https://github.com/4rtofl/Gasho.Epic/issues/1768) でルールセットとここに足します。

必須のチェックや、下の「手元で確かめる」のコマンドを変えたときは、このファイルを同じ PR で直します。[Gasho.Epic の CONTRIBUTING.md](https://github.com/4rtofl/Gasho.Epic/blob/main/CONTRIBUTING.md) の必須のチェックの表も、同じ親の Issue の中で直します（[この決まりを変えるとき](https://github.com/4rtofl/Gasho.Epic/blob/main/CONTRIBUTING.md#この決まりを変えるとき)）。

### 組織の管理者が行うこと

GitHub App の Gasho Epic と Chusai-Bot の Repository access に、Gasho.Android が入っているかを確かめ、無ければ足します（[4rtofl/Gasho.Epic#1766](https://github.com/4rtofl/Gasho.Epic/issues/1766)）。Repository access を変えられるのは、組織 4rtofl のオーナーだけです。

Gasho Triage の App と、bot の workflow（`sub-pr-auto-merge.yml`）が使う secret の `TRIAGE_APP_PRIVATE_KEY` は、Gasho.Android に入っています（2026-12-21）。

Issue が立った・閉じた・開き直したことは、Cloudflare の Worker（Gasho.Epic の `infra/github-events`）が Gasho.Epic に知らせます。このリポジトリに、知らせを送る workflow はありません（[4rtofl/Gasho.Epic#1800](https://github.com/4rtofl/Gasho.Epic/issues/1800)）。

## 手元で確かめる

PR を出す前に、手元で流すのは次の軽い確かめだけです（[Gasho.Epic の CONTRIBUTING.md の「ビルドと試験」](https://github.com/4rtofl/Gasho.Epic/blob/main/CONTRIBUTING.md#ビルドと試験)）。

```sh
pipx run reuse==6.3.0 lint
```

Rust と Gradle のビルドと試験（`cargo build`・`cargo clippy`・`cargo test`・`./gradlew`）は手元で流さず、PR の CI に任せます。落ちたら、次で読んで直します。

```sh
gh pr checks <PR の番号> -R 4rtofl/Gasho.Android
gh run view <run の ID> -R 4rtofl/Gasho.Android --log-failed
```

試す前にマージされたくないときは、Draft の PR（`gh pr create --draft`）で CI を回します。sub PR の自動マージは Draft を対象にしませんが、CI の `pull_request` は Draft でも走ります。手元でビルドするのは、利用者が頼んだときと、GitHub Actions が使えないときだけです。

## 著作権とライセンスの表示

全てのファイルに、[REUSE](https://reuse.software/) の形で著作権とライセンスを書きます。CI の `fmt` が `reuse lint` で確かめ、表示の無いファイルがあると落ちます。

- ファイルを足したら、先頭に表示を入れます: `pipx run reuse==6.3.0 annotate --copyright 4rtofl --year <今年> --license MPL-2.0 <ファイル>`
- コメントを書けないファイル（JSON・lock ファイルなど）は、`REUSE.toml` に書きます
- 第三者が作ったものを入れるときは、元の著作者とライセンスで書き、そのライセンスの本文を `LICENSES/` に置きます（`pipx run reuse==6.3.0 download <SPDX の ID>`）
