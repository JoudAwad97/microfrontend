import { describe, expect, it } from "vitest";
import {
  DEFAULT_SHELL_STATE,
  SHELL_STORE_GLOBAL,
  createShellStore,
  ensureWindowShellStore,
  getWindowShellStore
} from "./shellStore";

describe("createShellStore", () => {
  it("publishes the initial state immediately on subscribe", () => {
    const store = createShellStore({
      user: { name: "Joud" },
      theme: "dark",
      featureFlags: { betaCheckout: true }
    });
    const snapshots = [];

    store.subscribe((state) => snapshots.push(state));

    expect(snapshots[0]).toEqual({
      user: { name: "Joud" },
      theme: "dark",
      featureFlags: { betaCheckout: true }
    });
  });

  it("merges top-level patches and feature flag patches", () => {
    const store = createShellStore(DEFAULT_SHELL_STATE);
    const snapshots = [];

    store.subscribe((state) => snapshots.push(state));
    store.update({ theme: "light", featureFlags: { edgeComposition: true } });

    expect(snapshots.at(-1)).toEqual({
      ...DEFAULT_SHELL_STATE,
      theme: "light",
      featureFlags: {
        betaCheckout: true,
        edgeComposition: true
      }
    });
  });

  it("stores and reads a shell store from a window-like target", () => {
    const target = {};
    const store = ensureWindowShellStore(DEFAULT_SHELL_STATE, target);

    expect(target[SHELL_STORE_GLOBAL]).toBe(store);
    expect(getWindowShellStore(target)).toBe(store);
    expect(ensureWindowShellStore(DEFAULT_SHELL_STATE, target)).toBe(store);
  });
});
