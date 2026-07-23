export type TableViewMode = "2d" | "3d";
export const TABLE_VIEW_PREFERENCE_KEY: "a-mesa-table-view-v1";
export function normalizeViewMode(value: unknown, fallback?: TableViewMode): TableViewMode;
export function readViewPreference(options?: {
  key?: string;
  fallback?: TableViewMode;
  scope?: Window;
}): TableViewMode;
export function writeViewPreference(mode: TableViewMode, options?: {
  key?: string;
  scope?: Window;
}): TableViewMode;
export function normalizePreference<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T,
): T;
export function readPreference<T extends string>(options: {
  key: string;
  allowed: readonly T[];
  fallback: T;
  queryKey?: string;
  scope?: Window;
}): T;
export function writePreference<T extends string>(value: unknown, options: {
  key: string;
  allowed: readonly T[];
  fallback: T;
  queryKey?: string;
  updateUrl?: boolean;
  scope?: Window;
}): T;
