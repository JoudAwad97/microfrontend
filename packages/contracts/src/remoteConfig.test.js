import { describe, expect, it } from "vitest";
import {
  DEFAULT_REMOTE_ENTRY_URLS,
  getRemoteDefinition,
  getRemoteEntries,
  getRemoteEntryUrl
} from "./remoteConfig";

describe("remote config contract", () => {
  it("uses local defaults when env values are absent", () => {
    expect(getRemoteEntryUrl("dashboard", {})).toBe(DEFAULT_REMOTE_ENTRY_URLS.dashboard);
  });

  it("uses env overrides when present", () => {
    expect(
      getRemoteEntryUrl("cart", {
        CART_REMOTE_URL: "https://cdn.example.com/cart/remoteEntry.js"
      })
    ).toBe("https://cdn.example.com/cart/remoteEntry.js");
  });

  it("builds module federation remote definitions", () => {
    expect(
      getRemoteDefinition("profile", {
        PROFILE_REMOTE_URL: "https://cdn.example.com/profile/remoteEntry.js"
      })
    ).toBe("profile@https://cdn.example.com/profile/remoteEntry.js");
  });

  it("lists all remotes for shell UI rendering", () => {
    expect(getRemoteEntries({}).map((entry) => entry.name)).toEqual([
      "dashboard",
      "profile",
      "cart"
    ]);
  });
});
