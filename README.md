[![version](https://img.shields.io/badge/version-1.51.7-blue)](projects/app/manifest.json)
[![Chrome Web Store](https://img.shields.io/chrome-web-store/v/kllhfalcincleolgoepnailfjendigdh?logo=google-chrome&logoColor=white&label=Chrome%20Web%20Store)](https://chrome.google.com/webstore/detail/kllhfalcincleolgoepnailfjendigdh)
[![License](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![Privacy: Local by default](https://img.shields.io/badge/Privacy-Local%20by%20default-brightgreen)](https://masanori-satake.github.io/QuickLog-Solo/projects/web/privacy.html)

# <img src="shared/assets/icon.svg" alt="" width="32" style="vertical-align: middle; margin-right: 8px;"> QuickLog-Solo - 1-Sec Local Task Logger & Time Tracker

<p align="center">
  <strong>Language / 言語:</strong> <a href="#english">English</a> | <a href="#japanese">日本語</a>
</p>

---

<a id="english"></a>

## English

> **Log in 1 second, summarize in 1 second.** A minimalist, privacy-first side-panel task logger and time tracker designed for maximum productivity without compromising data security.

Store listing copy (canonical): [store-listing/](store-listing/README.md) (Chrome / Edge)

### Overview

Context switching and complex time-tracking tools disrupt daily focus and introduce unnecessary friction. **QuickLog-Solo** solves this by delivering an ultra-fast, lightweight Chrome extension that stays right in your browser side panel. Track tasks in a single click, boost your daily productivity, and keep your activity records 100% private with local-first storage.

It is designed for engineers who find work logging burdensome yet are strict about tool transparency and security, and for everyone who values privacy. See [AGENTS.md](AGENTS.md) for the design philosophy and principles. The display language is Japanese or English: Japanese browsers get Japanese, and every other browser language falls back to English.

### Key Features

- **⚡ 1-Sec Task Logger & Time Tracker (`time-tracker`, `task-logger`):** Click any category to start logging instantly. Previous tasks are automatically closed and transitioned seamlessly so you can focus on work.
- **🔌 Chrome Extension Side Panel (`chrome-extension`):** Runs directly in the Chrome / Edge side panel, keeping your task logger accessible without cluttering your tabs or desktop.
- **🔒 100% Privacy-First & Local-First (`privacy-first`, `local-first`):** All records stay strictly on your device inside browser IndexedDB by default. Zero third-party external servers, zero telemetry, and zero tracking.
- **🚀 Maximize Productivity & Daily Summary (`productivity`):** One-click daily report copy and tag-based aggregation across projects to streamline daily standups and work log submissions.
- **🎨 Visual Healing Animations:** Over 20 retro LCD dot-matrix canvas animations that visually represent passing time and reduce daily stress.
- **⏰ Smart Alarms & Auto-Pause:** Set scheduled alarms with custom actions (start, pause, complete) to prevent unrecorded overtime. A confirmation mode waits until you press the acknowledgement button, and by default logging ends at 23:59 so you do not forget to stop and the next day starts clean.
- **📁 Local File Backup & Device Sync (Beta):** Securely export backups to a designated local folder via File System Access API or enable optional Device Sync (`chrome.storage.sync`).

<a id="en-privacy"></a>

### 🔒 Privacy & Security

Data security and user privacy are foundational principles of QuickLog-Solo:

- **100% Local Execution (Default):** All task logs and user data remain stored strictly in your browser's local IndexedDB. No automatic data transmission or cloud storage is ever performed.
- **Opt-in Communication Only (User-Initiated):**
  - **Device Sync (Chrome Sync):** Only when explicitly enabled by the user, `chrome.storage.sync` synchronizes settings, categories, alarms, current task state, deletion info, and recent history (up to 50 records) across your Chrome-synced devices.
  - **PWA Settings Transfer (Temporary Encrypted Relay):** Opening the settings transfer accordion in non-PWA views transmits end-to-end encrypted settings, categories, and alarms via Pusher (`https://*.pusher.com` and `wss://*.pusher.com`). The payload is encrypted on-device using AES-GCM 256-bit with a 3-minute expiration; no data is ever permanently stored on relay servers, and decryption by third parties or relays is technically impossible.
- **Zero Data Collection & Zero Telemetry:** Absolutely no user telemetry, analytics (e.g., Google Analytics), cookies, or tracking scripts are included or used. Zero data is collected or harvested for any purpose.
- **Pure Vanilla JS & Open Source Transparency:** Built without external runtime frameworks or third-party runtime dependencies. The entire codebase is fully open-source and transparently auditable by anyone.
- **Continuous Security Auditing:** Automatically scanned and verified using Google OSV-Scanner and strict dependency policies in CI workflows.

### Chromebook & Offline Environment Friendly

QuickLog-Solo is optimized for seamless performance across Windows, macOS, ChromeOS / Chromebooks, and air-gapped network environments.

- **Offline Capability:** Works without an internet connection. The selected Google Font is fetched from Google Fonts when online; offline, a local system font is used instead.
- **Responsive Layout Options:** Adjust display height (Normal, Compact, Mini) and category grid rows (2x8, 2x4) to fit compact Chromebook screens or large desktop displays.
- **Minimal Resource Footprint:** Lightweight Vanilla JS engine ensures smooth execution even on entry-level devices.
- **Strict Security & Minimal Permissions:** Runs with only the minimum permissions needed for work logging and requests no unnecessary extra permissions, so it fits organizational management policies (such as Chrome Enterprise) with confidence.

### Installation

#### 🚀 Stable Release (Chrome Web Store) - Recommended

For automatic updates and easy installation, get QuickLog-Solo directly from the Chrome Web Store:

[![Available in the Chrome Web Store](shared/assets/badges/chrome-web-store-badge-en.png)](https://chrome.google.com/webstore/detail/kllhfalcincleolgoepnailfjendigdh)

#### 🛠️ Developer Release (Zip)

To try the latest unreleased features:

1. Download the release package (`QuickLog-Solo-v1.51.7.zip`) from the [GitHub Releases](https://github.com/masanori-satake/QuickLog-Solo/releases) page and extract it.
2. Open your browser's extensions page (`chrome://extensions` or `edge://extensions`).
3. Enable **Developer mode**.
4. Click **Load unpacked** and select the extracted directory.

### Usage Guide

- **Start Task:** Click a category button to begin tracking immediately.
- **Pause / Resume:** Click **Pause** during interruptions and click again to resume the previous task.
- **Complete Task:** Click **Finish** to conclude the active log.
- **Reports & Summaries:** Copy daily reports or tag-based summaries to your clipboard via the header icons (📋, 📊).
- **CSV Import / Export:** Export or restore full log history under Settings (⚙️) > **General**.
- **Maintenance:** Under Settings (⚙️) > **Maintenance**, you can delete logs in bulk and reset categories and settings. Use it when something goes wrong or when you want a clean environment.

### Data Storage Location and Risks

- **Where data is stored:** All recorded data is stored in **IndexedDB** inside your browser (and in your local file system when you run a backup). If Device Sync is enabled, some settings and recent history (up to 50 records) are also kept via `chrome.storage.sync`.
- **Risk of loss:** Data may be deleted unexpectedly when you clear browsing history or cache, or due to browser behaviour.
- **Recommendation:** To protect important records, run a backup regularly from the **Backup** tab in Settings.

### Customization

- **Theme:** Switch between light mode and dark mode.
- **Accent colors:** Choose from 14 color variations for each category.
- **Fonts:** Choose from several fonts suited to Japanese and English display.
- **Background animations:** Over 20 LCD dot-matrix style animations are included.

### Related Projects

- **[Category Editor](https://masanori-satake.github.io/QuickLog-Solo/projects/category-editor/):** Web-based manager to edit and organize category items on a wide screen.
- **[Alarm Editor](https://masanori-satake.github.io/QuickLog-Solo/projects/alarm-editor/):** Visual editor for advanced alarms and business day schedules.
- **[Animation Maker](https://masanori-satake.github.io/QuickLog-Solo/projects/animation-maker/):** No-code editor to upload custom GIFs and generate dot-matrix canvas animations.
- **[QL-Animation Studio (Beta)](https://masanori-satake.github.io/QuickLog-Solo/projects/studio/):** Interactive environment to create and test custom background animations.

### Developer Information

For technical details such as setting up the development environment, directory structure, and how to run tests, see [docs/README_DEV.md](docs/README_DEV.md).

### Disclaimer

This software is a personal open-source project provided **"AS IS"** without warranty of any kind.
The developer shall not be liable for any damages (including data loss, work interruption, or PC problems arising from using this tool or its documentation).
Use at your own risk, as per the MIT License.

---

<a id="japanese"></a>

## 日本語

### QuickLog-Solo - 1秒で作業記録できるローカル完結型タイムトラッカー

> **1秒で記録、1秒で集計。** データの安全を損なわずに作業効率を高める、ミニマリスト向け・プライバシー重視のサイドパネル型作業記録ツールです。

ストア掲載文の正本: [store-listing/](store-listing/README.md)（Chrome / Edge）

### 概要

作業の切り替えや複雑な時間記録ツールは、日々の集中を乱し、余計な手間を生みます。**QuickLog-Solo** は、ブラウザのサイドパネルに常駐する、とても速くて軽い Chrome 拡張機能でこの問題を解消します。ワンクリックで作業を記録でき、毎日の生産性を高めながら、記録はローカル保存を基本として完全に手元に守られます。

業務記録を負担に感じる一方で、ツールの透明性や安全性に厳しい技術者や、プライバシーを重視するすべての人のために設計されています。設計思想や行動指針については [AGENTS.md](AGENTS.md) をご覧ください。表示言語は日本語と英語のみで、ブラウザ言語が日本語なら日本語、それ以外は英語で表示されます。

### 主な機能

- **⚡ 1秒で記録、1秒で集計:** カテゴリをクリックするだけで、すぐに記録が始まります。前の作業は自動で終了して次へつながるので、作業に集中できます。
- **🔌 ブラウザのサイドパネルで動作:** Chrome / Edge のサイドパネルでそのまま使えるので、タブやデスクトップを散らかさず、いつでも記録できます。
- **🔒 プライバシーとローカル保存を最優先:** 記録は既定ですべて端末内の IndexedDB に保存されます。第三者の外部サーバー、テレメトリ、トラッキングは一切ありません。
- **🚀 日報と集計をワンクリックで:** 日報のコピーや、タグによるプロジェクト横断の集計がワンクリックででき、朝会や作業報告の手間を減らします。
- **🎨 癒やしのアニメーション:** 20種類以上のレトロな LCD ドットマトリクス風アニメーションが、時間の流れを目に見える形で表し、日々のストレスを和らげます。
- **⏰ アラームと自動一時停止:** 指定した時刻に開始・一時停止・終了の動作を設定でき、記録の止め忘れを防ぎます。了解ボタンが押されるまで実行を待つ「確認モード」も備えています。また、既定では 23:59 に終了する設定が有効になっており、止め忘れを防いで翌日の記録をきれいに始められます。
- **📁 ローカルファイルへのバックアップと端末間同期（β版）:** File System Access API を使って指定したローカルフォルダへ安全にバックアップしたり、任意の端末間同期（`chrome.storage.sync`）を有効にしたりできます。

<a id="ja-privacy"></a>

### 🔒 プライバシーとセキュリティ

データの安全とユーザーのプライバシーは、QuickLog-Solo の基本方針です。

- **完全ローカル動作（既定）:** 作業ログやユーザーデータは、すべてブラウザ内の IndexedDB にのみ保存されます。外部への自動送信やクラウド保存は一切行いません。
- **ユーザーが望んだ場合のみ行う通信:**
  - **端末間同期（Chrome Sync）:** ユーザーが明示的に有効にした場合にのみ、`chrome.storage.sync` が設定、カテゴリ、アラーム、現在の作業状態、削除情報、直近の履歴（最大50件）を、Chrome で同期された端末の間で同期します。
  - **PWA への設定引き継ぎ（一時的な暗号化中継）:** PWA 以外の画面で設定引き継ぎのアコーディオンを開いた場合にのみ、エンドツーエンドで暗号化された設定、カテゴリ、アラームが Pusher（`https://*.pusher.com`、`wss://*.pusher.com`）を中継して送られます。データは端末上で AES-GCM 256-bit により暗号化され、有効期限は3分です。中継サーバーにデータが永続保存されることはなく、第三者や中継側が復号することは技術的に不可能です。
- **データ収集・テレメトリなし:** テレメトリ、アクセス解析（Google Analytics など）、Cookie、トラッキングスクリプトは一切含まれていません。いかなる目的でも、データを収集することはありません。
- **Pure Vanilla JS とオープンソースの透明性:** 外部の実行時フレームワークや第三者の実行時ライブラリを使わずに作られています。コードはすべて公開されており、誰でも内容を確認できます。
- **継続的なセキュリティ監査:** CI ワークフローで Google OSV-Scanner と厳格な依存関係ポリシーによる自動検査を行っています。

### Chromebook とオフライン環境への対応

QuickLog-Solo は、Windows、macOS、ChromeOS / Chromebook、そしてネットワークから切り離された環境でも快適に動作するよう最適化されています。

- **オフライン対応:** インターネット接続なしで動作します。選択したGoogleフォントはオンライン時にGoogle Fontsから取得し、オフライン時はローカルのシステムフォントで代替表示します。
- **選べるレイアウト:** 表示の高さ（通常 / コンパクト / ミニ）やカテゴリ一覧のグリッド段数（2列×8段 / 2列×4段）を調整でき、小さな Chromebook の画面から大きなデスクトップ画面まで合わせられます。
- **軽い動作:** 軽量な Vanilla JS エンジンにより、入門クラスの端末でも滑らかに動作します。
- **厳格なセキュリティと最小権限:** 作業記録に必要な最小限の権限のみで動作し、不要な追加権限を要求しないため、組織の管理ポリシー（Chrome Enterprise など）にも安心して適合・運用できます。

### インストール

#### 🚀 安定版（Chrome ウェブストア）- 推奨

自動更新と簡単なインストールのため、Chrome ウェブストアから直接入手してください。

[![Chrome ウェブストアで入手](shared/assets/badges/chrome-web-store-badge-ja.png)](https://chrome.google.com/webstore/detail/kllhfalcincleolgoepnailfjendigdh)

#### 🛠️ 開発版（Zip）

未公開の最新機能を試す場合:

1. [GitHub Releases](https://github.com/masanori-satake/QuickLog-Solo/releases) ページからリリースパッケージ（`QuickLog-Solo-v1.51.7.zip`）をダウンロードし、解凍します。
2. ブラウザの拡張機能ページ（`chrome://extensions` または `edge://extensions`）を開きます。
3. **デベロッパーモード**をオンにします。
4. **「パッケージ化されていない拡張機能を読み込む」**をクリックし、解凍したフォルダを指定します。

### 使い方

- **作業開始:** カテゴリボタンをクリックすると、すぐに計測が始まります。
- **一時停止 / 再開:** 割り込みのときは**一時停止**をクリックし、もう一度クリックすると前の作業を再開します。
- **作業終了:** **終了**をクリックすると、現在の記録を完了します。
- **日報・集計:** ヘッダーのアイコン（📋、📊）から、日報やタグ別の集計をクリップボードにコピーできます。
- **CSV のインポート / エクスポート:** 設定（⚙️）の**一般**タブから、履歴全体をエクスポートしたり復元したりできます。
- **メンテナンス:** 設定（⚙️）の**メンテナンス**タブから、ログの一括削除や、カテゴリ・設定の初期化（リセット）ができます。不具合が起きたときや、環境をきれいにしたいときに使います。

### データの保存場所とリスク

- **データの保存先:** 記録されたデータは、すべてブラウザ内の **IndexedDB** に保存されます（バックアップを実行した際には、ローカルファイルシステムにも保存されます）。端末間同期を有効にした場合は、一部の設定や直近の履歴（最大50件）が `chrome.storage.sync` 経由でも保持されます。
- **消失リスク:** ブラウザの閲覧履歴の消去やキャッシュクリア、またはブラウザ自体の仕様により、データが予期せず削除される可能性があります。
- **推奨事項:** 大切な記録を守るため、設定の**バックアップ**タブから定期的にバックアップを実行することを強くおすすめします。

### カスタマイズ

- **テーマ:** ライトモード / ダークモードを切り替えられます。
- **アクセントカラー:** カテゴリごとに14色のカラーバリエーションから選べます。
- **フォント:** 日本語と英語の表示に合った複数のフォントから選べます。
- **背景アニメーション:** 20種類以上の LCD ドットマトリクス風アニメーションを搭載しています。

### 関連プロジェクト

- **[業務カテゴリ・エディタ (Category Editor)](https://masanori-satake.github.io/QuickLog-Solo/projects/category-editor/):** 広い画面でカテゴリの詳細編集や並び替えを効率的に行える、ウェブベースのエディタです。
- **[アラーム・エディタ (Alarm Editor)](https://masanori-satake.github.io/QuickLog-Solo/projects/alarm-editor/):** 高度なアラーム設定や稼働日設定を視覚的に管理できるエディタです。
- **[アニメーション・メーカー (Animation Maker)](https://masanori-satake.github.io/QuickLog-Solo/projects/animation-maker/):** プログラミング不要で、GIF 画像をアップロードするだけで誰でも直感的に自分だけのカスタムアニメーションを作成・追加できるエディタです。
- **[QL-Animation Studio (β版)](https://masanori-satake.github.io/QuickLog-Solo/projects/studio/):** ブラウザ上でオリジナルの背景アニメーションを作成・テストできる開発環境です。

### 開発者向け情報

開発環境の構築、ディレクトリ構成、テスト方法などの技術的な詳細は [docs/README_DEV.md](docs/README_DEV.md) をご覧ください。

### 免責事項

本ソフトウェアは、個人によって開発されたオープンソース・プロジェクトであり、**無保証 (AS IS)** です。
利用に際して生じたいかなる損害（データの消失、業務の中断、PCの不具合など、本ツールやドキュメントを利用したことによるすべての損害）について、開発者は一切の責任を負いません。
MIT ライセンスの規定に基づき、「現状のまま」提供されるものとします。自己責任でご利用ください。
