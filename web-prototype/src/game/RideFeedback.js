// Exact critically damped spring: consistent suspension at different frame rates.
export function dampedSpring(position, velocity, target, frequency, dt) {
  const offset = position - target;
  const impulse = velocity + frequency * offset;
  const decay = Math.exp(-frequency * dt);
  return [(offset + impulse * dt) * decay + target,
    (velocity - frequency * impulse * dt) * decay];
}

export function cameraProfile(mode) {
  return mode === 'dynamic'
    ? { weight: 1, shake: 1, bank: 1, fov: 1, lines: 1, suspension: 1 }
    : { weight: 0.2, shake: 0, bank: 0, fov: 0, lines: 0, suspension: 0.15 };
}

export function isTypingTarget(target) {
  return !!target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
}

export const MAX_COMBO_BADGES = 3;

// Text for a stunt/combo badge. Titles that already carry 【】 are not wrapped
// again, and zero-point notices (stop reached, HUD toggles) show no "+0".
export function comboBadgeText(title, pts = 0, mult = 1) {
  const t = String(title).trim();
  const label = /^【[^【】]*】/.test(t) ? t : `【${t}】`;
  if (!(pts > 0)) return label;
  return mult > 1 ? `${label} +${pts} ×${mult}` : `${label} +${pts}`;
}
