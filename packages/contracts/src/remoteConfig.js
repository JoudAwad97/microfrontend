export const REMOTE_NAMES = ["dashboard", "profile", "cart"];

export const DEFAULT_REMOTE_ENTRY_URLS = {
  dashboard: "http://localhost:3001/remoteEntry.js",
  profile: "http://localhost:3002/remoteEntry.js",
  cart: "http://localhost:3003/remoteEntry.js"
};

export function getRemoteEnvKey(remoteName) {
  return `${remoteName.toUpperCase()}_REMOTE_URL`;
}

export function getRemoteEntryUrl(remoteName, env = {}) {
  if (!REMOTE_NAMES.includes(remoteName)) {
    throw new Error(`Unknown remote "${remoteName}"`);
  }

  return env[getRemoteEnvKey(remoteName)] || DEFAULT_REMOTE_ENTRY_URLS[remoteName];
}

export function getRemoteDefinition(remoteName, env = {}) {
  return `${remoteName}@${getRemoteEntryUrl(remoteName, env)}`;
}

export function getRemoteEntries(env = {}) {
  return REMOTE_NAMES.map((name) => ({
    name,
    url: getRemoteEntryUrl(name, env),
    definition: getRemoteDefinition(name, env)
  }));
}
