// Phone tilt, for the games that will be steered by moving the phone (marble and
// skiing games are planned). For now this only feeds the tilt test under About,
// which shows what a given phone reports before those games are built on it.

// iPhones ask the player before sharing motion, and only from inside a tap.
// So call this straight from a tap or click handler, before anything else.
export async function askMotion() {
  const E = typeof window !== 'undefined' ? window.DeviceOrientationEvent : null;
  if (!E) return 'unsupported';
  if (typeof E.requestPermission !== 'function') return 'not needed';
  try { return await E.requestPermission(); } catch (e) { return 'refused (' + ((e && e.name) || e) + ')'; }
}

// Calls back with the phone's lean in degrees, until the returned function is called.
//   side: left (-) to right (+);  front: flat (0) to upright (90)
export function watchTilt(cb) {
  const on = e => { if (e.gamma != null && e.beta != null) cb({ side: e.gamma, front: e.beta }); };
  window.addEventListener('deviceorientation', on);
  return () => window.removeEventListener('deviceorientation', on);
}

// Keeps the screen from dimming while a game is played without touching it.
export async function keepAwake() {
  if (typeof navigator === 'undefined' || !navigator.wakeLock) return { ok: false, why: 'unsupported' };
  try {
    const lock = await navigator.wakeLock.request('screen');
    return { ok: true, release: () => lock.release().catch(() => {}) };
  } catch (e) { return { ok: false, why: (e && e.name) || String(e) }; }
}

// Whether the page can stop the screen from turning with the phone. Returns a word for the test.
export async function tryRotationLock() {
  const o = typeof screen !== 'undefined' ? screen.orientation : null;
  if (!o || typeof o.lock !== 'function') return 'not offered';
  try { await o.lock(o.type || 'portrait-primary'); try { o.unlock(); } catch { /* fine */ } return 'works'; }
  catch (e) { return 'refused (' + ((e && e.name) || e) + ')'; }
}
