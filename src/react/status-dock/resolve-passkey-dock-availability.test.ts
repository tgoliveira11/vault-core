import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../browser.js", async (importOriginal) => ({
  ...await importOriginal<typeof import("../../browser.js")>(),
  isPrfExtensionHeuristicallyAvailable: vi.fn(() => true),
}));

import { isPrfExtensionHeuristicallyAvailable } from "../../browser.js";
import { resolveVaultDockPasskeyAvailability } from "./resolve-passkey-dock-availability.js";

describe("resolveVaultDockPasskeyAvailability", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("returns no envelope when passkey PRF is not configured", () => {
    expect(resolveVaultDockPasskeyAvailability({ configured: true })).toEqual({
      hasEnvelope: false,
      showPasskey: false,
      prfExplicitlyUnsupported: false,
    });
  });

  it("hides passkey when device binding is inactive on this browser", () => {
    vi.mocked(isPrfExtensionHeuristicallyAvailable).mockReturnValue(true);
    expect(
      resolveVaultDockPasskeyAvailability({
        configured: true,
        hasPasskeyPrfEnvelope: true,
        passkeyUnlockAvailableOnThisDevice: false,
      })
    ).toEqual({
      hasEnvelope: true,
      showPasskey: false,
      prfExplicitlyUnsupported: false,
    });
  });

  it("hides passkey when PRF is unsupported in the browser", () => {
    vi.mocked(isPrfExtensionHeuristicallyAvailable).mockReturnValue(false);
    expect(
      resolveVaultDockPasskeyAvailability({
        configured: true,
        hasPasskeyPrfEnvelope: true,
        passkeyUnlockAvailableOnThisBrowser: true,
      })
    ).toEqual({
      hasEnvelope: true,
      showPasskey: false,
      prfExplicitlyUnsupported: true,
    });
  });

  it("shows passkey when envelope exists and PRF is supported", () => {
    vi.mocked(isPrfExtensionHeuristicallyAvailable).mockReturnValue(true);
    expect(
      resolveVaultDockPasskeyAvailability({
        configured: true,
        hasPasskeyPrfEnvelope: true,
        passkeyUnlockAvailableOnThisBrowser: true,
      })
    ).toEqual({
      hasEnvelope: true,
      showPasskey: true,
      prfExplicitlyUnsupported: false,
    });
  });

  it("shows passkey when device binding is active", () => {
    vi.mocked(isPrfExtensionHeuristicallyAvailable).mockReturnValue(true);
    expect(
      resolveVaultDockPasskeyAvailability({
        configured: true,
        hasPasskeyPrfEnvelope: true,
        passkeyUnlockAvailableOnThisDevice: true,
      })
    ).toEqual({
      hasEnvelope: true,
      showPasskey: true,
      prfExplicitlyUnsupported: false,
    });
  });

  it("keeps the PRF gate when passkeyUnlockRequiresBrowserPrf is true", () => {
    vi.mocked(isPrfExtensionHeuristicallyAvailable).mockReturnValue(false);
    expect(
      resolveVaultDockPasskeyAvailability({
        configured: true,
        hasPasskeyPrfEnvelope: true,
        passkeyUnlockAvailableOnThisBrowser: true,
        passkeyUnlockRequiresBrowserPrf: true,
      })
    ).toEqual({
      hasEnvelope: true,
      showPasskey: false,
      prfExplicitlyUnsupported: true,
    });

    vi.mocked(isPrfExtensionHeuristicallyAvailable).mockReturnValue(true);
    expect(
      resolveVaultDockPasskeyAvailability({
        configured: true,
        hasPasskeyPrfEnvelope: true,
        passkeyUnlockAvailableOnThisBrowser: true,
        passkeyUnlockRequiresBrowserPrf: true,
      })
    ).toEqual({
      hasEnvelope: true,
      showPasskey: true,
      prfExplicitlyUnsupported: false,
    });
  });

  it("skips the PRF gate when passkeyUnlockRequiresBrowserPrf is false", () => {
    vi.mocked(isPrfExtensionHeuristicallyAvailable).mockReturnValue(false);
    vi.mocked(isPrfExtensionHeuristicallyAvailable).mockClear();
    vi.stubGlobal("PublicKeyCredential", class {});
    vi.stubGlobal("navigator", { credentials: { get: vi.fn() } });
    expect(
      resolveVaultDockPasskeyAvailability({
        configured: true,
        hasPasskeyPrfEnvelope: true,
        passkeyUnlockAvailableOnThisBrowser: true,
        passkeyUnlockRequiresBrowserPrf: false,
      })
    ).toEqual({
      hasEnvelope: true,
      showPasskey: true,
      prfExplicitlyUnsupported: false,
    });
    expect(isPrfExtensionHeuristicallyAvailable).not.toHaveBeenCalled();
  });

  it("hides portable unlock when a credential request cannot be started", () => {
    vi.stubGlobal("PublicKeyCredential", class {});
    vi.stubGlobal("navigator", { credentials: {} });
    expect(resolveVaultDockPasskeyAvailability({
      configured: true,
      hasPasskeyPrfEnvelope: true,
      passkeyUnlockAvailableOnThisBrowser: true,
      passkeyUnlockRequiresBrowserPrf: false,
    })).toMatchObject({ showPasskey: false, prfExplicitlyUnsupported: false });
  });

  it("still requires an active binding when the PRF gate is skipped", () => {
    vi.mocked(isPrfExtensionHeuristicallyAvailable).mockReturnValue(false);
    expect(
      resolveVaultDockPasskeyAvailability({
        configured: true,
        hasPasskeyPrfEnvelope: true,
        passkeyUnlockRequiresBrowserPrf: false,
      })
    ).toEqual({
      hasEnvelope: true,
      showPasskey: false,
      prfExplicitlyUnsupported: false,
    });
  });

  it("still requires an envelope when the PRF gate is skipped", () => {
    vi.mocked(isPrfExtensionHeuristicallyAvailable).mockReturnValue(false);
    expect(
      resolveVaultDockPasskeyAvailability({
        configured: true,
        passkeyUnlockAvailableOnThisBrowser: true,
        passkeyUnlockRequiresBrowserPrf: false,
      })
    ).toEqual({
      hasEnvelope: false,
      showPasskey: false,
      prfExplicitlyUnsupported: false,
    });
  });
});
