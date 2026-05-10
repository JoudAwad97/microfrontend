import React, { useEffect, useMemo, useState } from "react";
import {
  DASHBOARD_SEGMENTS,
  DASHBOARD_VIEWS,
  buildDashboardUrl,
  readDashboardState
} from "@final-mfe/contracts";
import { Kicker, Metric, Panel, SegmentedControl } from "@final-mfe/ui";
import styles from "./DashboardApp.module.css";

const metrics = {
  revenue: {
    label: "Revenue",
    value: "$2.4M",
    delta: "+18%"
  },
  latency: {
    label: "Latency",
    value: "132ms",
    delta: "-24%"
  },
  deploys: {
    label: "Deploys",
    value: "47",
    delta: "+9"
  }
};

export function DashboardApp() {
  const [urlState, setUrlState] = useState(() =>
    readDashboardState(typeof window === "undefined" ? "" : window.location.search)
  );

  useEffect(() => {
    const syncFromUrl = () => setUrlState(readDashboardState(window.location.search));
    window.addEventListener("popstate", syncFromUrl);
    return () => window.removeEventListener("popstate", syncFromUrl);
  }, []);

  const activeMetric = useMemo(() => metrics[urlState.view] || metrics.revenue, [urlState.view]);

  const updateUrlState = (patch) => {
    const nextState = { ...urlState, ...patch };
    window.history.pushState({}, "", buildDashboardUrl(nextState));
    window.dispatchEvent(new Event("popstate"));
  };

  return (
    <Panel accent="blue">
      <Kicker>Remote: dashboard</Kicker>
      <div className={styles.heading}>
        <div>
          <h2>URL as shared state</h2>
          <p>
            This remote reads query params directly, so the current view can be
            refreshed, shared, and restored without a shell import.
          </p>
        </div>
        <code>?segment={urlState.segment}&amp;view={urlState.view}</code>
      </div>

      <Metric label={activeMetric.label} value={activeMetric.value} delta={activeMetric.delta} />

      <div className={styles.controls}>
        <SegmentedControl
          label="Segment"
          options={DASHBOARD_SEGMENTS}
          value={urlState.segment}
          onChange={(segment) => updateUrlState({ segment })}
        />
        <SegmentedControl
          label="View"
          options={DASHBOARD_VIEWS}
          value={urlState.view}
          onChange={(view) => updateUrlState({ view })}
        />
      </div>
    </Panel>
  );
}
