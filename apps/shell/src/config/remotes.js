import { getRemoteEntries } from "@final-mfe/contracts";

const browserEnv = {
  CART_REMOTE_URL: process.env.CART_REMOTE_URL,
  DASHBOARD_REMOTE_URL: process.env.DASHBOARD_REMOTE_URL,
  PROFILE_REMOTE_URL: process.env.PROFILE_REMOTE_URL
};

export const shellAppEnv = process.env.SHELL_PUBLIC_APP_ENV || "local";

export function getShellRemoteLinks() {
  return getRemoteEntries(browserEnv);
}
