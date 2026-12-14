# Portable passkey vault unlock through a trusted broker

This is the recommended passkey architecture for a user who must register one synced WebAuthn
credential once and unlock the same vault on every device where that credential authenticates.
Legacy PRF envelopes remain supported for existing ciphertext, but WebAuthn PRF is not a portable
cross-device key contract: a synced credential may return missing or different PRF output depending
on the provider, platform, and ceremony.

## Security boundary

The broker is a separate trusted service. It holds a random Portable Unlock Key (PUK) encrypted
under an application-specific broker KEK and stores the UVK only as a `vault-core` AES-GCM envelope.
The PUK is not the UVK, but possession of the PUK plus the encrypted UVK envelope can restore the
UVK. This model is therefore **not zero-knowledge against compromise of the running broker plus its
database and KEK**. It trades that explicit, auditable server trust for deterministic cross-device
passkey unlock.

The consuming application server remains unable to decrypt the vault:

- account authentication verifies WebAuthn and emits a short-lived, single-use broker grant;
- the grant uses a pairwise random broker subject, never email or a direct user ID;
- unlock grants bind the action, credential, envelope, expiry, nonce, UV result, and RFC 7638
  thumbprint of a browser-generated ephemeral P-256 key;
- the browser calls the broker directly over TLS;
- the broker seals the PUK to that non-extractable, one-use browser key;
- the browser restores a non-extractable UVK and zeroes its PUK byte buffer;
- the application verifies and consumes the broker's signed completion receipt before updating its
  local enable/revoke state.

Account login and vault unlock stay separate authorization domains. Reusing one credential is
allowed, but a login result alone must never install a UVK or mint an unlock grant. Complete the
account session, including 2FA, and then authorize the distinct vault action.

## Package boundary

`vault-core` owns only browser and crypto primitives:

- random 32-byte PUK generation;
- HKDF-SHA-256 domain separation into AES-GCM and AES-KW keys;
- UVK envelope creation and strict AAD/profile validation;
- random opaque AAD scope generation with no account identifier;
- non-extractable, one-use ephemeral P-256 session and RFC 7638 thumbprint;
- broker response validation, PUK unsealing, PUK zeroing, and typed unlock results.

The app, account-auth package, and broker own WebAuthn verification, grants, completion receipts,
CORS, TLS, database persistence, KEK custody/rotation, replay prevention, rate limits, audit,
availability, UI, and migrations. None of those responsibilities belongs in `vault-core`.

## Enrollment

```ts
import {
  generatePortableVaultOpaqueAadScope,
  type VaultCryptoProfile,
} from "@tgoliveira/vault-core";
import {
  createPortableVaultBrokerEnrollmentPackageWithSessionCache,
  serializePortableVaultBrokerEnrollmentPackage,
  type VaultSessionOperation,
} from "@tgoliveira/vault-core/browser";

declare const vaultKey: CryptoKey;
declare const brokerEnrollmentGrant: string;
declare const brokerUrl: string;
declare const profile: VaultCryptoProfile;
declare const operation: VaultSessionOperation;

const opaqueScope = generatePortableVaultOpaqueAadScope();
const enrollment = await createPortableVaultBrokerEnrollmentPackageWithSessionCache({
  vaultKey,
  opaqueScope,
  profile,
  operation,
});

try {
  const response = await fetch(`${brokerUrl}/api/v1/envelopes/enroll`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${brokerEnrollmentGrant}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(serializePortableVaultBrokerEnrollmentPackage(enrollment)),
  });
  if (!response.ok) throw new Error("Portable vault enrollment failed");
  // Verify the signed completion receipt server-side before persisting enabled state.
  // Persist opaqueScope with the returned broker envelope ID; neither value is an identity.
} finally {
  enrollment.dispose();
}
```

Send the PUK directly from the browser to the trusted broker. Never proxy it through the application
server, store it in browser storage, log it, add it to analytics, or retain the serialized request.
The cache-aware helper is the required enrollment API for an already-open vault: it re-wraps the
inner key material retained only in the current owner-scoped browser session, so a non-extractable
UVK is never exported and the user does not have to enter a password or recovery phrase again. The
lower-level `createPortableVaultBrokerEnrollmentPackage()` remains appropriate only for the first
envelope created immediately with a fresh extractable `createUserVaultKey()` result.

## Unlock

```ts
import type {
  PortableVaultOpaqueAadScope,
  VaultCryptoProfile,
} from "@tgoliveira/vault-core";
import {
  createPortableVaultBrokerUnlockSession,
  unlockPortableVaultBrokerResponse,
  type VaultSessionOperation,
} from "@tgoliveira/vault-core/browser";

declare const brokerEnvelopeId: string;
declare const brokerUrl: string;
declare const expectedOpaqueScope: PortableVaultOpaqueAadScope;
declare const profile: VaultCryptoProfile;
declare const operation: VaultSessionOperation;
declare function verifyAndConsumeBrokerReceipt(receipt: string): Promise<void>;
declare function requestVerifiedUnlockGrant(input: {
  brokerEnvelopeId: string;
  ephemeralKeyThumbprint: string;
}): Promise<string>;

const session = await createPortableVaultBrokerUnlockSession();
const grant = await requestVerifiedUnlockGrant({
  brokerEnvelopeId,
  ephemeralKeyThumbprint: session.thumbprint,
});
const response = await fetch(`${brokerUrl}/api/v1/envelopes/unlock`, {
  method: "POST",
  headers: {
    authorization: `Bearer ${grant}`,
    "content-type": "application/json",
  },
  body: JSON.stringify({ envelopeId: brokerEnvelopeId, ephemeralPublicJwk: session.publicJwk }),
});

const result = await unlockPortableVaultBrokerResponse({
  response: await response.json(),
  session,
  expectedOpaqueScope,
  profile,
  operation,
  verifyAndConsumeCompletionReceipt: verifyAndConsumeBrokerReceipt,
});

if (result.status !== "unlocked") {
  throw new Error(`Portable vault unlock failed: ${result.status}`);
}
// Receipt verification and cache commit have succeeded. Only now install result.vaultKey through
// the owner-scoped vault session lifecycle.
```

