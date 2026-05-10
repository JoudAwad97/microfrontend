import React, { useEffect, useState } from "react";
import { DEFAULT_SHELL_STATE, getWindowShellStore } from "@final-mfe/contracts";
import { Kicker, Panel } from "@final-mfe/ui";
import styles from "./ProfileApp.module.css";

export function ProfileApp() {
  const [shellState, setShellState] = useState(() => getWindowShellStore()?.state || DEFAULT_SHELL_STATE);
  const hasShellStore = Boolean(getWindowShellStore());

  useEffect(() => {
    const store = getWindowShellStore();
    if (!store) {
      return undefined;
    }

    return store.subscribe(setShellState);
  }, []);

  const toggleFlag = () => {
    const store = getWindowShellStore();
    if (!store) {
      return;
    }

    store.update({
      featureFlags: {
        betaCheckout: !shellState.featureFlags.betaCheckout
      }
    });
  };

  return (
    <Panel accent="cyan">
      <Kicker>Remote: profile</Kicker>
      <h2 className={styles.title}>Shared shell store</h2>
      <p className={styles.copy}>
        This remote reads session-shaped facts from <code>window.__shellStore</code>
        without importing the shell.
      </p>

      <div className={styles.card}>
        <span>User</span>
        <strong>{shellState.user?.name || "Anonymous"}</strong>
        <small>{shellState.user?.role || "No role"}</small>
      </div>

      <dl className={styles.facts}>
        <div>
          <dt>Theme</dt>
          <dd>{shellState.theme}</dd>
        </div>
        <div>
          <dt>Beta checkout</dt>
          <dd>{shellState.featureFlags.betaCheckout ? "on" : "off"}</dd>
        </div>
        <div>
          <dt>Edge composition</dt>
          <dd>{shellState.featureFlags.edgeComposition ? "on" : "off"}</dd>
        </div>
      </dl>

      <button className={styles.button} type="button" onClick={toggleFlag} disabled={!hasShellStore}>
        Toggle beta checkout
      </button>
    </Panel>
  );
}
