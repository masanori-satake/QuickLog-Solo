# Changelog

## [1.50.8] - 2026-12-08

### English

- Added this changelog as part of the Solo/Duo/Jam consistency pass. Past releases are not backfilled; entries start with this version. The same pass removed the remaining native `confirm()` / `alert()` calls (twelve call sites): error notices in the main app now use the existing toast, the custom-animation delete prompt in the animation maker uses its existing confirmation dialog, and the category editor's delete / delete-selected / clear-all prompts now use the confirmation modal already present in its page. If a confirmation modal is ever missing, the action is treated as cancelled instead of falling back to the browser's native dialog.

### 日本語

- Solo/Duo/Jam シリーズの不統一是正の一環として、この CHANGELOG を新設した。過去の版は遡って書かず、この版から記録を始める。あわせて、残っていたブラウザ標準の `confirm()` / `alert()`（12箇所）を無くした。本体アプリのエラー通知は既存のトースト表示に寄せ、アニメーションメーカーのカスタムアニメーション削除確認は既存の自前確認ダイアログを使い、カテゴリエディタの削除・選択削除・全消去の確認はページ内に既にあった確認モーダルを使うようにした。確認モーダルが無い環境では、ブラウザ標準ダイアログに頼らず、操作を取り消したものとして扱う。
