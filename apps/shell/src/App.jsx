import React, { lazy, useEffect, useMemo, useState } from "react";
import {
  CART_UPDATED_EVENT,
  DEFAULT_SHELL_STATE,
  ensureWindowShellStore,
  subscribeCartUpdated
} from "@final-mfe/contracts";
import { Kicker } from "@final-mfe/ui";
import { getShellRemoteLinks, shellAppEnv } from "./config/remotes";
import { EventLog } from "./features/cartEvents/EventLog";
import { RemoteSlot } from "./features/remotes/RemoteSlot";
import { ShellControls } from "./features/shellStore/ShellControls";
import styles from "./App.module.css";

const DashboardApp = lazy(() => import("dashboard/App"));
const ProfileApp = lazy(() => import("profile/App"));
const CartApp = lazy(() => import("cart/App"));

function ensureShellStore() {
  return ensureWindowShellStore(DEFAULT_SHELL_STATE);
}

export default function App() {
  const shellStore = useMemo(() => ensureShellStore(), []);
  const remoteLinks = useMemo(() => getShellRemoteLinks(), []);
  const [shellState, setShellState] = useState(shellStore.state);
  const [cartSnapshot, setCartSnapshot] = useState({ itemCount: 0, total: 0 });
  const [eventLog, setEventLog] = useState([
    `Shell booted in ${shellAppEnv} and published window.__shellStore`
  ]);

  useEffect(() => shellStore.subscribe(setShellState), [shellStore]);

  useEffect(() => {
    return subscribeCartUpdated((detail) => {
      setCartSnapshot(detail);
      setEventLog((entries) => [
        `cart remote dispatched ${CART_UPDATED_EVENT} (${detail.itemCount} items)`,
        ...entries.slice(0, 4)
      ]);
    });
  }, []);

  const toggleTheme = () => {
    shellStore.update({
      theme: shellState.theme === "dark" ? "light" : "dark"
    });
  };

  const toggleEdgeComposition = () => {
    shellStore.update({
      featureFlags: {
        ...shellState.featureFlags,
        edgeComposition: !shellState.featureFlags.edgeComposition
      }
    });
  };

  return (
    <main className={`${styles.app} ${shellState.theme === "dark" ? styles.dark : styles.light}`}>
      <header className={styles.topbar}>
        <div>
          <Kicker>webpack 5 module federation</Kicker>
          <h1>Microfrontend shell</h1>
        </div>
        <nav aria-label="Runtime summary">
          {remoteLinks.map((remote) => (
            <a href={remote.url} key={remote.name}>
              {remote.name} remoteEntry
            </a>
          ))}
        </nav>
        <div className={styles.cartPill}>
          <span>{cartSnapshot.itemCount}</span>
          <small>${cartSnapshot.total.toFixed(2)}</small>
        </div>
      </header>

      <section className={styles.hero}>
        <div>
          <Kicker>Runtime composition</Kicker>
          <h2>One product surface, four independently built apps.</h2>
          <p>
            The shell owns page chrome and contracts. The remotes own feature UI,
            build artifacts, and deploy cadence.
          </p>
        </div>
        <aside>
          <strong>React singleton</strong>
          <span>Every app declares React and React DOM as shared singletons.</span>
        </aside>
      </section>

      <ShellControls
        shellState={shellState}
        onToggleTheme={toggleTheme}
        onToggleEdgeComposition={toggleEdgeComposition}
      />

      <section className={styles.grid}>
        <RemoteSlot name="dashboard">
          <DashboardApp />
        </RemoteSlot>
        <RemoteSlot name="profile">
          <ProfileApp />
        </RemoteSlot>
        <RemoteSlot name="cart">
          <CartApp />
        </RemoteSlot>
        <EventLog entries={eventLog} />
      </section>
    </main>
  );
}
