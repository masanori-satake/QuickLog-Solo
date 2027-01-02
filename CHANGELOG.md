# Changelog

## [1.51.8] - 2027-01-02

### English

- Updated the series list in the extension UI to use the renamed display names ActionsBoard-Duo and ServiceRoute-Duo (formerly ActionsBoard-Solo and ServiceRoute-Solo), including aria labels. Link targets are unchanged. No behaviour change; store submission will be bundled with the next release.

### 日本語

- 拡張機能内のシリーズ一覧で、改名後の表示名 ActionsBoard-Duo / ServiceRoute-Duo（旧 ActionsBoard-Solo / ServiceRoute-Solo）を使うよう更新しました（aria-label 含む）。リンク先は変更していません。動作の変更はなく、ストア提出は次回リリースに同梱します。

## [1.51.7] - 2026-12-20

### English

- Removed Noto Sans KR and Noto Sans SC from every font chain and from the Google Fonts allowlist, since the users are Japanese-language only. Saved font settings that still contain those entries are normalised so the chosen font is kept instead of falling back to the default. The settings screen no longer preloads every candidate font; only the selected font is requested from Google Fonts. The README offline wording (English and Japanese) now states this accurately, and the privacy policy Google Fonts clause was narrowed to match.

### 日本語

- 利用者が日本語のみのため、全フォントチェーンとGoogle Fonts許可リストからNoto Sans KRとNoto Sans SCを外しました。保存済みフォント設定に残る旧文字列は正規化し、既定フォントへ巻き戻らず選択が保たれます。設定画面での候補全種の先読みをやめ、選択中のフォントだけをGoogle Fontsへ要求します。READMEのオフライン記述（日英）を実態に合わせて是正し、プライバシーポリシーのGoogle Fonts節も合わせて絞りました。

## [1.51.6] - 2026-12-20

### English

- Added a standalone privacy policy page (`projects/web/privacy.html`, English and Japanese, last updated 2026-12-20) in the series-standard form, and pointed the README privacy badge and the canonical store-listing privacy URL at it. The policy states the actual behaviour verified against the code: IndexedDB storage by default, opt-in device sync via `chrome.storage.sync` (off by default), the encrypted Pusher relay used for settings transfer to the PWA, and Google Fonts requests from the font settings. The older summary on `policy.html`, which did not mention sync, the relay, or fonts, was corrected to match and now refers readers to the new page. No behaviour change, and no store submission for this version; registering the privacy policy URL in the stores is a separate step.

### 日本語

- シリーズ標準の型で、独立したプライバシーポリシーページ（`projects/web/privacy.html`、日英併記、最終更新日2026-12-20）を新設し、READMEのプライバシーバッヂとストア掲載文正本のプライバシーポリシーURLをそちらへ向けました。内容は実コードで裏を取った実態どおりで、標準ではIndexedDB保存、任意の端末間同期（`chrome.storage.sync`、初期OFF）、PWAへの設定移行で使う暗号化されたPusher中継、フォント設定時のGoogle Fonts取得を明記しています。同期・中継・フォントに触れていなかった `policy.html` の旧来の要約も実態に合わせて直し、新ページへの案内を付けました。動作の変更はなく、この版はストアへ提出しません。ストア側へのプライバシーポリシーURL登録は別途行います。

## [1.51.5] - 2026-12-15

### English

- Changed the default store-submission target in the Store Release workflow from Chrome only to both stores, matching the other series repositories. The Chrome-only default was left over from the pilot run and caused 1.51.4 to miss the Edge submission. No behaviour change, and this version is not submitted to the stores until the next release.

### 日本語

- ストア提出ワークフローの提出先既定を Chrome のみから両ストアへ変更し、シリーズの他リポジトリと揃えました。Chrome のみの既定はパイロット実走時の名残で、1.51.4 の Edge 提出漏れの原因でした。動作の変更はなく、この版は次回リリースまでストアへ提出しません。

## [1.51.4] - 2026-12-09

### English

- Reconciled the canonical store listing copy under `store-listing/` against the current Chrome Web Store and Microsoft Edge Add-ons text and recorded the result in the notes of `store-listing/chrome.md` and `store-listing/edge.md`. The short-description difference is the intended privacy-wording standardisation; the detailed description in the canonical copy still differs from the current store text, so the canonical copy is not yet submission-ready copy (a package submission does not overwrite the detailed description). No behaviour change, and no store submission for this version.

### 日本語

- `store-listing/` のストア掲載文正本を Chrome Web Store / Microsoft Edge Add-ons の現行文と照合し、結果を `store-listing/chrome.md`・`edge.md` の注記へ反映しました。短い説明の差異はプライバシー文言の標準化による意図した変更です。詳細説明は正本がストア現行文と異なるため、正本は未だ提出用文ではありません（パッケージ提出では詳細説明は上書きされません）。動作の変更はなく、この版はストアへ提出しません。

