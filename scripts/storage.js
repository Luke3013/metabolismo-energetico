const PREFIX = "goalTrail:";

function storageKey(trailId, version, backendKey) {
  let backend = "mock";
  if (backendKey && backendKey !== "mock") {
    backend = [...backendKey].reduce((hash, char) => ((hash * 31) + char.charCodeAt(0)) >>> 0, 7).toString(36);
  }
  return `${PREFIX}${trailId}:v${version}:${backend}`;
}

export function loadState(trailId, version, backendKey = "mock") {
  const key = storageKey(trailId, version, backendKey);
  try {
    return JSON.parse(localStorage.getItem(key)) || { studentId: null, completed: {}, pending: [] };
  } catch {
    return { studentId: null, completed: {}, pending: [] };
  }
}

export function saveState(trailId, version, state, backendKey = "mock") {
  localStorage.setItem(storageKey(trailId, version, backendKey), JSON.stringify(state));
}
