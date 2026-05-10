import { describe, expect, it } from "vitest";
import { buildDashboardUrl, readDashboardState } from "./dashboardUrlState";

describe("dashboard URL state", () => {
  it("reads defaults when query params are absent", () => {
    expect(readDashboardState("")).toEqual({
      segment: "all",
      view: "revenue"
    });
  });

  it("reads dashboard query params", () => {
    expect(readDashboardState("?segment=enterprise&view=latency")).toEqual({
      segment: "enterprise",
      view: "latency"
    });
  });

  it("falls back when query params are outside the contract", () => {
    expect(readDashboardState("?segment=random&view=unknown")).toEqual({
      segment: "all",
      view: "revenue"
    });
  });

  it("builds a stable query URL", () => {
    expect(
      buildDashboardUrl({
        segment: "growth",
        view: "deploys"
      })
    ).toBe("/?segment=growth&view=deploys");
  });
});
