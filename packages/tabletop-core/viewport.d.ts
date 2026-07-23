export type ViewportMode = "landscape" | "portrait" | "compact-landscape";
export interface CameraVariantDefinition {
  position?: readonly [number, number, number];
  target?: readonly [number, number, number];
  fov?: number;
}
export interface CameraDefinition {
  position: readonly [number, number, number];
  target: readonly [number, number, number];
  fov?: number;
  portrait?: CameraVariantDefinition;
  compactLandscape?: CameraVariantDefinition;
}
export interface ResolvedCameraDefinition {
  position: readonly [number, number, number];
  target: readonly [number, number, number];
  fov: number;
}
export const PORTRAIT_MAX_ASPECT: number;
export const COMPACT_LANDSCAPE_MAX_HEIGHT: number;
export const COMPACT_LANDSCAPE_MIN_ASPECT: number;
export function classifyViewport(width: number, height: number, options?: {
  portraitMaxAspect?: number;
  compactMaxHeight?: number;
  compactMinAspect?: number;
}): ViewportMode;
export function resolveCameraDefinition(
  definition: CameraDefinition,
  viewportMode: ViewportMode,
): ResolvedCameraDefinition;
