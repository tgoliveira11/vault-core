# Changelog

All notable changes to this project are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/spec/v2.0.0.html). Breaking public API changes require a
major version; compatible corrections should retain explicit deprecation and migration paths.

## [Unreleased]

## [1.9.1] - 2026-12-15

- Preserve hybrid portable vault unlock on browsers without native ML-KEM-768.

## [1.9.0] - 2026-12-14

- Add an opt-in, non-extractable P-256 and ML-KEM-768 hybrid profile for portable broker unlock.

### Added

- `VaultServerStatusSnapshot.passkeyUnlockRequiresBrowserPrf` (optional). Set it to `false` when
  passkey unlock does not run a local WebAuthn PRF ceremony — for example broker-based portable
  passkey unlock — so `resolveVaultDockPasskeyAvailability`, `VaultDockQuickUnlock`, and the
  `VaultStatusDock` footer link stop hiding passkey unlock behind the browser PRF heuristic.
  Browsers without PRF (notably iOS/iPadOS below 18) previously showed "Passkey unlock is
  unavailable in this browser" for an unlock that works. The passkey envelope and bound-browser
  gates still apply, and the portable flow still requires browser WebAuthn. Omitting the field, or setting it to `true`, keeps the
  previous behavior exactly.

## [1.8.1] - 2026-07-29

### Fixed

- Portable broker enrollment can now re-wrap the owner-scoped, memory-only inner vault-key
  material after password, recovery, legacy passkey, or portable broker unlock. Consumers can
  enroll an already-open non-extractable UVK without exporting it or asking the user to unlock the
  vault again. Portable broker unlock can repopulate that cache when given the current session
  operation and a consumer-owned completion-receipt verifier. Cache commit occurs only after receipt
  verification; rejection zeroes pending material and returns a typed result. Ordinary unwrap and
  all failure paths now zero decrypted inner material; stale operations and cache mismatches fail
  closed.

## [1.8.0] - 2026-07-29

### Added

- Portable passkey broker client primitives: random 32-byte PUK generation, pairwise opaque AAD
  scope, HKDF-domain-separated AES-GCM/AES-KW UVK envelopes, non-extractable one-use P-256 browser
  sessions with RFC 7638 thumbprints, strict broker response schemas, authenticated PUK unsealing,
  zeroing, and typed client unlock results.

### Deprecated

- Passkey PRF envelopes remain fully supported for existing records but are no longer documented as
  a reliable cross-device portability architecture. Synced WebAuthn credentials do not guarantee
  stable PRF output across providers, platforms, devices, or ceremonies. New portable integrations
  should use the explicitly trusted broker contract.

### Security

- Documented the portable broker's explicit trust boundary: the application server never receives
  PUK/UVK material, unlock grants bind a fresh ephemeral key, and apps must verify a signed broker
  completion receipt before changing local state. The broker is not zero-knowledge against combined
  runtime, KEK, and database compromise.
- `assertNoVaultPlaintextFields()` now rejects `puk` and `portableUnlockKey` fields on application
  routes; direct browser-to-broker enrollment is the only permitted PUK transport.

### Fixed

- Passkey PRF authentication preparation, including the server-salt hydration helper used during
  account login, now replaces conflicting PRF inputs with one canonical `prf.eval.first` salt on
  every browser and requires user verification. This prevents
  `evalByCredential`, secondary salts, or weaker server defaults from changing vault-key derivation
  between enrollment confirmation, login-assisted unlock, dedicated unlock, and synced devices.

## [1.7.0] - 2026-07-29

### Added

- `buildPasskeyPrfAuthenticationExtensionsJson()` lets an account-auth server compose the public,
  user-scoped PRF salt into its first WebAuthn login options response. The browser hydrates that
  JSON input with the existing vault unlock preparation helper, while PRF output remains local.

## [1.6.1] - 2026-07-28

### Fixed

- Passkey PRF enrollment now always requires one exact post-registration authentication ceremony
  before creating the first durable vault envelope. Registration can still confirm PRF capability,
  but its `create()` output is no longer treated as authoritative for later `get()` unlocks.

### Security

- Prevented consumers from persisting registration-derived PRF output as the only envelope variant.
  Some browser/provider implementations can return a different PRF output during subsequent
  authentication even for the same credential, browser, provider, and device. The owned
  registration snapshot is zeroed and the typed result now requires exact-credential authentication.
  Consumer guidance now forbids registration verification from authorizing durable envelope
  persistence; that single-use proof must follow verified authentication.

## [1.6.0] - 2026-07-28

### Added

- `resolvePasskeyUnlockPlan()` separates explicit passkey use from bound-browser quick unlock. The
  explicit plan defaults to the authenticated user's credential allow-list without requiring a
  binding; quick unlock requires a valid binding and returns exact credential/variant routing.
