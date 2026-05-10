import React from "react";
import styles from "./ui.module.css";

export function Metric({ label, value, delta }) {
  return (
    <div className={styles.metric}>
      <span>{label}</span>
      <strong>{value}</strong>
      {delta ? <small>{delta}</small> : null}
    </div>
  );
}
