# Sentinel's Journal - Critical Security Learnings

## 2026-04-03 - CSPRNG Fallback in Secure & Non-Secure Browsing Contexts

**Vulnerability:** `crypto.randomUUID` is restricted to secure contexts (HTTPS/localhost). In non-secure contexts or older engines, relying solely on `Math.random()` for fallback UUID generation produces predictable identifiers susceptible to collision or enumeration.
**Learning:** `crypto.getRandomValues()` is often available even when `crypto.randomUUID` is not supported.
**Prevention:** Implement a layered fallback mechanism in `generateUUID()`: try `crypto.randomUUID()` first, then `crypto.getRandomValues()` with explicit RFC 4122 v4 bit manipulation, and only use `Math.random()` as a final resort.

## 2026-04-18 - Replacing Math.random PRNG in Core Client Identifiers

**Vulnerability:** Client IDs (`SETTING_KEY_CLIENT_ID`) and page break internal IDs used `Math.random().toString(36)`, resulting in weakly generated identifiers for session synchronization and conflict resolution.
**Learning:** Legacy initialization routines may inadvertently rely on basic `Math.random()` string concatenations even when a CSPRNG utility (`generateUUID()`) is readily available in the module.
**Prevention:** Always search database initialization and entity creation routines for legacy `Math.random()` patterns and enforce the use of CSPRNG-backed UUID generators.

## 2026-04-20 - Enforcing CSPRNG UUID Generation Across Subprojects & Backup/Restore

**Vulnerability:** Page break entity IDs in `backup.js`, `restore.js`, and `category-editor/js/ui.js` still relied on `Math.random().toString(36)`, creating predictable internal category keys during backup validation, restoration, and UI creation.
**Learning:** Secondary subprojects and backup/restore handlers can retain legacy `Math.random()` patterns even after core database initialization is updated to CSPRNG.
**Prevention:** Periodically audit all entity ID creation sites across subprojects and backup/restore handlers to ensure full migration to CSPRNG `generateUUID()`.

## 2026-05-10 - Eliminating Modulo Bias in CSPRNG PIN Generation for Key Derivation

**Vulnerability:** `generate6DigitPin()` computed `Uint32Array` values modulo 1,000,000, creating modulo bias where lower PIN ranges (000000-967295) had a slightly higher probability (~0.023%) of selection when deriving AES-GCM encryption keys.
**Learning:** Applying simple modulo arithmetic on fixed-width Uint32 integers introduces non-uniform probability distribution across numeric ranges that do not cleanly divide 2^32.
**Prevention:** Always use rejection sampling (e.g. discarding values >= 4,294,000,000) when mapping CSPRNG Uint32 random numbers into numeric ranges.

## 2026-05-18 - Decoupling CSPRNG getRandomValues from SubtleCrypto Requirements

**Vulnerability:** `generate6DigitPin()` relied on `getCrypto()`, which returned `null` whenever `crypto.subtle` was undefined. In non-secure HTTP browsing contexts (where SubtleCrypto is omitted by browsers), this caused PIN generation to fall back to insecure `Math.random()`.
**Learning:** WebCrypto `crypto.subtle` is restricted to secure origins (HTTPS/localhost), whereas `crypto.getRandomValues()` remains available in non-secure HTTP contexts. Requiring `.subtle` when only `.getRandomValues()` is needed unnecessarily downgrades CSPRNG security to PRNG.
**Prevention:** Separate WebCrypto checks: query `crypto.getRandomValues()` directly on the `Crypto` instance (`globalThis.crypto || window.crypto || self.crypto || crypto`) without requiring `crypto.subtle` unless subtle operations (e.g., HMAC, key derivation) are actually needed.

## 2026-05-25 - Guarding WebSocket Input Parsing Against Denial of Service (DoS)

**Vulnerability:** Uncaught `JSON.parse` operations on raw WebSocket `event.data` and stringified `message.data` payloads in `fetchSettingsFromPusher()` caused listener exceptions, immediately closing the WebSocket connection upon receiving malformed or corrupted JSON frames.
**Learning:** Network input parsed over WebSockets or event listeners must be individually wrapped in try-catch blocks and validated for type/structure before processing.
**Prevention:** Wrap each parsing boundary (`JSON.parse(event.data)` and nested `JSON.parse(message.data)`) in isolated try-catch blocks to safely log and discard malformed frames without breaking active event loops or terminating long-lived WebSocket connections.

## 2026-06-01 - Bypassing PIN TTL Expiration via Future-Dated Timestamps

**Vulnerability:** In PIN settings synchronization, timestamp expiration checked only `now - createdAt > PIN_EXPIRATION_MS`. Replaying or crafting a payload with a future timestamp (`createdAt > now`) caused `now - createdAt` to be negative, bypassing the 3-minute TTL expiration check completely.
**Learning:** Time-based expiration checks that only evaluate lower bounds (`now - t > maxAge`) are vulnerable to clock manipulation or future-dated timestamps if upper bounds (`t - now > maxClockSkew`) are omitted.
**Prevention:** Always validate time boundaries bi-directionally by checking both TTL upper limits and maximum allowed future clock skew (`maxClockSkew`), alongside strict numeric type validation on timestamps.

## 2026-06-05 - Eliminating Weak PRNG Fallbacks in Transfer IDs and PIN Generation

**Vulnerability:** In environments where `crypto.getRandomValues()` was absent, `generateTransferId()` and `generate6DigitPin()` in `shared/js/pusher_sync.js` fell back to `Math.random()`, producing predictable session transfer tokens and PIN codes susceptible to brute force or enumeration.
**Learning:** Fallback execution paths in cryptographic utility functions can silently downgrade security to `Math.random()` PRNG if CSPRNG UUID generators are not referenced across all fallback branches.
**Prevention:** Always enforce CSPRNG-backed fallback generators (such as `generateUUID()`) across secondary utility functions and eliminate `Math.random()` in security-sensitive token generation routines.

## 2026-10-31 - Mitigating CSV/TSV Formula Injection (CSV Injection)

**Vulnerability:** In `escapeCsv` and `escapeTsv`, user-controlled field values (such as task category names) starting with formula triggers (`=`, `+`, `-`, `@`, `\t`, `\r`) were exported without prefix sanitization, allowing spreadsheet software (Excel, LibreOffice) to execute them as formulas when opening the generated report.
**Learning:** Traditional CSV escaping routines only focus on syntax delimiter characters (commas, quotes, newlines) and omit formula execution semantics enforced by client spreadsheet applications.
**Prevention:** Prefix formula trigger characters (`/^[=+\-@\t\r]/`) with a single quote `'` in both CSV and TSV escaping functions prior to standard quoting and delimiter handling.