- `createPasskeyPrfEnvelopeAfterIndependentAuthorization()` creates an additional PRF envelope only
  after locally reopening a password or recovery-phrase envelope. It returns the non-extractable UVK
  and new envelope without persistence, replacement, revocation, or PRF serialization.
- `prepareVaultPasskeyPrfRegistrationOptions()` and
  `resolvePasskeyPrfEnrollmentAfterRegistration()` make passkey enrollment a single WebAuthn
  ceremony when creation returns PRF output, with a typed authentication fallback when it does not.
- Emergency/duress mode is now an explicit, admin-overridable feature flag
  (`VAULT_EMERGENCY_MODE_ENABLED` / `emergencyModeEnabled`) that defaults to disabled.
- Added a cross-package passkey interoperability contract for optional account-login and vault-PRF
  credential reuse while keeping authorization, challenges, 2FA, counters, and lifecycle separate.

### Changed

- `VaultUnlockPanel` now enables explicit passkey unlock whenever an envelope, preliminary PRF
  capability, ready WebAuthn options, and callback exist. Browser binding remains required only for
  status-dock quick unlock. Full-page `autoStartPasskey` now requires a separate
  `quickPasskeyPlan` plus `onQuickUnlockPasskey`; the explicit callback is never auto-started.
- PRF-derived Web Crypto imports now use an owned 32-byte snapshot and zero it after import. Newly
  created compatibility-variant metadata is bounded, JSON-only, and rejected when it contains
  forbidden plaintext fields. Runtime unlock planning now rejects malformed intents and truthy
  non-booleans.
- Emergency status and long-press handlers are ignored unless explicitly enabled. Dock passkey
  auto-start is immediate by default and retains the 2 s duress window only after opt-in.
- Removed completed extraction/issue-planning documents and the redundant release redirect; current
  and historical migration docs are now separated in the documentation index.

### Security

- Candidate `no_match` repair now has a package-owned high-level path that cannot accept a binding or
  another passkey as authorization. Consumers must append its envelope as a new variant and must not
  overwrite known-good variants.
- Full-page auto-start cannot accidentally run the explicit allow-list callback. Emergency/duress
  candidate no-match remains locked and must fall back to package password/recovery routing; variant
  repair is deferred until a confirmed normal primary context.
- `legacyVaultKeyUnlock: false` now rejects missing/null vault-key AAD context before normalization,
  matching the profile contract and preventing a disabled compatibility fallback from remaining open.

## [1.5.1] - 2026-07-27

### Fixed

- `useVaultAutoLockPreference(adminResolvedMinutes, { sessionLease })` now re-arms an owner-scoped
  session only with the current `VaultSessionLease`. Explicit `null` safely configures preferences
  without scheduling while locked/bootstrap has no lease, and stale leases never renew a replacement
  session timer. Omitting the option preserves legacy non-owner-scoped behavior.

## [1.5.0] - 2026-07-27

### Added

- Browser account/session operation ownership: `beginVaultSessionOperation(ownerId)`,
  `clearVaultSessionOwner()`, opaque `VaultSessionOperation`, current-operation guards, and typed
  `VaultSessionOperationCancelledError` for stale or unscoped mutations.
- `beginVaultSessionUnlock`, owner+epoch+role+non-extractable-key `VaultSessionLease`,
  `captureVaultSessionLease`, lease current guards, and key-free `getVaultSessionSnapshot` for
  post-unlock saves/hydration and explicit timer renewal.
- Migration guide: [`docs/MIGRATING_SESSION_OWNERSHIP_FROM_1_4_0.md`](docs/MIGRATING_SESSION_OWNERSHIP_FROM_1_4_0.md).

### Changed

- `unlockVaultSession`, emergency routing/hydration/exit, vault deletion, inner-key cache population,
  and session-cache passkey envelope creation accept an optional operation token. After a consumer
  opts into ownership mode, those mutations fail closed without the current token. Consumers that
  never opt in retain the 1.4.0 behavior.
- `unlockVaultSession` returns the committed lease in owner-scoped mode. `touchVaultSession`, activity
  guards, React session provider/hook, and `VaultStatusDock` accept that lease; renewal fails closed
  without it after ownership opt-in.

### Security

- Owner changes and every lock invalidate older async work. Stale password/recovery/passkey unlock,
  setup finalization, cache population/mismatch clear, emergency callback completion, and deletion
  completion can no longer overwrite or clear a newer owner's package-managed browser vault state.

## [1.4.0] - 2026-07-27

### Added

- `useVaultAutoLockPreference(adminResolvedMinutes, options?)` accepts an explicit
  `initialUserMinutes` server snapshot and returns `hydrationStatus: "checking" | "ready"` so SSR
  consumers can render the resolved preference without a post-hydration replacement.

