import React from "react";
import styles from "./ui.module.css";

export function RemoteFrame({ title, detail }) {
  return (
    <section className={styles.remoteFrame}>
      <strong>{title}</strong>
      <span>{detail}</span>
    </section>
  );
}
