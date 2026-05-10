import { describe, expect, it } from "vitest";
import {
  CART_UPDATED_EVENT,
  createCartUpdatedDetail,
  dispatchCartUpdated,
  isCartUpdatedDetail,
  subscribeCartUpdated
} from "./cartEvents";

describe("cart event contract", () => {
  it("normalizes cart update payloads", () => {
    expect(createCartUpdatedDetail({ itemCount: "2", total: "79.5" })).toEqual({
      itemCount: 2,
      total: 79.5,
      source: "cart"
    });
  });

  it("validates cart update detail shape", () => {
    expect(isCartUpdatedDetail({ itemCount: 1, total: 49, source: "cart" })).toBe(true);
    expect(isCartUpdatedDetail({ itemCount: -1, total: 49, source: "cart" })).toBe(false);
    expect(isCartUpdatedDetail({ itemCount: 1, total: Number.NaN, source: "cart" })).toBe(false);
  });

  it("dispatches and subscribes through an event target", () => {
    const target = new EventTarget();
    const events = [];
    const unsubscribe = subscribeCartUpdated((detail) => events.push(detail), target);

    dispatchCartUpdated({ itemCount: 3, total: 157 }, target);
    target.dispatchEvent(new CustomEvent(CART_UPDATED_EVENT, { detail: { broken: true } }));
    unsubscribe();
    dispatchCartUpdated({ itemCount: 4, total: 200 }, target);

    expect(events).toEqual([{ itemCount: 3, total: 157, source: "cart" }]);
  });
});