## [1.51.3] - 2026-12-09

### English

- Fixed the remaining `lang=` hand-off when launching the linked editors from the extension, which the E2E tests caught. Added the `actions: read` permission to the GitHub Pages deploy workflow so the deploy step can look up the uploaded artifact.

### 日本語

- 拡張機能から連携エディタを開くときに残っていた `lang=` の受け渡しを削除しました（E2Eテストで検出）。GitHub Pagesデプロイワークフローに `actions: read` 権限を追加し、デプロイ手順がアップロード済みアーティファクトを参照できるようにしました。

## [1.51.2] - 2026-12-08

### English

- Rewrote the README so English and Japanese cover the same sections in full (overview, key features, privacy and security, Chromebook and offline use, installation, usage, data storage location and risks, customization, related projects, developer information, disclaimer), and added the standard Language / 言語 switcher. Wording about the display language now states Japanese and English only. No behaviour change.

### 日本語

- README の英語と日本語が同じ節を全文で扱う形に書き直し（概要、主な機能、プライバシーとセキュリティ、Chromebook とオフライン環境、インストール、使い方、データの保存場所とリスク、カスタマイズ、関連プロジェクト、開発者向け情報、免責事項）、シリーズ標準の言語切替（Language / 言語）を追加しました。表示言語の説明は日本語と英語のみに合わせています。動作の変更はありません。

## [1.51.1] - 2026-12-08

### English

- Removed the `lang=` query-parameter hand-off between the extension, the linked editors, and the landing pages. Every surface now decides the display language the same way (Japanese browsers: Japanese, otherwise English), so passing the language along is no longer needed.

### 日本語

- 拡張機能、連携エディタ、紹介ページの間で行っていた `lang=` クエリパラメータでの言語受け渡しを削除しました。すべての画面が同じ判定（日本語ブラウザなら日本語、それ以外は英語）で表示言語を決めるため、受け渡しは不要になりました。

## [1.51.0] - 2026-12-08

### English

- Display language is now Japanese and English only. Japanese browsers get Japanese; every other browser language falls back to English. The manual language switcher and the German, Spanish, French, Portuguese, Korean, and Chinese translations were removed from the extension, the linked editors (alarm, category, animation maker, studio), the PWA, and the landing/guide/policy/transparency pages, to keep maintenance cost down. A stored language value from the old switcher is ignored.

### 日本語

- 表示言語を日本語と英語のみに統一しました。ブラウザ言語が日本語なら日本語、それ以外は英語にフォールバックします。手動の言語切替と、ドイツ語・スペイン語・フランス語・ポルトガル語・韓国語・中国語の翻訳を、拡張機能本体、連携エディタ（アラーム、カテゴリ、アニメーションメーカー、スタジオ）、PWA、紹介・ガイド・ポリシー・透明性ページから削除し、保守コストを抑えます。旧切替で保存された言語設定値は無視されます。

## [1.50.9] - 2026-12-08

### English

- Added the canonical store listing copy under `store-listing/` (Chrome Web Store and Microsoft Edge Add-ons: name, short and detailed descriptions in Japanese and English, category, and privacy declaration notes), and linked to it from the README. The copy was drafted from the README and `_locales` and has not yet been reconciled with the current store text; reconciliation happens at submission time. No extension behavior changes.

### 日本語

- ストア掲載文の正本を `store-listing/` に追加しました（Chrome Web Store / Microsoft Edge Add-ons それぞれの名前・短い説明・詳細説明の日英、カテゴリ、プライバシー関連の申告メモ）。README から正本へのリンクも追加しています。掲載文は README と `_locales` から起こしたもので、ストア側の現行文とは未照合です（照合は提出時に行います）。拡張機能の動作に変更はありません。

## [1.50.8] - 2026-12-08

### English

- Added this changelog as part of the Solo/Duo/Jam consistency pass. Past releases are not backfilled; entries start with this version. The same pass removed the remaining native `confirm()` / `alert()` calls (twelve call sites): error notices in the main app now use the existing toast, the custom-animation delete prompt in the animation maker uses its existing confirmation dialog, and the category editor's delete / delete-selected / clear-all prompts now use the confirmation modal already present in its page. If a confirmation modal is ever missing, the action is treated as cancelled instead of falling back to the browser's native dialog.

### 日本語

- Solo/Duo/Jam シリーズの不統一是正の一環として、この CHANGELOG を新設した。過去の版は遡って書かず、この版から記録を始める。あわせて、残っていたブラウザ標準の `confirm()` / `alert()`（12箇所）を無くした。本体アプリのエラー通知は既存のトースト表示に寄せ、アニメーションメーカーのカスタムアニメーション削除確認は既存の自前確認ダイアログを使い、カテゴリエディタの削除・選択削除・全消去の確認はページ内に既にあった確認モーダルを使うようにした。確認モーダルが無い環境では、ブラウザ標準ダイアログに頼らず、操作を取り消したものとして扱う。