### Fixed

- `useVaultAutoLockPreference()` no longer reads `localStorage` during render. When no explicit
  initial preference is supplied, browser storage hydration is deferred to an effect with identical
  server and first-client output.

## [1.3.0] - 2026-07-26

### Added

- Portable passkey state schemas/types for one logical WebAuthn credential with zero-or-many opaque
  browser bindings and one-or-more PRF envelope variants: `vaultPasskeyCredentialMetadataSchema`,
  `vaultPasskeyBindingMetadataSchema`, `vaultPasskeyEnvelopeVariantSchema`, and
  `vaultPasskeyCredentialStateSchema`. Metadata supports stored transports, SimpleWebAuthn-compatible
  device type, backup eligibility/state, opaque variant IDs, and an optional binding-selected variant.
- Fail-closed credential selection: `scopeAuthenticationOptionsToCredential()`,
  `selectAuthenticationCredentials()`, `PasskeyCredentialSelection`, and
  `PasskeyCredentialScopeError` with deterministic failure codes.
- Typed PRF capability via `resolvePasskeyPrfCapability()` (`unavailable`, `heuristic`, registration-
  confirmed, authentication-confirmed, or incompatible) without returning PRF material.
  Authentication confirmation requires the verified credential ID.
- `sanitizeWebAuthnResponseForServer()` on the browser entry removes the complete PRF client-extension
  result from registration/authentication JSON without mutating the browser-owned response.
- Bounded local candidate unwrap via `unlockWithPasskeyPrfEnvelopeCandidates()` (maximum 5 variants),
  returning matched opaque variant ID + non-extractable UVK or typed no-match/malformed/crypto states.
- Explicit transport policies through `applyVaultUnlockTransportPolicy()`: preserve stored transports
  (default), platform-only, discoverable, or the versioned Apple-mobile compatibility workaround.
- `unlockVaultWithPasskeyCandidateRouting()` on the browser entry preserves emergency/decoy target,
  session role, and callback behavior while selecting among envelope variants.
- `VaultPasskeyBindingStore`, `VaultPasskeyBindingTarget`, `parsePasskeyBindingId()`,
  `resolvePasskeyUnlockAvailable()`, and `passkeyUnlockAvailableOnThisBrowser` terminology.
- Migration guide: [`docs/MIGRATING_PASSKEYS_FROM_1_2_0.md`](docs/MIGRATING_PASSKEYS_FROM_1_2_0.md).

### Changed

- **Security behavior change:** credential scoping now fails closed for missing, mismatched, duplicate,
  or malformed `allowCredentials`. Empty/absent allow-lists require an explicit discoverable flow.
- `prepareVaultUnlockAuthenticationOptions()` and `prepareVaultPasskeyPrfAuthenticationOptions()`
  preserve stored transports by default; Apple `internal` pinning is opt-in.
- `resolvePasskeyUnlockAvailableOnDevice()` now returns `false` when binding availability is omitted.
  Explicit “use an existing passkey” discovery/rebinding remains a separate consumer flow.
- Legacy vault-key AAD routing now accepts missing/null contexts by default and explicit non-canonical
  strings only through `VaultCryptoProfile.legacyVaultKeyAadContexts`; arbitrary contexts fail closed.

### Deprecated

- `scopeAuthenticationOptionsToDevice()` (use credential terminology), `parseDeviceBindingId()`
  (binding IDs are opaque), `VaultDeviceBindingStore`, `resolvePasskeyUnlockAvailableOnDevice()`,
  `preferPlatformTransportsForVaultUnlock()`, and `isPrfExtensionSupported()` (heuristic-only name).

### Security

- Candidate unwrap validates one verified credential, candidate count, runtime envelope schema, unique
  variant IDs, expected AAD scope/profile (with only missing/null or explicitly allowlisted legacy
  contexts), and bounded
  ciphertext before crypto work. It has no
  persistence, revocation, cache, or session side effects and never serializes PRF bytes/hashes.
- Recovery-authorized consumers can add a compatibility variant without overwriting a known-good
  envelope; authorization and persistence remain application-owned.

## [1.2.0] - 2026-07-06

### Added

- **Emergency / duress mode** — cryptographic decoy vault with session pinning, constant-time duress
  sequence detection, emergency-aware unlock routing, and recovery-gated exit.
- Core: `vaultDecoyRecordSchema`, `vaultSetupWithDecoySchema`, `vaultEmergencyServerMetadataSchema`,
  `containsDuressSequence()`, `createDecoyVaultSetup()`, `resolveVaultUnlockTarget()`,
  `decryptVaultPayloadForSession()`, `DuressPasswordMissingSequenceError`, `VaultEmergencyDecryptError`.
