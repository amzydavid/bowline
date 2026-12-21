// Measurements are in the camera image, not anatomical 3D measurements.
export function armMetrics(points, width, height) {
  const reliable = p => p && (p.visibility ?? 1) >= 0.5 && Number.isFinite(p.x) && Number.isFinite(p.y);
  const arm = [12, 14, 16].map(i => points?.[i]);
  const visibleCount = arm.filter(reliable).length;
  let elbowAngle = null;
  if (visibleCount === 3) {
    const [s, e, w] = arm;
    const a = [(s.x-e.x)*width, (s.y-e.y)*height];
    const b = [(w.x-e.x)*width, (w.y-e.y)*height];
    const denominator = Math.hypot(...a)*Math.hypot(...b);
    if (denominator > 0) elbowAngle = Math.acos(Math.max(-1, Math.min(1, (a[0]*b[0]+a[1]*b[1])/denominator))) * 180 / Math.PI;
  }
  return {visibleCount, elbowAngle, wrist:reliable(arm[2]) ? {x:arm[2].x, y:arm[2].y} : null};
}
