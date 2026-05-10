export const DASHBOARD_DEFAULT_STATE = {
  segment: "all",
  view: "revenue"
};

export const DASHBOARD_SEGMENTS = ["all", "enterprise", "growth"];
export const DASHBOARD_VIEWS = ["revenue", "latency", "deploys"];

function chooseAllowed(value, allowedValues, fallback) {
  return allowedValues.includes(value) ? value : fallback;
}

export function readDashboardState(search = "") {
  const params = new URLSearchParams(search);

  return {
    segment: chooseAllowed(
      params.get("segment"),
      DASHBOARD_SEGMENTS,
      DASHBOARD_DEFAULT_STATE.segment
    ),
    view: chooseAllowed(params.get("view"), DASHBOARD_VIEWS, DASHBOARD_DEFAULT_STATE.view)
  };
}

export function buildDashboardUrl(state, pathname = "/") {
  const nextState = {
    ...DASHBOARD_DEFAULT_STATE,
    ...state
  };
  const params = new URLSearchParams();
  params.set("segment", chooseAllowed(nextState.segment, DASHBOARD_SEGMENTS, DASHBOARD_DEFAULT_STATE.segment));
  params.set("view", chooseAllowed(nextState.view, DASHBOARD_VIEWS, DASHBOARD_DEFAULT_STATE.view));

  return `${pathname}?${params.toString()}`;
}