- Browser: `VaultSessionMode`, `getVaultSessionMode()`, `isVaultEmergencyMode()`,
  `enterVaultEmergencyMode()`, `unlockVaultWithPasswordRouting()`, `unlockVaultWithPasskeyRouting()`,
  `exitEmergencyMode()`, `hydrateVaultEmergencyModeFromServer()`.
- React: `useLongPressDuressSignal`, `VaultServerStatusSnapshot` emergency fields,
  `emergency_locked` / `emergency_unlocked` client status, dock long-press + 2 s passkey auto-start delay.
- Testing: `assertVaultSessionMode`, `createPrimaryDecoyVaultFixture`, honey/primary sentinels.
- Rate limit action key: `emergency_exit`.
- Consumer-demo: decoy enrollment, emergency exit flow, honey templates, hydration wiring.
- Docs: [`docs/INTEGRATING_EMERGENCY_DURESS_MODE.md`](docs/INTEGRATING_EMERGENCY_DURESS_MODE.md) —
  phased consumer integration guide (enrollment, routing, dock, exit, testing).

### Security

- Primary `encryptedBlob` decrypt is refused while emergency mode is active.
- Exit emergency mode requires primary recovery phrase (optional consumer-validated email OTP).

## [1.1.2] - 2026-07-05

### Added

- `registerVaultLockCleanup()` on `@tgoliveira/vault-core/browser` — sync app cleanup handlers on `lockVaultSession()`.
- `useOnVaultLocked()` and `VaultSensitiveRegion` on `@tgoliveira/vault-core/react` — unmount sensitive UI and register lock cleanup from components.
- `VaultProtectedGate` `lockedContentStrategy` (`"overlay"` default | `"unmount"`) and optional `lockedFallback`.
- `assertNoVaultPlaintextInDocument()` and `scanDocumentForVaultPlaintextSentinels()` on `@tgoliveira/vault-core/testing` for post-lock DOM checks.

### Changed

- Inner-key material cache zeroes cached `Uint8Array` bytes on `clearVaultInnerKeyMaterialCache()`.
- Documentation: lock hygiene requirements in `CONSUMER_SECURITY_REQUIREMENTS.md`, `IMPLEMENTATION_GUIDE.md` §12, and `ADOPTING_VAULT_CORE_1_1_0.md` §6.1.

## [1.1.1] - 2026-07-04

### Added

- Consumer adoption guide for 1.1.0: `docs/ADOPTING_VAULT_CORE_1_1_0.md` (package vs app responsibilities, phased duplicate removal, dock wiring).
- `prepareVaultPasskeyPrfAuthenticationOptions` on `@tgoliveira/vault-core/browser` — composed PRF authentication prep for unlock, enable, disable, and re-wrap ceremonies (optional secure-auth JSON preparer injection).
- Documentation: PRF ceremony prep applies to all PRF-gated `navigator.credentials.get` flows, not only vault unlock (`IMPLEMENTATION_GUIDE.md` §9, `ADOPTING_VAULT_CORE_1_1_0.md` §3.d, troubleshooting §8).

### Changed

- **Docs:** multi-device passkey binding is **required** for production integrations — `docs/ADOPTING_VAULT_CORE_1_1_0.md` §3; `docs/examples/device-binding/README.md` expanded with binding store pseudocode.

## [1.1.0] - 2026-07-03

### Added

