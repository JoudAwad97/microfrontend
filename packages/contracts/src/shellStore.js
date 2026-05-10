export const SHELL_STORE_GLOBAL = "__shellStore";

export const DEFAULT_SHELL_STATE = {
  user: {
    name: "Jhon Doe",
    role: "Platform lead",
  },
  theme: "dark",
  featureFlags: {
    betaCheckout: true,
    edgeComposition: false,
  },
};

export function createShellStore(initialState = DEFAULT_SHELL_STATE) {
  let state = {
    ...initialState,
    featureFlags: { ...initialState.featureFlags },
  };
  const subscribers = new Set();

  return {
    get state() {
      return state;
    },

    subscribe(listener) {
      subscribers.add(listener);
      listener(state);

      return () => {
        subscribers.delete(listener);
      };
    },

    update(patch) {
      state = {
        ...state,
        ...patch,
        featureFlags: {
          ...state.featureFlags,
          ...(patch.featureFlags || {}),
        },
      };
      subscribers.forEach((listener) => listener(state));
    },
  };
}

export function getWindowShellStore(target = globalThis.window) {
  return target?.[SHELL_STORE_GLOBAL] || null;
}

export function ensureWindowShellStore(
  initialState = DEFAULT_SHELL_STATE,
  target = globalThis.window,
) {
  if (!target) {
    return createShellStore(initialState);
  }

  if (!target[SHELL_STORE_GLOBAL]) {
    target[SHELL_STORE_GLOBAL] = createShellStore(initialState);
  }

  return target[SHELL_STORE_GLOBAL];
}
