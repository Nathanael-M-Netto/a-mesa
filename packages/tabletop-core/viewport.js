export const PORTRAIT_MAX_ASPECT = 0.82;
export const COMPACT_LANDSCAPE_MAX_HEIGHT = 620;
export const COMPACT_LANDSCAPE_MIN_ASPECT = 1.35;

export function classifyViewport(width, height, options = {}) {
  const safeWidth = Number.isFinite(width) ? Math.max(1, width) : 1;
  const safeHeight = Number.isFinite(height) ? Math.max(1, height) : 1;
  const portraitMaxAspect = options.portraitMaxAspect ?? PORTRAIT_MAX_ASPECT;
  const compactMaxHeight = options.compactMaxHeight ?? COMPACT_LANDSCAPE_MAX_HEIGHT;
  const compactMinAspect = options.compactMinAspect ?? COMPACT_LANDSCAPE_MIN_ASPECT;
  const aspect = safeWidth / safeHeight;
  if (aspect < portraitMaxAspect) return 'portrait';
  if (safeHeight <= compactMaxHeight && aspect >= compactMinAspect) return 'compact-landscape';
  return 'landscape';
}

export function resolveCameraDefinition(definition, viewportMode) {
  const variant = viewportMode === 'portrait'
    ? definition.portrait
    : viewportMode === 'compact-landscape'
      ? definition.compactLandscape
      : undefined;
  return {
    position: variant?.position ?? definition.position,
    target: variant?.target ?? definition.target,
    fov: variant?.fov ?? definition.fov ?? 48,
  };
}