- Public vault-key envelope helpers on `@tgoliveira/vault-core`: `assertInnerVaultKeyBlobMatchesVaultKey`, `extractInnerVaultKeyBlob`, `rewrapInnerVaultKeyMaterialForDerivedKeys`, `rewrapInnerVaultKeyMaterialForPrfOutput`, `rewrapEncryptedVaultKeyForDerivedKeys`, `wrapUserVaultKeyWithPrfOutput`, `unwrapUserVaultKeyWithPrfOutput`, and `WrapUserVaultKeyOptions` for rotation, KDF upgrade, and passkey re-wrap without deep `dist/crypto/*` imports.
- `extractPasskeyPrfOutput(results, options?)` with Safari-aware `evalByCredential` preference, type coercion (ArrayBuffer, views, base64url, number arrays), and `prfBytesForAes256Import` helper.
- `createPasskeyPrfEnvelope(..., options?: WrapUserVaultKeyOptions)` forwards inner-blob options for non-extractable session UVKs.
- `createPasskeyPrfEnvelopeWithSessionCache()` and browser `VaultInnerKeyMaterialCache` (memory-only, cleared on `lockVaultSession` / `lockVaultSessionManually`) for passkey enroll after password, recovery, or passkey unlock.
- Portable passkey device binding helpers and dock `passkeyUnlockAvailableOnThisDevice` flag.
- Browser helpers: `cacheVaultInnerKeyMaterialAfterPasswordUnlock`, `cacheVaultInnerKeyMaterialAfterRecoveryUnlock`, `cacheVaultInnerKeyMaterialFromPasskeyUnlock`.
- `normalizeEnvelopeAadContext(payload, profile)` injects missing `aad.context` on `vault_key` envelopes before passkey unwrap.
- Legacy `vault_key` multi-AAD unlock (`isLegacyVaultKeyEnvelope`, `unwrapVaultKeyWithLegacyAadFallback`, profile `legacyVaultKeyUnlock`) with migration guide in `docs/MIGRATION_LEGACY_VAULT_KEY.md`.
- Browser WebAuthn unlock ceremony helpers: `prepareWebAuthnPrfExtensions`, `alignPrfExtensionsForCredential`, `preferPlatformTransportsForVaultUnlock`, `prepareVaultUnlockAuthenticationOptions`, `isAppleMobileUserAgent`, and `resolveVaultUnlockUserAgent` for iOS PRF `eval` parity and Apple mobile internal transport pinning.
- iOS PRF gate: `isPrfExtensionSupported({ userAgent?, minAppleMobileMajorVersion? })`, `parseAppleMobileOsMajorVersion`, `DEFAULT_APPLE_MOBILE_PRF_MIN_MAJOR_VERSION` (18). Apple mobile iOS/iPadOS below 18 no longer reports PRF support.
- `classifyPasskeyCryptoError(error)` and `getDefaultPasskeyCryptoErrorMessage(kind, locale?)` for passkey unwrap/re-wrap crypto failures (`PasskeyCryptoFailureKind`: `prf_mismatch`, `rewrap_requires_unlock`, `decrypt_failed`, `unknown`). Complements dock-oriented `classifyPasskeyUnlockFailure`.

### Changed

- **Minor behavior change:** `isPrfExtensionSupported()` returns `false` on iPhone/iPad/iPod with iOS major version &lt; 18 even when `getClientExtensionResults` exists. Pass an explicit `userAgent` in tests and SSR.

## [1.0.1] - 2026-07-02

### Fixed

- Publish workflow merges release metadata via an automated PR instead of pushing directly to `main` (compatible with classic branch protection without bypass actors).
- **Vault status dock passkey unlock:** user cancellation no longer redirects to the full unlock page by default; passkey auto-start runs synchronously from dock expand (not `useEffect`) when `passkeyOptionsReady` and `passkeyReady`; Strict Mode remount dedupe via sessionStorage TTL.

### Added

- `classifyPasskeyUnlockFailure()` and `PasskeyUnlockFailureKind` exported from `@tgoliveira/vault-core/react` for dock/passkey failure routing.
- `VaultDockQuickUnlock`: `passkeyOptionsReady`, `onPasskeyUnlockCancelled`, `bindAutoStartPasskey`.
- `VaultStatusDock`: `onPasskeyUnlockCancelled`, `shouldRedirectOnPasskeyUnlockFailure`; `renderQuickUnlock` context adds `bindAutoStartPasskey`, `onPasskeyUnlockCancelled`, `autoStartConsumed`.

### Changed

- **Breaking:** `redirectOnPasskeyUnlockFailure` default is now `["redirect_to_full_unlock"]` (was `true` redirecting on all failures including user cancel). Pass `true` to redirect on every failure except cancellation, or `false` to disable.

## [1.0.0] - 2026-07-01

### Security

- `assertInnerVaultKeyBlobMatchesVaultKey()` validates reused `innerVaultKeyBlob` material during envelope wrap.
- `decodeBoundedBase64Url()` and `VaultPayloadSizeError` bound IV/ciphertext size before AES-GCM decrypt.
- `getVaultAutoLockMinutes()` clamps resolved values to the admin ceiling (1–1440 minutes).
- `unlockVaultSession()` rejects extractable UVKs via `assertUserVaultKeyNonExtractable()`.
- `deleteVaultAfterAuthorization()` documents caller authorization requirements and emits a one-time browser warning.
- CI **`verify:public-exports`** guard fails when public entry points export `setSessionVaultKey`.

### Changed

- `unlockVaultSession()` is now async (non-extractable key assertion).
- Encrypted payload schema enforces maximum base64url lengths on `iv` and `ciphertext`.
- `rotateRecoveryPhrase()` reuses a single recovery KDF salt when re-wrapping inner vault-key material (fixes envelope consistency when inner blob validation is enforced).
- Consumer demo: production CSP uses per-request nonces (no `unsafe-inline` on scripts); recovery KDF upgrade is rate-limited with `recovery_phrase` action.

### Added

