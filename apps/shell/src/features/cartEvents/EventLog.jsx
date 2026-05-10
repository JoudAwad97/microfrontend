import React from "react";
import { Kicker, Panel } from "@final-mfe/ui";
import styles from "./EventLog.module.css";

export function EventLog({ entries }) {
  return (
    <Panel className={styles.log}>
      <Kicker>Custom DOM events</Kicker>
      <h3>Shell event log</h3>
      <ol>
        {entries.map((entry) => (
          <li key={entry}>{entry}</li>
        ))}
      </ol>
    </Panel>
  );
}
