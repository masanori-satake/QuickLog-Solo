# QuickLog-Solo — Microsoft Edge Add-ons 掲載文（正本）

> 2026-12-09照合済み。短い説明は意図した変更（プライバシー文言の標準化）。詳細説明はストア現行文と異なり、正本は未だ提出用文ではない（パッケージ提出では詳細説明は上書きされない）。差異の要点: ストア現行文にあるレイアウト／Chromebook／オフラインの訴求が正本に無く、公開文の「外部通信ゼロ」は同期（任意・初期OFF）の実態と矛盾する。
> 掲載文を変更するときは、まず本ファイルを更新してからストア側へ反映してください。短い説明は `projects/app/_locales/` の説明文と一致させます。

## 基本情報

- ストア: Microsoft Edge Add-ons
- Edge 製品 ID（Partner Center）: `d73d6929-3d41-4d7c-863f-f73c5ee2fcd1`
- カテゴリ: Productivity（仕事効率化）（ストア側の現行値と未照合。提出時に照合する）
- プライバシーポリシー: `https://masanori-satake.github.io/QuickLog-Solo/projects/web/privacy.html` （`projects/web/privacy.html`）

## 名前

- 日本語: QuickLog-Solo - 1秒で作業記録できるローカル完結型タイムトラッカー
- English: QuickLog-Solo - Local Task Logger & Tracker

## 短い説明（`_locales` と一致）

### 日本語

```text
ブラウザを開いたまま1秒でタスクやアイデアをメモ・記録。社内業務や機密性の高い作業でも安心して使える軽量タイムトラッカー。標準はローカル（同期は任意・初期OFF）。
```

### English

```text
Log tasks in 1 sec in the side panel. Work log - copy daily reports as CSV/TSV. Local by default (sync optional, off by default).
```

## 詳細説明

### 日本語

```text
QuickLog-Solo は、ブラウザのサイドパネルで1秒で作業記録ができる、ローカル完結型のタイムトラッカーです。カテゴリを選ぶだけで即座に計測を開始し、前後のタスクは自動的に連結・終了処理されます。日報や集計データもワンクリックで作成できます。

主な特徴:
・1秒で記録、1秒で集計: 日報形式やタグ別の集計結果をクリップボードにコピーでき、CSV/TSV での出力にも対応します。
・ブラウザ・サイドバー常駐: Chrome / Edge のサイドパネルに対応し、作業を妨げず記録できます。
・タグ別集計: カテゴリにタグを紐付けることで、プロジェクト横断の工数集計を一瞬で行えます。
・アラーム・通知機能: 指定した時刻にメッセージを表示し、作業を自動的に終了・一時停止・開始できます。
・Visual Healing: 20種類以上の LCD ドットマトリクス風アニメーションが、作業中のストレスを軽減する心地よい体験を提供します。
・ローカルファイルバックアップ: 指定したローカルフォルダへのバックアップに対応します（File System Access API）。
・CSV インポート/エクスポートで全履歴の出力と復元ができます。

プライバシー:
・標準では、記録された作業ログや設定データはすべてブラウザ内（IndexedDB）のみに保存されます。外部サーバーへの自動送信やクラウド保存は一切行われません。
・「端末間同期（β）」を明示的に有効にした場合のみ、ブラウザの同期機能（chrome.storage.sync）経由で、設定・カテゴリ・アラーム・現在のタスク状態・削除情報・直近50件の履歴が同一アカウントの端末間に同期されます（初期 OFF）。
・非 PWA 画面で「設定引き継ぎ用コード」を開いた際のみ、端末上でエンドツーエンド暗号化（AES-GCM 256-bit）された設定データが Pusher を中継して一時的に通信されます。有効期限は3分で、サーバー上に永続保存されることはなく、中継サーバーや第三者が復号することはできません。
・テレメトリ、アクセス解析、広告トラッカーは一切含まれていません。
```

### English