- `decryptVaultPayloadWithSchema()` and `VaultPayloadValidationError` for runtime Zod validation of decrypted vault JSON.
- `scripts/verify-public-exports.mjs` — public export guard (included in `npm run validate`).

- Reference PostgreSQL schema for runtime admin config overrides:
  `getVaultAdminConfigOverrideSchemaSql()`, `VAULT_ADMIN_CONFIG_OVERRIDES_TABLE`, and
  `docs/schemas/vault_admin_config_overrides.sql` (for consuming-app migrations).
- Reusable rate-limit primitives exported from `@tgoliveira/vault-core`:
  `createFixedWindowRateLimiter()`, vault unlock failure limiter (`createVaultUnlockRateLimiter()`,
  `assertVaultUnlockAllowed()`, `withVaultUnlockRateLimit()`), and vault HTTP API limiter
  (`createVaultApiRateLimiter()`, `consumeVaultApiRateLimit()`, `buildVaultRateLimitHttpResponse()`).
- `VaultRateLimitError` with `retryAfterMs` and `resetAtMs`.
- `VaultKeyNotExtractableError` when `exportUserVaultKey()` is called on a non-extractable UVK.
- `DEFAULT_RATE_LIMIT_MAX_BUCKETS` (10_000) and optional `maxBuckets` on `createFixedWindowRateLimiter()`.
- `VaultAdminConfig.rateLimit` section and env keys `VAULT_UNLOCK_*` / `VAULT_API_RATE_LIMIT_*`
  (overridable via admin panel).
- Optional `unlockRateLimiter` and `rateLimitScopeKey` props on `VaultUnlockPanel` and
  `VaultDockQuickUnlock`.
- Runtime admin config overrides with resolution priority **admin → env → default**:
  `applyVaultAdminOverrides()`, `validateVaultAdminOverride()`, `VAULT_OVERRIDABLE_CONFIG_KEYS`, and
  `VAULT_CONFIG_KEY_DEFINITIONS`.
- `buildVaultAdminConfigFromEnv()` accepts optional `adminOverrides` for consuming apps that persist
  overrides in a database or other store.
- Editable `VaultAdminConfigPage` when `configApiBase` is set (GET/POST/DELETE `{apiBase}/admin/config`).
- Source badge `admin` on configuration entries overridden at runtime.
- `configApiBase` and `adminOverrides` props on `VaultAdminPageProps`.
- Vault password policy assessment helpers: `assessVaultPassword()`, `validateVaultPasswordAgainstPolicy()`,
  `validateVaultPasswordSetup()`, and related requirement/strength utilities.
- `VaultPasswordField` and `VaultPasswordSetupFields` exported from
  `@tgoliveira/vault-core/react` (strength score, enforcement mode, requirement checklist).
- `VaultPasswordField` awareness props for current-password fields:
  `showRequirements={false}`, `showStrengthWhenEnforcementOff`, `strengthLabelPrefix`, `emptyStrengthHint`.
- `VaultPasswordStrengthFeedback` — read-only strength display for an existing vault password
  (awareness on settings / change-password flows; does not block submit).
- Per-user auto-lock preference: `resolveVaultAutoLockMinutesPreference()`, localStorage helpers on
  `@tgoliveira/vault-core/browser`; `VaultAutoLockPreferenceField`, `useVaultAutoLockPreference` on
  `@tgoliveira/vault-core/react` (slider 1 min … admin max; priority user → admin → env → default).
- Browser vault deletion helpers: `deleteVaultAfterAuthorization()` and
  `deleteVaultWithPasswordAuthorization()` — apps pass a `purgePersistedVault` callback for
  envelope/payload removal; vault-core clears in-memory session state.
- `VaultStatusDock` and `VaultDockQuickUnlock` React components exported from
  `@tgoliveira/vault-core/react` — header-attached vault lock/unlock UI with auto-lock countdown,
  quick unlock slot, collapse preference, and `requestVaultDockExpand()` integration.
- `VaultProtectedGate` React component — blur overlay on vault-protected pages while locked;
  blocks interaction, keeps content mounted, expands the status dock on Enter, and redirects only
  when the vault is not configured.
- `VaultProtectedGate` `overlayClassName` and `overlayBackground` props — customize lock overlay
  appearance via extra classes or the `--vc-vault-lock-overlay-color` CSS variable.
- `VaultLockOverlayExclude` — marks layout chrome (navigation, header) that stays interactive above
  the lock overlay; overlay panels are carved around registered exclusion regions.
- `computeVaultLockOverlayPanels()`, `useVaultLockOverlayPanels()`, and
  `VAULT_LOCK_OVERLAY_EXCLUDE_SELECTOR` for custom layouts.
