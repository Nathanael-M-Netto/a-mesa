export interface Point3 { x: number; y: number; z: number }
export function pointOverEllipse(
  position: Pick<Point3, "x" | "z">,
  radiusX: number,
  radiusZ: number,
  center?: { x: number; z: number },
): boolean;
export function quadraticBezier(start: Point3, control: Point3, end: Point3, progress: number): Point3;
export function clampAboveTable(position: Point3, options: {
  radiusX: number;
  radiusZ: number;
  surfaceY: number;
  clearance?: number;
  center?: { x: number; z: number };
}): Point3;
export function deterministicArcControl(start: Point3, end: Point3, lift?: number): Point3;
