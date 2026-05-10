import React from "react";
import styles from "./ShellControls.module.css";

export function ShellControls({ shellState, onToggleTheme, onToggleEdgeComposition }) {
  return (
    <section className={styles.controls} aria-label="Shell shared state controls">
      <button type="button" onClick={onToggleTheme}>
        Toggle theme store
      </button>
      <button type="button" onClick={onToggleEdgeComposition}>
        Toggle edge flag
      </button>
      <div>
        <strong>{shellState.user.name}</strong>
        <span>{shellState.theme} theme in window.__shellStore</span>
      </div>
    </section>
  );
}
