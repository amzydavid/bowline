// A confidence gate can withhold dubious measurements; it cannot prove that a
// visible marker is correctly located. Keep this policy shared across the UI.
export const POSE_QUALITY = Object.freeze({minVisibility:0.65, minPresence:0.65});

export function pointIsUsable(point) {
  if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return false;
  if (point.x < 0 || point.x > 1 || point.y < 0 || point.y > 1) return false;
  if (!Number.isFinite(point.visibility) || point.visibility < POSE_QUALITY.minVisibility) return false;
  if (point.presence !== undefined && (!Number.isFinite(point.presence) || point.presence < POSE_QUALITY.minPresence)) return false;
  return true;
}