- `shouldVaultLockOverlayExpandDock()` helper for Enter-key dock expansion guards.
- `VaultUnlockPanel` React component — full-page unlock UI with vault password, recovery phrase, and
  optional passkey unlock (`autoFocusPassword` defaults to `true`; `autoStartPasskey` defaults to
  `false` — passkey requires an explicit click on the full unlock page).
- Return-path helpers: `VAULT_UNLOCK_RETURN_QUERY_PARAM` (`next`), `resolveVaultUnlockReturnPath()`,
  `readVaultUnlockReturnPath()`, `buildVaultUnlockHref()`, and `useVaultUnlockPageNavigation()` for
  post-unlock redirects.
- `vc-vault-unlock-*` styles in `vault-admin.css` for the unlock page panel.
- `suppressVaultActivity()` on `@tgoliveira/vault-core/browser` — prevents dock interactions from
  resetting the inactivity timer; activity guard ignores `[data-vault-dock-ignore-activity]`.
- `vc-status-dock-*` styles in `vault-admin.css` for the status dock.

### Changed

- `createUserVaultKey()` now generates an extractable AES-GCM UVK for the initial AES-KW envelope
  wrap; keys restored via envelope unlock are **non-extractable**. Password, recovery, and passkey
  envelopes wrap the UVK with AES-KW instead of exporting raw key material. Unlock still accepts
  legacy envelopes whose inner payload is exactly 32 raw bytes. Re-wrap paths reuse the inner blob
  so rotation never exports a session UVK.
- `exportUserVaultKey()` throws `VaultKeyNotExtractableError` for non-extractable keys;
  `userVaultKeysEqual()` falls back to an encrypt/decrypt probe when export is unavailable.
- In-memory rate limiters prune expired buckets and evict the oldest bucket when `maxBuckets` is
  exceeded (default 10_000 keys).
- `VaultProtectedGate` lock overlay is rendered as one or more fixed panels that cover the viewport
  except regions marked with `VaultLockOverlayExclude` (for example the app header / navigation).
- `VaultProtectedGate` lock overlay is much heavier (24px blur, ~92% background opacity) so
  underlying page content is barely visible (~5–10%) while locked.
- `VaultStatusDock` locked collapsed handle reserves the same width as the unlocked handle (invisible
  countdown slot and matching label width) so the dock does not resize when the vault locks.
- `VaultStatusDock` keeps the collapsed locked handle visible on the full unlock page (no longer
  hidden when `isFullUnlockPage` matches).
- `VaultStatusDock` defaults `buildUnlockHref` to `buildVaultUnlockHref(unlockPath, returnPath)` when
  the app does not supply a custom builder.
- `VaultDockQuickUnlock` auto-focuses the vault password field, submits on Enter, and auto-starts
  passkey unlock on mount when passkey is primary (`autoFocusPassword` / `autoStartPasskey` default
  to `true`; passkey auto-start is best-effort — browsers may require a recent user gesture).
- `VaultStatusDock` collapses the expanded unlocked panel when auto-lock fires or the session
  becomes locked; locked handle copy is **Vault locked** (was **Vault closed**); `data-vault-state`
  uses `locked` instead of `closed` when the vault is locked.
- Vault auto-lock countdown no longer resets on pointer, keyboard, touch, or focus events by default.
  Only explicit `touchVaultSession()` (the vault status dock **Stay unlocked** action) renews the timer.
  Opt in to activity-based renewal with `registerVaultActivityGuard()` or
  `registerActivityGuard` on `VaultSessionProvider` / `useVaultSession`.
- `registerActivityGuard` on `VaultSessionProvider` and `useVaultSession` now defaults to `false`.
- `listVaultAdminConfigEntries()` accepts optional `adminOverrides` and includes all env-catalog password
  policy fields; each entry exposes `overridable`.
- `VaultAdminEnvSource` now includes `"admin"`.

### Security

- `resolveVaultUnlockReturnPath()` rejects encoded open-redirect bypasses (`/%2F%2F…`), backslashes,
  and scheme-like paths after bounded `decodeURIComponent` normalization.
- `assertNoVaultPlaintextFields()` matches forbidden field names case-insensitively and blocks
  `mnemonic`, `seed`, `seedPhrase`, `passphrase`, `privateKey`, and `secret`.
- `aadContextVault` and `aadContextEnvelope` are no longer overridable via runtime admin panel
  (deploy-time env / profile only).
- [docs/CONSUMER_SECURITY_REQUIREMENTS.md](docs/CONSUMER_SECURITY_REQUIREMENTS.md) — mandatory
  integration checklist for consuming applications and AI agents.

### Changed

- `VaultStatusDock` **Lock now** uses the same subtle button style as **Stay unlocked** in the
  expanded open panel (was a text link).
- Locked quick-unlock panel width matches the open expanded dock (`15rem`) so passkey/password
  actions align with **Stay unlocked**.
