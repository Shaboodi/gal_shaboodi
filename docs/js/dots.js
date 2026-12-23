// One field of dots, four arrangements.
//
// On every step the current arrangement says where each dot should be, and each
// dot travels there on its own spring. Nothing else is animated. Dot 0 is the
// coloured one: it is the same dot in every arrangement.

const TAU = Math.PI * 2;
const GOLDEN = 2.39996; // golden angle, packs a disc evenly
const MAX = 3600;
const STEP = 1 / 40; // longest simulation step, in seconds
const NODES = 7;
const PACE = 34; // how fast the data flows, px per second
const TRAIL = 240; // remembered positions of the leader, 60 per second

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const ease = (lo, hi, v) => {
  const t = clamp((v - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
};
const bell = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.25;
const hash = (a, b) => {
  const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return s - Math.floor(s);
};
const floats = () => new Float32Array(MAX);
const random = (fn = Math.random) => floats().map(() => fn());

export function createField({ canvas, stage, onNodes = () => {}, onTouch = () => {} }) {
  const g = canvas.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const css = getComputedStyle(document.documentElement);
  const ink = css.getPropertyValue('--ink').trim();
  const accent = css.getPropertyValue('--accent').trim();

  // Where the dots are, how fast they move, how visible they are; and where they should be.
  const x = floats(), y = floats(), vx = floats(), vy = floats(), alpha = floats();
  const toX = floats(), toY = floats(), toAlpha = floats();

  // What makes every dot a little different.
  const pull = random(() => 4.2 + Math.random() * 4); // spring strength
  const delay = random(() => Math.random() * 0.55); // seconds before it reacts to a new arrangement
  const along = random(bell), across = random(bell), depth = random(bell); // place in the flock
  const r1 = random(), r2 = random(), r3 = random();
  pull[0] = 7; delay[0] = 0; r1[0] = 0.5; r2[0] = 0.2; r3[0] = 0.06;

  let W = 0, H = 0, small = false, count = 0, radius = 1, sprite;
  const area = { x: 0, y: 0, w: 0, h: 0, cx: 0, cy: 0, inner: 0 }; // the part of the page that belongs to the dots
  const pointer = { x: 0, y: 0, at: -99 };
  const tilt = { x: 0, y: 0, at: -99 }; // how the phone is held, for the eye
  let now = 0, since = 0, current = null;
  const touched = (seconds) => now - pointer.at < seconds;

  // ---- Engineering Leader: a flock behind one dot --------------------------------

  const leader = (() => {
    const head = { x: 0, y: 0, vx: 0, vy: 0 };
    const trail = new Float32Array(TRAIL * 4); // x, y, heading x, heading y
    let at = 0, owed = 0;

    return {
      enter() {
        Object.assign(head, { x: x[0], y: y[0], vx: 0, vy: 0 });
        for (let i = 0; i < TRAIL; i++) trail.set([head.x, head.y, 1, 0], i * 4);
      },
      place(dt) {
        const lead = touched(3);
        const goX = lead ? pointer.x + Math.cos(now * 1.9) * 40 : area.cx + Math.sin(now * 0.55) * Math.min(area.w * 0.3, 340);
        const goY = lead ? Math.min(pointer.y, area.y + area.h - 30) + Math.sin(now * 1.9) * 40 : area.cy + Math.sin(now * 0.93 + 0.9) * area.h * 0.25;
        head.vx += ((goX - head.x) * 7 - head.vx * 4.4) * dt;
        head.vy += ((goY - head.y) * 7 - head.vy * 4.4) * dt;
        head.x += head.vx * dt;
        head.y += head.vy * dt;

        for (owed += dt; owed > 1 / 60; owed -= 1 / 60) {
          at = (at + 1) % TRAIL;
          const speed = Math.hypot(head.vx, head.vy) || 1;
          trail.set([head.x, head.y, head.vx / speed, head.vy / speed], at * 4);
        }

        // Each dot follows the leader's path a moment late, in a slowly twisting ribbon.
        const size = Math.min(area.w * 0.25, area.h * 0.34);
        for (let i = 1; i < count; i++) {
          const u = along[i];
          const late = (clamp(0.62 + u * 0.55, 0.03, 3.8) * 60) | 0;
          const k = ((at - late + TRAIL) % TRAIL) * 4;
          const turn = u * 1.9 + now * 0.7, c = Math.cos(turn), s = Math.sin(turn);
          const side = across[i] * c - depth[i] * s, near = across[i] * s + depth[i] * c;
          const spread = size * (0.62 + 0.38 * Math.sin(u * 2.3 - now * 1.2));
          toX[i] = trail[k] + (trail[k + 2] * near * 0.5 - trail[k + 3] * side) * spread;
          toY[i] = trail[k + 1] + (trail[k + 3] * near * 0.5 + trail[k + 2] * side) * spread;
          toAlpha[i] = 0.32 + 0.62 * clamp(0.5 + near * 0.6, 0, 1);
        }
        toX[0] = x[0] = head.x;
        toY[0] = y[0] = head.y;
        toAlpha[0] = 1;
      },
    };
  })();

  // ---- Data Platforms: a mess comes in, rows go out ------------------------------

  const data = (() => {
    const bright = floats(), lap = new Int16Array(MAX);
    let gap = 13, rows = 0, step = 0, span = 0, slot = NaN;

    return {
      drift: PACE,
      resize() {
        gap = small ? 10.5 : 13;
        rows = Math.max(8, Math.floor((area.h * 0.76) / (gap * 1.18)));
        span = area.w + 160;
        step = span / Math.ceil(count / rows);
        for (let i = 0; i < count; i++) {
          const row = i % rows, column = (i / rows) | 0;
          bright[i] = hash(row + 3, Math.floor(column / (2 + (row % 4)))) > 0.4 ? 1 : 0;
        }
      },
      enter() { slot = NaN; },
      place() {
        const rowY = (row) => (row + Math.floor(row / 5) * 0.9) * gap; // five rows, then a space
        const top = area.cy - rowY(rows - 1) / 2;
        const mess = (px) => 1 - ease(area.w * 0.06, area.w * 0.5, px);

        for (let i = 0; i < count; i++) {
          const travelled = ((i / rows) | 0) * step + now * PACE;
          const turn = Math.floor(travelled / span);
          const px = travelled - turn * span - 80, m = mess(px);
          toX[i] = area.x + px + m * ((r1[i] - 0.5) * 180 + Math.sin(now * 0.8 + r2[i] * TAU) * 30);
          toY[i] = top + rowY(i % rows) + m * ((r3[i] - 0.5) * area.h * 0.6 + Math.cos(now * 0.7 + r1[i] * TAU) * 36);
          toAlpha[i] = (bright[i] ? 0.95 : 0.2) * (1 - m) + 0.45 * m;
          if (turn !== lap[i]) { // left on the right, so it starts again on the left
            lap[i] = turn;
            if (since > 1.5) { x[i] = toX[i]; y[i] = toY[i]; vx[i] = PACE; vy[i] = alpha[i] = 0; }
          }
        }

        // The coloured dot starts inside the mess, so its way to a row can be followed.
        const start = area.w * (small ? 0.14 : 0.28);
        const where = () => slot * step + now * PACE - 80;
        if (!(where() < area.w + 40)) slot = Math.round((start + 80 - now * PACE) / step);
        toX[0] = area.x + where();
        toY[0] = top + rowY(Math.floor(rows / 10) * 5 + 2) + mess(where()) * (r3[0] - 0.5) * area.h * 0.6;
        toAlpha[0] = 1;
      },
      // A finger scatters the rows; the springs put them back.
      disturb(i, dt) {
        const reach = small ? 60 : 95, dx = x[i] - pointer.x, dy = y[i] - pointer.y, d = Math.hypot(dx, dy) || 1;
        if (d > reach) return;
        const force = (1 - d / reach) * 2600 * dt;
        vx[i] += (dx / d + (r1[i] - 0.5) * 1.4) * force;
        vy[i] += (dy / d + (r3[i] - 0.5) * 1.4) * force;
      },
    };
  })();

  // ---- Distributed Systems: stop a node, the others take its share ---------------

  const systems = (() => {
    const up = Array(NODES).fill(true);
    const cx = Array(NODES).fill(0), cy = Array(NODES).fill(0);
    const owner = new Int8Array(MAX), seat = new Int16Array(MAX);
    const from = new Int8Array(MAX), to = new Int8Array(MAX), trip = random();
    const messenger = (i) => i % 11 === 0;
    const alive = () => up.filter(Boolean).length;
    const majority = () => alive() > NODES / 2;
    let ring = 0, packing = 0, first;
    for (let i = 0; i < MAX; i++) { from[i] = i % NODES; to[i] = (i * 3 + 1) % NODES; }

    // Rendezvous hashing: only the dots of a stopped node move, everybody else stays seated.
    const assign = () => {
      const taken = Array(NODES).fill(0);
      const sit = (i, node) => { owner[i] = node; seat[i] = taken[node]++; };
      const homeless = [];
      for (let i = 0; i < count; i++) {
        if (messenger(i)) continue;
        const home = Math.floor(r2[i] * NODES);
        if (up[home]) sit(i, home); else homeless.push(i);
      }
      for (const i of homeless) {
        let best = -1;
        for (let n = 0; n < NODES; n++) if (up[n] && (best < 0 || hash(i, n) > hash(i, best))) best = n;
        if (best < 0) owner[i] = -1; else sit(i, best);
      }
    };

    const stop = (node) => {
      if (!up[node]) return;
      up[node] = false;
      assign();
      onNodes(alive(), NODES);
      if (calm.matches) settle();
      setTimeout(() => {
        up[node] = true;
        assign();
        if (current === systems) onNodes(alive(), NODES);
        if (calm.matches) settle();
      }, 5200);
    };

    return {
      quick: messenger,
      resize() {
        ring = Math.min(area.inner * 0.37, area.h * 0.33);
        packing = (ring * 0.33) / Math.sqrt((count * 0.91) / NODES);
        assign();
      },
      enter() { // one stops by itself, so everyone sees what happens
        clearTimeout(first);
        if (!calm.matches) first = setTimeout(() => { if (current === systems && alive() === NODES) stop(1); }, 3600);
      },
      place(dt) {
        const working = majority();
        for (let n = 0; n < NODES; n++) {
          const t = (n / NODES) * TAU - TAU / 4 + now * 0.035;
          cx[n] = area.cx + ring * Math.cos(t);
          cy[n] = area.cy + ring * Math.sin(t);
        }
        for (let i = 0; i < count; i++) {
          if (messenger(i)) { travel(i, dt, working); continue; }
          const n = owner[i];
          if (n < 0) { // nobody left
            toX[i] = area.cx + (r1[i] - 0.5) * area.inner * 0.9;
            toY[i] = area.cy + (r3[i] - 0.5) * area.h * 0.8;
            toAlpha[i] = 0.25;
            continue;
          }
          const r = packing * Math.sqrt(seat[i] + 0.6), t = seat[i] * GOLDEN + now * (n % 2 ? 0.14 : -0.14);
          toX[i] = cx[n] + r * Math.cos(t);
          toY[i] = cy[n] + r * Math.sin(t);
          toAlpha[i] = working ? 0.82 : 0.34;
        }
      },
      behind() { // an empty circle where a node used to be
        g.strokeStyle = ink;
        g.lineWidth = 1;
        g.globalAlpha = 0.4;
        for (let n = 0; n < NODES; n++) {
          if (up[n]) continue;
          g.beginPath();
          g.arc(cx[n], cy[n], ring * 0.33, 0, TAU);
          g.stroke();
        }
      },
      tap() {
        for (let n = 0; n < NODES; n++) if (Math.hypot(pointer.x - cx[n], pointer.y - cy[n]) < ring * 0.42) return stop(n);
      },
      again() {
        const running = up.flatMap((ok, n) => (ok ? n : []));
        if (running.length) stop(running[Math.floor(Math.random() * running.length)]);
      },
    };

    // Messages between nodes. Without a majority they stop where they are.
    function travel(i, dt, working) {
      if (working) trip[i] += dt * (0.4 + 0.45 * r1[i]);
      if (trip[i] >= 1 || !up[to[i]]) {
        if (up[to[i]]) from[i] = to[i];
        if (trip[i] >= 1) trip[i] = 0;
        const others = up.flatMap((ok, n) => (ok && n !== from[i] ? n : []));
        if (others.length) to[i] = others[Math.floor(Math.random() * others.length)];
      }
      const t = trip[i], s = 1 - t, a = from[i], b = to[i];
      const bendX = area.cx * 0.6 + (cx[a] + cx[b]) * 0.2, bendY = area.cy * 0.6 + (cy[a] + cy[b]) * 0.2;
      toX[i] = s * s * cx[a] + 2 * s * t * bendX + t * t * cx[b];
      toY[i] = s * s * cy[a] + 2 * s * t * bendY + t * t * cy[b];
      toAlpha[i] = working ? 1 : 0.4;
    }
  })();

  // ---- Applied AI: it pays attention ---------------------------------------------

  const ai = (() => {
    const IRIS = 20, GLINT = 21; // smaller numbers are the lines around the eye
    const part = new Int8Array(MAX), p = floats(), q = floats();
    const gaze = { x: 0, y: 0, toX: 0, toY: 0, next: 0 };
    let halfW = 0, halfH = 0, line = 0, blinkAt = 3;
    const lid = (t) => Math.max(0, 1 - Math.abs(t) ** 2.3) ** 0.85;
    const lower = (t) => Math.max(0, 1 - t * t);

    return {
      quick: () => true,
      resize() {
        halfW = Math.min(area.inner * 0.36, area.h * 0.56);
        halfH = halfW * 0.5;
        line = halfW * 0.062;
        let spacing = 5;
        const lay = (put) => {
          for (let ring = 0; ring < 13; ring++) {
            const r = 0.4 + ring * 0.05, n = Math.round((TAU * r * halfH * 0.92) / spacing);
            for (let m = 0; m < n; m++) put(IRIS, r, (m / n) * TAU + ring * 0.7);
          }
          for (let m = 0; m < 34; m++) put(GLINT, Math.sqrt(m / 34), m * GOLDEN);
          for (let k = 0; k < 10; k++) {
            const n = Math.round((2.25 * (halfW + k * line * 1.7)) / (spacing * (1 + k * 0.05)));
            for (let m = 0; m <= n; m++) { put(k, (m / n) * 2 - 1, -1); put(k, (m / n) * 2 - 1, 1); }
          }
        };
        // Count the dots the drawing needs, then space them so it uses all of them.
        let needed = 0;
        lay(() => needed++);
        spacing *= (needed / count) * 1.004;
        let i = 0;
        const put = (kind, a, b) => { if (i < count) { part[i] = kind; p[i] = a; q[i] = b; i++; } };
        lay(put);
        while (i < count) put(9, r1[i] * 2 - 1, 1);
      },
      enter() { blinkAt = now + 2.4; },
      place(dt) {
        if (touched(3)) {
          gaze.toX = clamp((pointer.x - area.cx) / (area.w * 0.34), -1, 1);
          gaze.toY = clamp((pointer.y - area.cy) / (area.h * 0.5), -1, 1);
        } else if (now - tilt.at < 3) {
          gaze.toX = clamp(tilt.x, -1, 1);
          gaze.toY = clamp(-tilt.y, -1, 1);
        } else if (now > gaze.next) {
          gaze.next = now + 0.9 + Math.random() * 2;
          gaze.toX = Math.random() * 1.7 - 0.85;
          gaze.toY = Math.random() * 1.2 - 0.6;
        }
        const follow = 1 - Math.exp(-dt * 11);
        gaze.x += (gaze.toX - gaze.x) * follow;
        gaze.y += (gaze.toY - gaze.y) * follow;

        if (now > blinkAt + 0.3) blinkAt = now + 2.6 + Math.random() * 3.4;
        const open = now > blinkAt ? Math.abs(1 - (now - blinkAt) / 0.15) : 1;

        const gx = gaze.x * halfW * 0.37, gy = gaze.y * halfH * 0.3, iris = halfH * 0.92;
        const top = (t) => -halfH * 0.92 * open * lid(t);
        const bottom = (t) => halfH * (0.16 + 0.54 * open) * lower(t);
        const seen = (px, py, edge) => Math.abs(px / halfW) < 1 && py > top(px / halfW) + edge && py < bottom(px / halfW) - edge;

        for (let i = 1; i < count; i++) {
          const kind = part[i];
          if (kind >= IRIS) {
            const glint = kind === GLINT, r = (glint ? 0.1 * p[i] : p[i]) * iris;
            const px = gx + r * Math.cos(q[i]) - (glint ? halfH * 0.3 : 0);
            const py = gy + r * Math.sin(q[i]) - (glint ? halfH * 0.32 : 0);
            const fibre = 0.22 + 0.6 * (0.5 + 0.5 * Math.sin(q[i] * 19 + p[i] * 5)) ** 2;
            toX[i] = area.cx + px;
            toY[i] = area.cy + py;
            toAlpha[i] = !seen(px, py, 3) ? 0 : glint ? 1 : p[i] > 0.94 ? 0.95 : fibre;
          } else {
            const shut = (1 - open) * Math.exp(-kind * 0.55); // the closest lines move most in a blink
            toX[i] = area.cx + p[i] * (halfW + kind * line * 1.7);
            toY[i] = area.cy + (q[i] < 0
              ? -(halfH * 0.92 * (1 - shut) + kind * line) * lid(p[i])
              : (halfH * (0.7 - 0.54 * shut) + kind * line) * lower(p[i]));
            toAlpha[i] = kind ? 0.52 * (1 - kind / 10.5) ** 1.4 : 1;
          }
        }
        toX[0] = area.cx + gx;
        toY[0] = area.cy + gy;
        toAlpha[0] = seen(gx, gy, 4) ? 1 : 0;
      },
      tap() { if (Math.hypot(pointer.x - area.cx, pointer.y - area.cy) < halfH) blinkAt = now; },
      again() { blinkAt = now; },
    };
  })();

  const arrangements = { leader, data, systems, ai };

  // ---- The loop --------------------------------------------------------------------

  function step(dt) {
    now += dt;
    since += dt;
    current.place(dt);

    const drift = current.drift || 0; // so that springs do not lag behind a moving target
    const settled = since > 1.7;
    const disturbed = current.disturb && touched(0.5);
    const fade = 1 - Math.exp(-dt * (current === ai && settled ? 24 : 5));

    for (let i = 0; i < count; i++) {
      // A critically damped spring, solved exactly: it stays stable at any frame rate.
      const quick = settled && current.quick && current.quick(i);
      const w = (quick ? 28 : pull[i]) * clamp((since - delay[i]) * 2.6, 0, 1), e = Math.exp(-w * dt);
      const dx = x[i] - toX[i], dy = y[i] - toY[i], ux = vx[i] - drift;
      const kx = (ux + w * dx) * dt, ky = (vy[i] + w * dy) * dt;
      x[i] = toX[i] + (dx + kx) * e;
      y[i] = toY[i] + (dy + ky) * e;
      vx[i] = drift + (ux - w * kx) * e;
      vy[i] = (vy[i] - w * ky) * e;
      alpha[i] += (toAlpha[i] - alpha[i]) * fade;
      if (disturbed) current.disturb(i, dt);
    }
  }

  function draw() {
    g.clearRect(0, 0, W, H);
    if (current.behind) current.behind();

    // Dots fade out before they reach the words.
    const floor = area.y + area.h, wall = area.x;
    const visible = (i) => alpha[i] * clamp((floor - y[i]) / 46, 0, 1) * (wall ? clamp((x[i] - wall) / 46, 0, 1) : 1);

    const size = radius * 2 + 2;
    for (let i = 1; i < count; i++) {
      const a = visible(i);
      if (a < 0.03) continue;
      g.globalAlpha = a;
      g.drawImage(sprite, x[i] - size / 2, y[i] - size / 2, size, size);
    }
    g.globalAlpha = visible(0);
    g.fillStyle = accent;
    g.beginPath();
    g.arc(x[0], y[0], small ? 4 : 5, 0, TAU);
    g.fill();
    g.globalAlpha = 1;
  }

  function resize() {
    const page = canvas.getBoundingClientRect(), box = stage.getBoundingClientRect();
    const density = Math.min(devicePixelRatio || 1, 2);
    W = page.width;
    H = page.height;
    canvas.width = W * density;
    canvas.height = H * density;
    g.setTransform(density, 0, 0, density, 0, 0);

    // The dots may use the page margins too, unless the words stand beside them.
    const beside = box.left - page.left > 100;
    area.x = beside ? box.left - page.left : 0;
    area.w = beside ? box.width : W;
    area.y = box.top - page.top;
    area.h = box.height;
    area.inner = box.width;
    area.cx = area.x + area.w / 2;
    area.cy = area.y + area.h * 0.52;

    small = area.w < 760;
    radius = small ? 1.05 : 1.3;
    count = Math.round(clamp((area.w * area.h) / 180, 1900, MAX));

    sprite = document.createElement('canvas');
    sprite.width = sprite.height = Math.ceil((radius * 2 + 2) * density);
    const s = sprite.getContext('2d');
    s.fillStyle = ink;
    s.arc(sprite.width / 2, sprite.width / 2, radius * density, 0, TAU);
    s.fill();

    for (const a of Object.values(arrangements)) if (a.resize) a.resize();
    if (calm.matches && current) settle();
  }

  // Without motion, go straight to the finished picture.
  function settle() {
    since = 9;
    for (let i = 0; i < 240; i++) step(1 / 60);
    draw();
  }

  let frame = 0, last = 0, resting = false;
  function loop(time) {
    frame = requestAnimationFrame(loop);
    let left = clamp((time - last) / 1000, 0, 0.6);
    last = time;
    for (; left > 0; left -= STEP) step(Math.min(left, STEP)); // short steps, so a slow screen still keeps time
    draw();
  }

  function run() {
    cancelAnimationFrame(frame);
    if (calm.matches) return settle();
    if (resting) return;
    last = performance.now();
    frame = requestAnimationFrame(loop);
  }

  // Nobody sees the dots, so they stop using the processor.
  function rest(on) {
    if (on === resting) return;
    resting = on;
    run();
  }

  function show(name) {
    const next = arrangements[name], first = !current;
    if (next === current) { if (current.again) current.again(); return; }
    current = next;
    since = 0;
    if (current.enter) current.enter();
    if (first) run(); else if (calm.matches) settle();
  }

  const track = (event) => {
    const page = canvas.getBoundingClientRect();
    pointer.x = event.clientX - page.left;
    pointer.y = event.clientY - page.top;
    if (pointer.y > area.y + area.h || pointer.x < area.x) return false;
    pointer.at = now;
    onTouch();
    return true;
  };
  addEventListener('pointermove', track, { passive: true });
  addEventListener('pointerdown', (event) => { if (track(event) && current.tap) current.tap(); });

  resize();
  for (let i = 1; i < MAX; i++) { x[i] = Math.random() * W; y[i] = Math.random() * H; }
  x[0] = area.cx;
  y[0] = area.cy;

  new ResizeObserver(() => {
    const page = canvas.getBoundingClientRect(), box = stage.getBoundingClientRect();
    if (Math.abs(page.width - W) > 1 || Math.abs(box.height - area.h) > 2) resize();
  }).observe(stage);
  calm.addEventListener('change', run);

  const look = (x, y) => Object.assign(tilt, { x, y, at: now });

  return { show, rest, look, get showing() { return Object.keys(arrangements).find((name) => arrangements[name] === current); }, get calm() { return calm.matches; } };
}
