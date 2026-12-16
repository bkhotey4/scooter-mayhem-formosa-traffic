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

// One line of advice for the failure dialog, picked from why the order failed
// and how far the rider still was from the customer.
export function failTip(reason = '', distance = Infinity) {
  if (reason.includes('搶先')) return '搶單比的是誰先到：對手靠近時按喇叭可以逼他減速，一單最多三次。';
  if (reason.includes('時間到') || reason.includes('逾時')) {
    return distance < 40
      ? '只差一點！快到光柱時提早煞車，停穩在光柱裡才算交貨。'
      : '跟著地上箭頭走最近的路；紅燈停等不扣時間，直路可以放心催油門。';
  }
  if (reason.includes('雞排')) return '雞排會隨時間變涼：少繞路，別在路上停太久。';
  if (reason.includes('挫冰')) return '挫冰會融化：走最近的路，過彎別壓太低。';
  if (reason.includes('灑光') || reason.includes('雞蛋')) return '過彎前先減速，避開減速丘和水溝蓋，貨物就不會晃壞。';
  return '左下角的貨物狀態變紅時，放慢一點再走。';
}

// The centre-top toast was built for tickets (red, camera icon) and is reused for
// rewards, warnings and plain news. Each gets its own icon and colour class.
// kind: 'fine' | 'reward' | 'warn' | 'info'.
export function toastLook(kind = 'fine') {
  return {
    fine: { icon: '📸', cls: '' },
    reward: { icon: '💰', cls: 'toast-reward' },
    warn: { icon: '⚠️', cls: 'toast-warn' },
    info: { icon: '📣', cls: 'toast-info' }
  }[kind] || { icon: '📸', cls: '' };
}

// What a fine event with this amount is: money taken, money given, or just a warning.
export function fineKind(amount) {
  return amount < 0 ? 'reward' : amount === 0 ? 'warn' : 'fine';
}

// A light column is a landmark from afar; with the camera this close it is only a
// coloured film over the screen.
export function beaconColumnVisible(cameraPos, beaconPos, near = 9) {
  return Math.hypot(cameraPos.x - beaconPos.x, cameraPos.z - beaconPos.z) > near;
}

// A taxi fare or an NPC errand is running: both have their own countdown, and the delivery
// order waits for them (clock, rival and timed food decay are held).
export function sideJobActive(sandbox) {
  return !!(sandbox && (sandbox.activeTaxiFare || sandbox.activeQuest));
}