- `VaultDockQuickUnlock` unlock and passkey buttons use the same subtle dock action style as
  **Stay unlocked** / **Lock now** in the expanded open panel (was accent primary).
- Dock passkey unlock cancellation or failure redirects to the full unlock page with the current
  return path (`redirectOnPasskeyUnlockFailure`, default `true`; `onNavigateToUnlock` for SPA apps).
- Expanded vault dock stays open for clicks and focus inside the dock region (handle + panel); it
  collapses on outside click or Escape only (handle no longer toggles closed while expanded).

### Fixed

- `VaultStatusDock` expanded panel stays open when interacting with password-manager autofill UI
  (for example Enpass) rendered outside the dock DOM while the vault password field remains focused.
- `VaultStatusDock` **Stay unlocked** label and circular countdown ring now use the active vault
  session auto-lock minutes (`configureVaultSession` / `VaultSessionProvider`) when
  `autoLockMinutes` is omitted, instead of always defaulting to 15 minutes.
- `getVaultAutoLockMinutes()` exported from `@tgoliveira/vault-core/browser` for the resolved
  session timeout.
- `VaultStatusDock` keeps the collapsed locked handle visible while the quick-unlock panel is
  expanded (password / passkey), matching unlocked expanded behavior.
- `VaultStatusDock` keeps the collapsed handle (lock icon and auto-lock countdown) visible while the
  unlocked expanded panel is open, instead of replacing it with the panel alone.

## [0.3.0] - 2026-06-29

### Added

- Vault password rotation via `rotateVaultPassword()` with current-password verification.
- Recovery phrase rotation via `rotateRecoveryPhrase()` authorized by current vault password or passkey PRF.
- Automatic legacy envelope upgrade helpers: `maybeUpgradePasswordEnvelopeAfterUnlock()` and
  `maybeUpgradeRecoveryEnvelopeAfterUnlock()`.
- Canonical crypto policy module (`VAULT_CRYPTO_POLICY`) with `kdf-v2` Argon2id parameters for new envelopes.
- CI guard `npm run verify:crypto-policy` that fails when recommended algorithms or KDF strength regress.
- Vault admin UI exported from `@tgoliveira/vault-core/react` (8 screens: panel, config, env template, crypto policy, profile, session, password policy, security).
- `buildVaultAdminConfigFromEnv()`, `VAULT_ADMIN_ENV_CATALOG`, and `buildVaultEnvLocalTemplate()` for app-owned env mapping.
- `@tgoliveira/vault-core/vault-admin.css` stylesheet for admin pages.

### Changed

- New password and recovery envelopes now use Argon2id `kdf-v2` (`memory: 131072`, `iterations: 4`).
- Legacy `kdf-v1` envelopes (`memory: 65536`, `iterations: 3`) remain decryptable and upgrade on unlock.

### Security

- Documented that `@tgoliveira/vault-core` ships no email/SMTP flows or optional mail integrations.

## [0.2.0] - 2026-06-19

### Added

- Per-file coverage enforcement at 90% for statements, branches, functions, and lines.
- Method-specific Zod schemas for password, recovery phrase, and passkey PRF envelopes.
- Explicit `clear`, `found`, and `unavailable` storage namespace inspection results.
- Automatic browser activity tracking for React session hooks and providers.
- Complete implementation, adoption, security, and release documentation for humans and agents.
- Continuous validation for pull requests and pushes, including the per-file coverage gate.
- Manually dispatched npm publication with changelog-based automatic versioning, provenance, release
  commits, generated Git tags, and GitHub release notes.

### Changed

- **Breaking:** high-level payload decrypt and envelope unlock APIs now require the expected AAD
  scope and crypto profile.
- **Breaking:** direct session-key mutation helpers are no longer exported from the browser entry.
- **Breaking:** recovery word confirmation now requires every expected answer.
- Deprecated boolean storage checks now fail closed when inspection is unavailable.
- The published package now includes the complete `docs` directory and this changelog.

### Security

- Plaintext request guards now inspect nested objects and arrays with cycle protection.
- Persisted Argon2id parameters, salt sizes, and hash length are bounded before derivation.
- High-level decrypt and unlock operations reject AAD belonging to another user, resource, field,
  or application context.
- Envelope schemas reject invalid method and KDF metadata combinations.

## [0.1.1] - 2026-06-18

### Added

- Initial public release of `@tgoliveira/vault-core`.
- AES-GCM payload encryption with canonical AAD.
- Password and BIP39 recovery phrase envelopes using Argon2id.
- Passkey PRF envelope primitives.
- Browser in-memory session and React integration helpers.
- Plaintext rejection and sentinel-based testing utilities.
- LiqSense compatibility fixtures and migration aliases.