```text
QuickLog-Solo is a local-first task logger and time tracker in the browser side panel. Click any category to start logging instantly; previous tasks are automatically closed and transitioned. Daily reports and summaries can be copied in one click.

Key features:
- Log in 1 second, summarize in 1 second: copy daily reports and tag-based summaries to the clipboard, with CSV/TSV export.
- Side panel resident: runs in the Chrome / Edge side panel without cluttering your tabs or desktop.
- Tag-based aggregation: attach tags to categories for instant cross-project totals.
- Alarms and notifications: show a message at a scheduled time and automatically finish, pause, or start work.
- Visual healing animations: over 20 retro LCD dot-matrix animations that represent passing time and reduce stress.
- Local file backup: back up to a designated local folder via the File System Access API.
- CSV import/export for the full log history.

Privacy:
- Local by default: all task logs and settings stay in your browser's IndexedDB. No automatic data transmission or cloud storage is performed.
- Only when device sync (beta) is explicitly enabled does the browser's built-in sync (chrome.storage.sync) synchronize settings, categories, alarms, current task state, deletion info, and recent history (up to 50 records) across devices on the same account. Sync is off by default.
- Only when you open the settings-transfer code in a non-PWA view is end-to-end encrypted settings data (AES-GCM 256-bit, encrypted on-device) relayed temporarily via Pusher, with a 3-minute expiration. It is never permanently stored on relay servers and cannot be decrypted by the relay or third parties.
- No telemetry, analytics, or ad trackers are included.
```

## プライバシー関連の申告メモ

Microsoft Edge Add-ons（Partner Center）のプライバシー関連入力（データ収集の申告・プライバシーポリシー URL 等）へ入力する内容のメモ。

- 唯一の目的（日本語）: ブラウザのサイドパネルで、カテゴリを選ぶだけで作業時間を1秒で記録し、日報や集計をすぐにコピーできるようにすること。
- Single purpose (English): Log work time in one second from the browser side panel by picking a category, and copy daily reports and summaries instantly.
- データ収集の申告: 開発者はユーザーデータを収集しない。標準では作業ログ・設定はブラウザ内 IndexedDB のみに保存される。任意の「端末間同期（β）」（初期 OFF）を有効にした場合のみ、設定・カテゴリ・アラーム・現在のタスク状態・削除情報・直近50件の履歴がブラウザ標準の同期機能 `chrome.storage.sync` 経由で同一アカウントの端末間に保存・同期される。この同期と、下記 Pusher 中継の扱いを申告文に明記する。
- 外部通信（ユーザーが望んだ場合のみ）: 非 PWA 画面で「設定引き継ぎ用コード」のアコーディオンを開いた際のみ、端末上でエンドツーエンド暗号化（AES-GCM 256-bit）された設定・カテゴリ・アラームが Pusher（`https://*.pusher.com` / `wss://*.pusher.com`）を中継して一時的に通信される。有効期限3分、サーバー上に永続保存されず、復号は受信側端末でのみ可能。これ以外の外部通信、テレメトリ、アクセス解析、広告トラッカーはない。
- リモートコード: 使用しない（同梱コードのみで動作）。
- 権限の理由: `sidePanel` はサイドパネル UI の表示のため。`storage` / `unlimitedStorage` は作業ログと設定をブラウザ内に保持するため。`alarms` / `notifications` は設定時刻のアラームと通知のため。`tabs` は PWA 画面を開く・既存タブへ切り替える操作のため（閲覧履歴の収集は行わない）。ホスト権限 `https://*.pusher.com/` は上記・設定引き継ぎの中継通信のためだけに使う。
- プライバシーポリシー URL: `https://masanori-satake.github.io/QuickLog-Solo/projects/web/privacy.html` （`projects/web/privacy.html`）

## 提出時チェック

- [ ] ストア側の現行文（名前・短い説明・詳細説明・カテゴリ）と本ファイルを照合し、差異があればどちらを正とするか決めて本ファイルへ反映した
- [ ] 短い説明が `projects/app/_locales/ja/messages.json` / `en/messages.json` の説明文と一致している
- [ ] プライバシー申告（データ収集・権限の理由・プライバシーポリシー URL）が現行の manifest の権限と一致している
