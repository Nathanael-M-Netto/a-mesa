export function pointOverEllipse(position, radiusX, radiusZ, center = { x: 0, z: 0 }) {
  const x = (position.x - center.x) / Math.max(0.0001, radiusX);
  const z = (position.z - center.z) / Math.max(0.0001, radiusZ);
  return x * x + z * z <= 1;
}

export function quadraticBezier(start, control, end, progress) {
  const t = Math.max(0, Math.min(1, progress));
  const inverse = 1 - t;
  return {
    x: inverse * inverse * start.x + 2 * inverse * t * control.x + t * t * end.x,
    y: inverse * inverse * start.y + 2 * inverse * t * control.y + t * t * end.y,
    z: inverse * inverse * start.z + 2 * inverse * t * control.z + t * t * end.z,
  };
}

export function clampAboveTable(position, options) {
  if (!pointOverEllipse(position, options.radiusX, options.radiusZ, options.center)) return position;
  return { ...position, y: Math.max(position.y, options.surfaceY + (options.clearance ?? 0.04)) };
}

export function deterministicArcControl(start, end, lift = 1) {
  return {
    x: (start.x + end.x) / 2,
    y: Math.max(start.y, end.y) + Math.max(0, lift),
    z: (start.z + end.z) / 2,
  };
}
