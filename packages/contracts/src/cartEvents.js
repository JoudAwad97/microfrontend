export const CART_UPDATED_EVENT = "user:cart-updated";

export function createCartUpdatedDetail({ itemCount, total, source = "cart" }) {
  return {
    itemCount: Math.max(0, Number(itemCount) || 0),
    total: Math.max(0, Number(total) || 0),
    source
  };
}

export function isCartUpdatedDetail(detail) {
  return Boolean(
    detail &&
      Number.isFinite(detail.itemCount) &&
      detail.itemCount >= 0 &&
      Number.isFinite(detail.total) &&
      detail.total >= 0 &&
      typeof detail.source === "string"
  );
}

export function dispatchCartUpdated(detail, target = globalThis.window) {
  if (!target || typeof target.dispatchEvent !== "function") {
    return false;
  }

  target.dispatchEvent(
    new CustomEvent(CART_UPDATED_EVENT, {
      detail: createCartUpdatedDetail(detail)
    })
  );
  return true;
}

export function subscribeCartUpdated(listener, target = globalThis.window) {
  if (!target || typeof target.addEventListener !== "function") {
    return () => undefined;
  }

  const handler = (event) => {
    if (isCartUpdatedDetail(event.detail)) {
      listener(event.detail);
    }
  };

  target.addEventListener(CART_UPDATED_EVENT, handler);
  return () => target.removeEventListener(CART_UPDATED_EVENT, handler);
}
