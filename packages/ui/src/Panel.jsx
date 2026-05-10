import React from "react";
import styles from "./ui.module.css";

export function Panel({ accent = "blue", className = "", children }) {
  return <section className={`${styles.panel} ${styles[accent]} ${className}`}>{children}</section>;
}