Passing the current `operation` requires `verifyAndConsumeCompletionReceipt`. The core invokes that
consumer-owned callback after local unwrap but before committing the memory-only re-wrap cache or
returning an unlocked result. Receipt rejection returns `completion_receipt_rejected` and zeroes the
pending inner material. A successful commit permits later portable enrollment while the same vault
session remains open. Lock, logout, account change, or cache mismatch clears that material; stale
operations cannot read or mutate it.

Do not retry with the same ephemeral session. Create a new key and obtain a new grant for every
attempt. A malformed response, PUK unseal failure, or UVK unwrap failure must leave the vault locked.

## Hybrid portable unlock profile

The legacy profile stays the default for existing deployments. A coordinated
client can opt into `createPortableVaultBrokerUnlockSession({ keyAgreement:
"p256-ml-kem-768" })` after validating support in its browser fleet. This profile
requires native WebCrypto ML-KEM-768 with `raw-public` key support and
`decapsulateBits`. Both private keys are one-use and non-extractable. An
unsupported runtime or a v1 response to a hybrid session fails closed.

For the Secure Auth options request send `ephemeralPublicKeyJwk: session.publicJwk`
and `mlKemPublicKey: session.mlKemPublicKey`. The broker request sends the same
two keys using `ephemeralPublicJwk` and `mlKemPublicKey`. The ML-KEM value is
canonical unpadded base64url of 1184 raw public-key bytes. The existing signed
`epk_thumbprint` becomes base64url SHA-256 of the UTF-8 JSON array
`["vault-broker:unlock-key:v2", rfc7638P256Thumbprint, mlKemPublicKey]`.
Secure Auth binds it to the existing single-use operation. The broker verifies
it before consuming the grant. Signature configuration is independent of the
key agreement, so an existing ML-DSA-65 policy stays in force.

The v2 seal uses the ordered 32-byte P-256 and 32-byte ML-KEM secrets as HKDF
input, with a fresh random salt. Its HKDF info and AES-GCM AAD use the SHA-256 digest of a
UTF-8 JSON array containing the v2 domain, suite identifier, broker operation
context, grant-bound thumbprint, broker public point coordinates, and the
canonical 1088-byte ML-KEM ciphertext. The suite is
`P256-MLKEM768-HKDF-SHA256-A256GCM`. This is an application protocol, not a
TLS handshake. Stored vault envelopes, enrollment, and receipt verification
retain their current formats.

Deploy supporting broker and Secure Auth versions before enabling a client.
After validating the browser and recovery flows, enable `requireHybridUnlock`
for that app in the broker to reject classical unlock requests. Never catch a
hybrid error and retry with classical key agreement. Retain password/recovery
access on browsers without native ML-KEM. Independent crypto review and a
browser compatibility run are required before any production enablement.

## Vault status dock

Portable broker unlock runs no local WebAuthn PRF ceremony, so the dock's browser PRF heuristic
must not gate it. When the active passkey unlock method is the broker flow, set
`passkeyUnlockRequiresBrowserPrf: false` on the `VaultServerStatusSnapshot` passed to
`VaultStatusDock`:

```ts
import type { VaultServerStatusSnapshot } from "@tgoliveira/vault-core/react";

declare const portablePasskeyActive: boolean;

const serverStatus: VaultServerStatusSnapshot = {
  configured: true,
  hasPasskeyPrfEnvelope: true,
  passkeyUnlockAvailableOnThisBrowser: true,
  passkeyUnlockRequiresBrowserPrf: !portablePasskeyActive,
};
```

The field flows into `VaultDockQuickUnlock` and the dock footer link automatically. Without it,
browsers that fail the PRF heuristic (notably iOS/iPadOS below 18) hide a working portable unlock
behind "Passkey unlock is unavailable in this browser." Keep the field omitted or `true` for legacy
`passkey_prf` unlock, which does depend on browser PRF. The passkey envelope and bound-browser
gates apply in both cases. The portable flow still requires browser WebAuthn to obtain its grant.

## Legacy PRF migration

Do not claim that one PRF variant is portable across providers or devices. Existing `passkey_prf`
records remain decryptable and the APIs remain exported for migration and compatibility. New
portable enrollments use the broker flow. Migrate only after password/recovery or an already-unlocked
session proves access to the same UVK; validate the new broker envelope locally before retiring a
legacy variant.
