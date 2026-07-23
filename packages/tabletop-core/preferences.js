/** Uma chave para toda a família: trocar o palco em um jogo vale nos outros. */
export const TABLE_VIEW_PREFERENCE_KEY = 'a-mesa-table-view-v1';

export function normalizeViewMode(value, fallback = '3d') {
  return value === '2d' || value === '3d' ? value : fallback;
}

export function readViewPreference({ key, fallback = '3d', scope = globalThis.window } = {}) {
  if (!scope) return fallback;
  const requested = new URL(scope.location.href).searchParams.get('view');
  return normalizeViewMode(requested ?? scope.localStorage?.getItem(key), fallback);
}

export function writeViewPreference(mode, { key, scope = globalThis.window } = {}) {
  const normalized = normalizeViewMode(mode);
  if (!scope) return normalized;
  if (key) scope.localStorage?.setItem(key, normalized);
  const url = new URL(scope.location.href);
  url.searchParams.set('view', normalized);
  scope.history?.replaceState(null, '', url);
  return normalized;
}

export function normalizePreference(value, allowed, fallback) {
  return allowed.includes(value) ? value : fallback;
}

export function readPreference({
  key,
  allowed,
  fallback,
  queryKey,
  scope = globalThis.window,
} = {}) {
  if (!scope) return fallback;
  const requested = queryKey
    ? new URL(scope.location.href).searchParams.get(queryKey)
    : null;
  return normalizePreference(requested ?? scope.localStorage?.getItem(key), allowed, fallback);
}

export function writePreference(value, {
  key,
  allowed,
  fallback,
  queryKey,
  updateUrl = false,
  scope = globalThis.window,
} = {}) {
  const normalized = normalizePreference(value, allowed, fallback);
  if (!scope) return normalized;
  if (key) scope.localStorage?.setItem(key, normalized);
  if (updateUrl && queryKey) {
    const url = new URL(scope.location.href);
    url.searchParams.set(queryKey, normalized);
    scope.history?.replaceState(null, '', url);
  }
  return normalized;
}
