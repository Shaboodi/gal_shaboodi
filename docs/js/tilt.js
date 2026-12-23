// How the phone is held. Nothing leaves the page: the angles only turn the eye.
// An iPhone asks its owner first, and only after a tap; other phones just tell.

const FULL = 24; // degrees from the usual position until the eye is all the way at the side
const HABIT = 5; // seconds until a new way of holding the phone becomes the usual one

export function createTilt({ onTilt, onChange }) {
  const Motion = window.isSecureContext && window.DeviceOrientationEvent; // on https only
  const asks = Boolean(Motion && Motion.requestPermission);
  let state = asks ? 'ask' : 'none', usual, last = 0;

  const set = (next) => { if (next !== state) { state = next; onChange(); } };

  function listen() {
    addEventListener('deviceorientation', (event) => {
      if (event.beta === null || event.gamma === null) return;
      set('on');
      // The axes of the phone, turned to the way the page is shown on it.
      const turn = ((screen.orientation && screen.orientation.angle) || window.orientation || 0) * Math.PI / 180;
      const right = event.gamma * Math.cos(turn) + event.beta * Math.sin(turn);
      const back = event.beta * Math.cos(turn) - event.gamma * Math.sin(turn);
      const time = performance.now(), dt = Math.min((time - last) / 1000, 1);
      last = time;
      if (!usual || Math.hypot(right - usual.right, back - usual.back) > 80) usual = { right, back };
      const learn = 1 - Math.exp(-dt / HABIT);
      usual.right += (right - usual.right) * learn;
      usual.back += (back - usual.back) * learn;
      const x = (usual.right - right) / FULL, y = (back - usual.back) / FULL; // it keeps looking at the same person
      if (Math.hypot(x, y) > 0.06) onTilt(x, y);
    });
  }
  if (Motion && !asks) listen();

  return {
    get state() { return state; }, // none, ask, on, no
    ask() {
      Motion.requestPermission().then((answer) => { if (answer === 'granted') { listen(); set('on'); } else set('no'); }, () => set('no'));
    },
  };
}
