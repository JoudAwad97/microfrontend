import React from "react";
import styles from "./ui.module.css";

export function SegmentedControl({ label, options, value, onChange }) {
  return (
    <fieldset className={styles.segmented}>
      <legend>{label}</legend>
      {options.map((option) => (
        <button
          className={option === value ? styles.activeSegment : ""}
          key={option}
          type="button"
          onClick={() => onChange(option)}
        >
          {option}
        </button>
      ))}
    </fieldset>
  );
}
