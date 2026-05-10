import React from "react";
import styles from "./ui.module.css";

export function Kicker({ children, tone = "cyan" }) {
  return <p className={`${styles.kicker} ${styles[tone]}`}>{children}</p>;
}
