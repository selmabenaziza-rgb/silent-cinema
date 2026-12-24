/*
 * The rooms. Each one is drawn around the cinema screen, wherever the page has
 * put it, so the same code works on a phone and on a wide monitor.
 *
 *   paint(c, view)            draws the room once, on the back canvas
 *   move(c, view, time, film) draws what moves, on the front canvas
 *
 * view holds: W (width), B (bottom of the room), S (the screen: x, y, w, h),
 * edge (the frame round the screen), low (where the screen's frame ends) and
 * wide (true when there is real space beside the screen).
 */
(function (root) {
  'use strict';

  const TAU = Math.PI * 2;
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

  function random(seed) {
    let s = seed;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  }

  function linear(c, x0, y0, x1, y1, colours) {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    colours.forEach((colour, i) => g.addColorStop(i / (colours.length - 1), colour));
    return g;
  }

  function box(c, x, y, w, h, fill, radius = 0) {
    c.fillStyle = fill;
    c.beginPath();
    c.roundRect(x, y, Math.max(0, w), Math.max(0, h), radius);
    c.fill();
  }

  function disc(c, x, y, r, fill) {
    c.fillStyle = fill;
    c.beginPath();
    c.arc(x, y, Math.max(0, r), 0, TAU);
    c.fill();
  }

  function glow(c, x, y, r, rgb, strength) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${strength})`);
    g.addColorStop(0.4, `rgba(${rgb},${strength * 0.35})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }

  function line(c, points, colour, width) {
    c.strokeStyle = colour;
    c.lineWidth = width;
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
  }

  /* ---------- The auditorium: green velvet and brass ---------- */

  const auditorium = {
    paint(c, { W, B, S, edge, low }) {
      box(c, 0, 0, W, B, '#0c2b21');

      // Side curtains
      const fold = clamp(W / 28, 26, 58);
      const velvet = ['#08241a', '#1d5a42', '#2f7a5a', '#164c37', '#061c15'];
      for (let x = 0; x < W; x += fold) {
        c.fillStyle = linear(c, x, 0, x + fold, 0, velvet);
        c.fillRect(x, 0, fold + 1, low + edge);
      }
      box(c, 0, 0, W, low + edge, linear(c, 0, 0, 0, low + edge, ['rgba(3,14,10,.55)', 'rgba(3,14,10,.05)', 'rgba(3,14,10,.45)']));

      // Swags along the top, each with a gold fringe
      const top = S.y - edge * 1.7;
      const count = Math.max(3, Math.round(W / 230));
      const w = W / count;
      for (let i = 0; i < count; i++) {
        const mid = (i + 0.5) * w;
        c.save();
        c.beginPath();
        c.moveTo(i * w - 2, -5);
        c.lineTo(i * w - 2, top * 0.42);
        c.quadraticCurveTo(mid, top * 1.55, (i + 1) * w + 2, top * 0.42);
        c.lineTo((i + 1) * w + 2, -5);
        c.closePath();
        c.fillStyle = linear(c, 0, 0, 0, top, ['#0a2c20', '#1b5940', '#2a7253']);
        c.fill();
        c.clip();
        for (let k = 1; k < 6; k++) {
          const y = (top * k) / 6;
          c.strokeStyle = k % 2 ? 'rgba(4,20,14,.55)' : 'rgba(120,190,155,.16)';
          c.lineWidth = top * 0.05;
          c.beginPath();
          c.moveTo(i * w, y * 0.2);
          c.quadraticCurveTo(mid, y * 1.6, (i + 1) * w, y * 0.2);
          c.stroke();
        }
        c.restore();
        c.strokeStyle = '#d3ab58';
        c.lineWidth = clamp(top * 0.05, 3, 6);
        c.beginPath();
        c.moveTo(i * w, top * 0.42);
        c.quadraticCurveTo(mid, top * 1.55, (i + 1) * w, top * 0.42);
        c.stroke();
      }
      for (let i = 0; i <= count; i++) {
        disc(c, i * w, top * 0.42, clamp(top * 0.09, 5, 10), '#b98d3e');
        line(c, [[i * w, top * 0.45], [i * w, top * 0.95]], '#b98d3e', clamp(top * 0.07, 4, 8));
      }

      // Stepped brass frame
      for (const [grow, colour] of [[1.45, '#6e4f1f'], [1.15, '#c79b48'], [0.85, '#4b3513'], [0.6, '#e2c078'], [0.3, '#120d08']]) {
        const g = edge * grow;
        box(c, S.x - g, S.y - g, S.w + g * 2, S.h + g * 2, colour, 3);
      }

      // Stage front with its row of footlights
      const stage = low + edge * 0.5;
      const lip = clamp((B - stage) * 0.16, 8, 22);
      box(c, 0, stage, W, B - stage, linear(c, 0, stage, 0, B, ['#2a1013', '#12070a']));
      box(c, 0, stage, W, lip, linear(c, 0, stage, 0, stage + lip, ['#8a5f33', '#4a2f18']));
      const lamps = Math.round(W / 56);
      for (let i = 0; i < lamps; i++) {
        const x = ((i + 0.5) * W) / lamps;
        glow(c, x, stage, 26, '255,222,150', 0.5);
        c.fillStyle = '#e2c078';
        c.beginPath();
        c.arc(x, stage + 2, 6, Math.PI, TAU);
        c.fill();
      }

      // Rows of seats, with three regulars already in their places
      const from = stage + lip;
      const deep = B - from;
      const rows = 3;
      const guests = { '0-0.7': 'bowler', '1-0.24': 'cloche', '1-0.8': 'bowler' };
      for (let r = 0; r < rows; r++) {
        const size = clamp(deep * (0.42 + r * 0.17), 18, 120);
        const y = from + deep * (0.16 + r * 0.29);
        const step = size * 0.98;
        const seats = Math.ceil(W / step) + 2;
        const first = W / 2 - (seats * step) / 2 + (r % 2 ? step / 2 : 0);
        for (const [key, hat] of Object.entries(guests)) {
          const [row, place] = key.split('-').map(Number);
          if (row !== r) continue;
          const seat = Math.round((W * place - first) / step - 0.5);
          guest(c, first + (seat + 0.5) * step, y - size * 0.14, size * 0.23, hat);
        }
        for (let i = 0; i < seats; i++) {
          const x = first + i * step;
          c.fillStyle = linear(c, 0, y, 0, y + size, ['#8a2f33', '#571a20', '#2a0c11']);
          c.beginPath();
          c.roundRect(x + size * 0.05, y, size * 0.88, size * 1.4, [size * 0.34, size * 0.34, 0, 0]);
          c.fill();
          c.strokeStyle = 'rgba(255,214,170,.42)';
          c.lineWidth = 1.5;
          c.beginPath();
          c.arc(x + size * 0.39, y + size * 0.34, size * 0.33, Math.PI, Math.PI * 1.5);
          c.lineTo(x + size * 0.59, y + size * 0.01);
          c.arc(x + size * 0.59, y + size * 0.34, size * 0.33, -Math.PI / 2, 0);
          c.stroke();
        }
      }
      box(c, 0, from, W, deep, linear(c, 0, from, 0, B, ['rgba(8,3,4,0)', 'rgba(8,3,4,.6)']));
    },

    move(c, { W, B, S, low, motes }, time, film) {
      const light = film.running ? 0.2 + 0.025 * Math.sin(time * 5.1) + 0.02 * Math.sin(time * 7.7) : 0.12;
      glow(c, S.x + S.w / 2, low, S.w * 0.85, '255,238,196', light);
      for (const m of motes) {
        const x = (m.x * W + Math.sin(time * 0.12 + m.p) * 30 + time * m.v * 5) % W;
        const y = ((m.y * B - time * m.v * 4) % B + B) % B;
        disc(c, x, y, m.r, `rgba(255,240,205,${0.12 + 0.2 * Math.abs(Math.sin(time * 0.3 + m.p))})`);
      }
    },
  };

  function guest(c, x, y, r, hat) {
    c.fillStyle = '#16090b';
    c.beginPath();
    c.ellipse(x, y + r * 1.9, r * 1.7, r * 1.2, 0, 0, TAU);
    c.fill();
    c.beginPath();
    c.ellipse(x, y - r * 0.2, r * 0.8, r, 0, 0, TAU);
    c.fill();
    c.beginPath();
    if (hat === 'bowler') {
      c.arc(x, y - r * 0.7, r * 0.86, Math.PI, TAU);
      c.fill();
      box(c, x - r * 1.3, y - r * 0.75, r * 2.6, r * 0.22, '#16090b', r * 0.1);
    } else {
      c.ellipse(x, y - r * 0.45, r * 0.98, r * 1.05, 0, Math.PI, TAU);
      c.fill();
      box(c, x - r * 1.08, y - r * 0.5, r * 2.16, r * 0.42, '#16090b', r * 0.2);
      disc(c, x + r * 0.75, y - r * 0.5, r * 0.28, '#5b2a2c');
    }
  }

  /* ---------- The rain café: a wide window on a wet street ---------- */

  function cafeWindow({ W, S, edge, low }) {
    const side = clamp(W * 0.035, 10, 60);
    return { x: side, y: Math.min(S.y * 0.42, 64), w: W - side * 2, bottom: low + edge * 0.6 };
  }

  // Everything outside the hanging screen and its two wooden rods
  function behindScreen(c, { W, B, S, edge }) {
    c.beginPath();
    c.rect(0, 0, W, B);
    c.rect(S.x - edge * 0.9, S.y - edge * 0.75, S.w + edge * 1.8, S.h + edge * 1.5);
    c.clip('evenodd');
  }

  function mullions(c, view) {
    const n = cafeWindow(view);
    const bars = Math.max(2, Math.round(n.w / 210));
    for (let i = 1; i < bars; i++) box(c, n.x + (n.w * i) / bars - 4, n.y, 8, n.bottom - n.y, '#5d2f2a');
    box(c, n.x, n.y + (n.bottom - n.y) * 0.24, n.w, 7, '#5d2f2a');
  }

  function pendant(c, x, y, size) {
    glow(c, x, y + size * 0.4, size * 5.5, '255,190,110', 0.42);
    line(c, [[x, -5], [x, y - size]], '#1d0d10', 3);
    disc(c, x, y + size * 0.15, size * 0.42, '#fff1cf');
    c.fillStyle = '#2f6b52';
    c.beginPath();
    c.moveTo(x - size * 0.28, y - size);
    c.lineTo(x + size * 0.28, y - size);
    c.quadraticCurveTo(x + size * 0.4, y - size * 0.35, x + size * 1.15, y + size * 0.1);
    c.lineTo(x - size * 1.15, y + size * 0.1);
    c.quadraticCurveTo(x - size * 0.4, y - size * 0.35, x - size * 0.28, y - size);
    c.fill();
  }

  function cups({ W, B, low, edge, wide }) {
    const top = counterTop({ B, low, edge });
    const size = clamp((B - low) * 0.26, 20, 46);
    return (wide ? [0.1, 0.17, 0.87] : [0.16, 0.84]).map((p) => ({ x: W * p, y: top + size * 0.12, size }));
  }

  const counterTop = ({ B, low, edge }) => low + edge * 0.6 + (B - low) * 0.32;

  const cafe = {
    paint(c, view) {
      const { W, B, S, edge, low } = view;
      const rnd = random(41);
      const n = cafeWindow(view);
      const tall = n.bottom - n.y;
      box(c, 0, 0, W, B, '#4a2228');

      // The street outside
      c.save();
      c.beginPath();
      c.rect(n.x, n.y, n.w, tall);
      c.clip();
      box(c, n.x, n.y, n.w, tall, linear(c, 0, n.y, 0, n.bottom, ['#182a38', '#31495a', '#4b5b64']));
      for (let x = n.x - 20; x < n.x + n.w;) {
        const bw = 60 + rnd() * 90;
        const bh = tall * (0.38 + rnd() * 0.42);
        box(c, x, n.bottom - bh, bw, bh, ['#14222d', '#1a2b37', '#101c26'][Math.floor(rnd() * 3)]);
        for (let wy = n.bottom - bh + 14; wy < n.bottom - 46; wy += 26) {
          for (let wx = x + 10; wx < x + bw - 14; wx += 20) {
            if (rnd() < 0.4) box(c, wx, wy, 9, 14, rnd() < 0.7 ? 'rgba(245,196,120,.6)' : 'rgba(180,205,200,.35)');
          }
        }
        x += bw + 4;
      }
      box(c, n.x, n.bottom - tall * 0.13, n.w, tall * 0.13, '#22333d');
      for (let i = 0; i < Math.round(W / 26); i++) {
        const colour = ['250,190,105', '233,120,96', '150,200,170', '250,225,170'][Math.floor(rnd() * 4)];
        const x = n.x + rnd() * n.w;
        const y = n.bottom - tall * (0.05 + rnd() * 0.3);
        const r = 6 + rnd() * 20;
        disc(c, x, y, r, `rgba(${colour},.2)`);
        disc(c, x, y, r * 0.72, `rgba(${colour},.16)`);
      }
      c.restore();
      mullions(c, view);
      c.strokeStyle = '#7a4038';
      c.lineWidth = 10;
      c.strokeRect(n.x, n.y, n.w, tall);

      // The counter
      const top = counterTop(view);
      box(c, 0, n.bottom, W, B - n.bottom, linear(c, 0, n.bottom, 0, B, ['#5a2a2c', '#2c1217']));
      box(c, 0, top, W, B - top, linear(c, 0, top, 0, B, ['#6b3d25', '#2f190f']));
      box(c, 0, top, W, clamp((B - top) * 0.18, 8, 18), linear(c, 0, top, 0, top + 16, ['#c98a4e', '#8f5a31']));
      for (let x = 24; x < W; x += 62) box(c, x, top + (B - top) * 0.34, 38, B - top, 'rgba(20,8,5,.28)', 4);

      for (const cup of cups(view)) {
        const s = cup.size;
        c.fillStyle = '#d8c6a2';
        c.beginPath();
        c.ellipse(cup.x, cup.y, s * 0.85, s * 0.13, 0, 0, TAU);
        c.fill();
        c.strokeStyle = '#f0e2c4';
        c.lineWidth = s * 0.1;
        c.beginPath();
        c.arc(cup.x + s * 0.5, cup.y - s * 0.42, s * 0.18, -1.4, 1.6);
        c.stroke();
        c.fillStyle = linear(c, cup.x - s * 0.5, 0, cup.x + s * 0.5, 0, ['#fff5dd', '#efe0c0', '#bda57c']);
        c.beginPath();
        c.moveTo(cup.x - s * 0.5, cup.y - s * 0.68);
        c.bezierCurveTo(cup.x - s * 0.45, cup.y + s * 0.08, cup.x + s * 0.45, cup.y + s * 0.08, cup.x + s * 0.5, cup.y - s * 0.68);
        c.fill();
        c.fillStyle = '#3a1d12';
        c.beginPath();
        c.ellipse(cup.x, cup.y - s * 0.68, s * 0.5, s * 0.09, 0, 0, TAU);
        c.fill();
      }

      // The screen hangs from the ceiling on two cords
      for (const x of [S.x + S.w * 0.24, S.x + S.w * 0.76]) line(c, [[x, 0], [x, S.y]], '#e6d3a8', 2);
      box(c, S.x - edge * 0.35, S.y - edge * 0.35, S.w + edge * 0.7, S.h + edge * 0.7, '#1a0c0e', 2);
      for (const y of [S.y - edge * 0.75, S.y + S.h + edge * 0.1]) {
        box(c, S.x - edge * 0.9, y, S.w + edge * 1.8, edge * 0.65, linear(c, 0, y, 0, y + edge * 0.65, ['#b5773f', '#5e3519']), edge * 0.3);
      }
    },

    move(c, view, time) {
      const { W, S, drops, wide } = view;
      const n = cafeWindow(view);
      const tall = n.bottom - n.y;
      c.save();
      behindScreen(c, view);
      c.save();
      c.beginPath();
      c.rect(n.x, n.y, n.w, tall);
      c.clip();
      c.strokeStyle = 'rgba(205,225,235,.26)';
      c.lineWidth = 1.2;
      c.beginPath();
      for (const d of drops) {
        const y = n.y + ((d.y * tall + time * (420 + d.v * 260)) % (tall + 40)) - 30;
        const x = n.x + d.x * n.w - (y - n.y) * 0.08;
        c.moveTo(x, y);
        c.lineTo(x - 1.6, y + 18 + d.v * 12);
      }
      c.stroke();
      // Slow beads running down the glass
      for (let i = 0; i < drops.length; i += 3) {
        const d = drops[i];
        const y = n.y + ((d.y * tall + time * (5 + d.v * 16)) % tall);
        const x = n.x + ((d.x * 7) % 1) * n.w + Math.sin(y * 0.05 + d.p) * 3;
        line(c, [[x, y - 26], [x, y]], 'rgba(215,232,238,.13)', 2);
        disc(c, x, y, 1.8 + d.v * 1.3, 'rgba(228,240,244,.5)');
      }
      c.restore();
      mullions(c, view);
      c.restore();

      for (const cup of cups(view)) {
        for (const k of [-0.16, 0.12]) {
          c.beginPath();
          for (let i = 0; i <= 10; i++) {
            const p = i / 10;
            const x = cup.x + cup.size * (k + Math.sin(p * 5 - time * 1.1 + k * 9 + cup.x) * 0.16 * p);
            const y = cup.y - cup.size * (0.78 + p * 1.1);
            if (i) c.lineTo(x, y); else c.moveTo(x, y);
          }
          c.strokeStyle = 'rgba(255,246,228,.2)';
          c.lineWidth = cup.size * 0.1;
          c.stroke();
        }
      }
      const size = wide ? clamp(S.x * 0.13, 20, 40) : 20;
      for (const p of wide ? [S.x * 0.45, W - S.x * 0.45] : [W * 0.13, W * 0.87]) {
        pendant(c, p, wide ? S.y + size * 1.6 : Math.max(size * 2.4, S.y * 0.55), size);
      }
    },
  };

  /* ---------- The projection booth: the show from the other side ---------- */

  function projectorPlace({ W, B, S, low, edge, wide }) {
    if (wide) {
      const s = Math.min((S.x - edge * 2.4) / 300, (B - 80) / 350);
      return { x: (S.x - edge * 1.6) / 2 - 150 * s, y: B - 352 * s, s };
    }
    const s = Math.min((B - low - edge * 1.8) / 345, (W * 0.62) / 300);
    return { x: W * 0.03, y: B - 350 * s, s };
  }

  function filmReel(c, x, y, r, full, turn) {
    disc(c, x, y, r * (0.28 + 0.62 * full), '#2b1b12');
    c.strokeStyle = 'rgba(214,170,96,.25)';
    c.lineWidth = 1;
    for (let k = 1; k < 4; k++) {
      c.beginPath();
      c.arc(x, y, r * (0.28 + 0.62 * full * (k / 4)), 0, TAU);
      c.stroke();
    }
    c.save();
    c.translate(x, y);
    c.rotate(turn);
    c.strokeStyle = '#c9ccc2';
    c.lineWidth = r * 0.075;
    c.beginPath();
    c.arc(0, 0, r * 0.95, 0, TAU);
    c.stroke();
    for (let i = 0; i < 5; i++) {
      c.rotate(TAU / 5);
      box(c, -r * 0.06, -r * 0.92, r * 0.12, r * 0.75, '#c9ccc2');
    }
    disc(c, 0, 0, r * 0.22, '#e2c078');
    disc(c, 0, 0, r * 0.07, '#2b1b12');
    c.restore();
  }

  const booth = {
    paint(c, view) {
      const { W, B, S, edge, low, wide } = view;
      const rnd = random(77);
      box(c, 0, 0, W, B, linear(c, 0, 0, 0, B, ['#6f4c22', '#a3742f', '#7a5326']));
      for (let x = 0; x < W; x += 74) box(c, x, 0, 2, B, 'rgba(45,25,8,.4)');
      glow(c, W * 0.5, S.y + S.h * 0.4, Math.max(W, B) * 0.62, '255,214,130', 0.35);
      box(c, 0, 0, W, B, linear(c, 0, 0, 0, B, ['rgba(35,18,6,.55)', 'rgba(35,18,6,0)', 'rgba(35,18,6,.45)']));

      // The bench
      const bench = low + edge + (B - low) * (wide ? 0.36 : 0.55);
      box(c, 0, bench, W, B - bench, linear(c, 0, bench, 0, B, ['#4b2d17', '#24130a']));
      box(c, 0, bench, W, 7, '#8d5b2c');

      // The window the film is thrown through
      const g = edge * 1.7;
      box(c, S.x - g, S.y - g, S.w + g * 2, S.h + g * 2, linear(c, S.x, S.y, S.x + S.w, S.y + S.h, ['#f0d391', '#a87a34', '#d9b35f', '#765021']), edge * 0.9);
      box(c, S.x - edge * 0.45, S.y - edge * 0.45, S.w + edge * 0.9, S.h + edge * 0.9, '#1c1009', 4);
      const across = 6, down = 4, m = edge * 1.08;
      const bolt = (x, y) => { disc(c, x, y, edge * 0.24, '#5c3d17'); disc(c, x - 0.7, y - 0.7, edge * 0.16, '#f3dca4'); };
      for (let i = 0; i <= across; i++) {
        const x = S.x - m + ((S.w + m * 2) * i) / across;
        bolt(x, S.y - m);
        bolt(x, S.y + S.h + m);
      }
      for (let i = 1; i < down; i++) {
        const y = S.y - m + ((S.h + m * 2) * i) / down;
        bolt(S.x - m, y);
        bolt(S.x + S.w + m, y);
      }

      // Film drying on a line
      const strips = wide ? [0.835, 0.868, 0.93, 0.965] : [0.58, 0.68, 0.79, 0.9];
      const lineY = wide ? 76 : 62;
      const hang = wide ? B * 0.3 : S.y - edge * 2.1 - lineY;
      line(c, [[wide ? S.x + S.w + g + 10 : W * 0.5, lineY - 4], [W, lineY]], '#2a180b', 2);
      if (hang > 24) {
        for (const p of strips) {
          const h = hang * (0.7 + rnd() * 0.3);
          const x = W * p;
          box(c, x, lineY, 22, h, '#24150c');
          for (let y = lineY + 5; y < lineY + h - 14; y += 18) box(c, x + 5, y, 12, 13, `rgba(240,214,160,${0.35 + rnd() * 0.4})`);
          for (let y = lineY + 3; y < lineY + h - 3; y += 6) {
            box(c, x + 1.5, y, 2, 3, '#c99c50');
            box(c, x + 18.5, y, 2, 3, '#c99c50');
          }
        }
      }

      // Stacks of film cans on the bench
      const cans = wide ? [0.84, 0.94] : [0.76, 0.93];
      const canW = wide ? clamp(W * 0.085, 60, 120) : W * 0.16;
      cans.forEach((p, k) => {
        let y = bench + (B - bench) * 0.45;
        const many = wide ? 6 - k * 2 : 3 - k;
        for (let i = 0; i < many; i++) {
          const w = canW * (0.86 + rnd() * 0.14);
          const h = canW * 0.17;
          const x = W * p - w / 2 + (rnd() - 0.5) * 6;
          const tone = [['#dcd6c2', '#8d8a7c'], ['#e2c078', '#8a6428'], ['#4f8468', '#214634']][Math.floor(rnd() * 3)];
          box(c, x, y - h, w, h, linear(c, x, 0, x + w, 0, [tone[1], tone[0], tone[1]]), 3);
          box(c, x, y - h * 0.62, w, 1.5, 'rgba(30,15,5,.45)');
          box(c, x + w * 0.34, y - h * 0.5, w * 0.3, h * 0.36, '#f4ead0', 1);
          y -= h + 1;
        }
      });

      // The projector itself, without its reels
      const p = projectorPlace(view);
      c.save();
      c.translate(p.x, p.y);
      c.scale(p.s, p.s);
      line(c, [[120, 300], [70, 352]], '#1a100a', 12);
      line(c, [[180, 300], [230, 352]], '#1a100a', 12);
      line(c, [[165, 150], [98, 72]], '#2c2119', 12);
      line(c, [[165, 230], [90, 262]], '#2c2119', 12);
      box(c, 18, 126, 112, 92, linear(c, 0, 126, 0, 218, ['#3e6a55', '#1f4032', '#122a20']), 10);
      box(c, 48, 98, 52, 30, '#1f4032', 4);
      for (let i = 0; i < 4; i++) box(c, 34 + i * 22, 150, 9, 40, '#0b1a14', 4);
      box(c, 122, 116, 92, 190, linear(c, 122, 0, 214, 0, ['#4d8068', '#2b5744', '#163528']), 8);
      box(c, 130, 124, 76, 174, 'rgba(0,0,0,.16)', 5);
      box(c, 210, 156, 44, 40, linear(c, 0, 156, 0, 196, ['#f3dca4', '#b98d3e', '#6e4f1f']), 3);
      box(c, 252, 162, 28, 28, linear(c, 0, 162, 0, 190, ['#fff0c4', '#c79b48', '#7a5722']), 3);
      disc(c, 168, 176, 21, '#c79b48');
      disc(c, 168, 176, 14, '#fff0c4');
      disc(c, 168, 256, 12, '#c79b48');
      box(c, 104, 298, 130, 14, '#c79b48', 4);
      c.restore();
    },

    move(c, view, time, film) {
      const { S, low, edge, wide } = view;
      const p = projectorPlace(view);
      const frame = S.x - edge * 1.7;
      const at = (x, y) => [p.x + x * p.s, p.y + y * p.s];
      const [lx, ly] = at(280, 176);
      const light = film.running ? 0.44 + 0.04 * Math.sin(time * 5.7) + 0.03 * Math.sin(time * 8.3) : 0.14;
      if (wide) {
        const g = c.createLinearGradient(lx, 0, frame, 0);
        g.addColorStop(0, `rgba(255,240,196,${light})`);
        g.addColorStop(1, `rgba(255,240,196,${light * 0.45})`);
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(lx, ly - 7 * p.s);
        c.lineTo(frame, Math.max(S.y, ly - S.h * 0.16));
        c.lineTo(frame, Math.min(low, ly + S.h * 0.16));
        c.lineTo(lx, ly + 7 * p.s);
        c.fill();
      }
      glow(c, lx, ly, 60 * p.s, '255,240,196', light);

      // The top reel empties and the bottom one fills as the time runs out
      const [ax, ay] = at(98, 66);
      const [bx, by] = at(84, 268);
      const turn = film.turn;
      line(c, [at(152, 40), at(186, 118)], '#2b1b12', 4 * p.s);
      filmReel(c, ax, ay, 64 * p.s, 1 - film.progress * 0.85, turn * 0.8);
      filmReel(c, bx, by, 56 * p.s, 0.15 + film.progress * 0.85, turn);
    },
  };

  /* ---------- The rooftop: a white town, the sea and a summer night ---------- */

  function rooftopLines({ B, S, low, edge }) {
    const wall = B - clamp((B - low) * 0.34, 26, 60);
    return { sea: S.y + S.h * 0.62, town: S.y + S.h * 0.78, wall, pole: S.y - edge * 1.6 };
  }

  function bulbs({ W, S, edge, wide }) {
    const list = [];
    const y0 = S.y - edge * 1.4;
    const string = (x0, x1, y1, sag) => {
      const many = Math.max(4, Math.round(Math.abs(x1 - x0) / 38));
      for (let i = 0; i <= many; i++) {
        const p = i / many;
        list.push([x0 + (x1 - x0) * p, y0 + (y1 - y0) * p + Math.sin(Math.PI * p) * sag]);
      }
    };
    const l = S.x - edge * 0.7, r = S.x + S.w + edge * 0.7;
    const cut = [];
    string(l, -10, y0 + (wide ? 34 : 8), wide ? 46 : 6);
    cut.push(list.length);
    string(r, W + 10, y0 + (wide ? 34 : 8), wide ? 46 : 6);
    return { list, cut: cut[0] };
  }

  const rooftop = {
    paint(c, view) {
      const { W, B, S, edge, low, wide } = view;
      const rnd = random(1902);
      const L = rooftopLines(view);
      box(c, 0, 0, W, B, linear(c, 0, 0, 0, L.sea, ['#101d4a', '#2a3f82', '#6d6fa8', '#e2a08c']));
      const moon = wide ? [W * 0.9, S.y + 40, 30] : [W * 0.83, S.y * 0.62, 20];
      glow(c, moon[0], moon[1], moon[2] * 5, '255,244,214', 0.4);
      disc(c, ...moon, '#fdf3d6');
      disc(c, moon[0] - moon[2] * 0.3, moon[1] - moon[2] * 0.2, moon[2] * 0.18, 'rgba(200,180,140,.35)');
      disc(c, moon[0] + moon[2] * 0.35, moon[1] + moon[2] * 0.3, moon[2] * 0.24, 'rgba(200,180,140,.3)');

      // The bay, with the moon on the water
      box(c, 0, L.sea, W, B - L.sea, linear(c, 0, L.sea, 0, L.town + 60, ['#7f86b4', '#34498a', '#1f2f68']));
      for (let i = 0; i < 26; i++) {
        const y = L.sea + 4 + rnd() * (L.town - L.sea + 14);
        const w = 8 + rnd() * 30;
        box(c, moon[0] - w / 2 + (rnd() - 0.5) * 44, y, w, 1.6, 'rgba(255,243,212,.5)');
      }

      // White houses stepping down to the shore
      for (let layer = 0; layer < 3; layer++) {
        const base = L.town + (L.wall - L.town) * [0.12, 0.42, 0.78][layer];
        const size = clamp(W / 22, 34, 62) * (0.75 + layer * 0.25);
        const tones = [['#8f98c4', '#7480b2'], ['#b3b8d8', '#8d97c4'], ['#d9daea', '#a9afd2']][layer];
        for (let x = -rnd() * size; x < W;) {
          const w = size * (0.8 + rnd() * 0.8);
          const h = size * (0.6 + rnd() * 1.1);
          const y = base - h;
          box(c, x, y, w, B - y, linear(c, x, 0, x + w, 0, [tones[0], tones[1]]));
          box(c, x - 2, y - 3, w + 4, 5, tones[0]);
          if (rnd() < 0.2) {
            c.fillStyle = linear(c, x, 0, x + w, 0, [tones[0], tones[1]]);
            c.beginPath();
            c.arc(x + w / 2, y - 2, w * 0.33, Math.PI, TAU);
            c.fill();
          }
          for (let wy = y + size * 0.22; wy < base + size * 0.3; wy += size * 0.42) {
            for (let wx = x + size * 0.16; wx < x + w - size * 0.24; wx += size * 0.36) {
              if (rnd() > 0.62) continue;
              const lit = rnd() < 0.45;
              c.fillStyle = lit ? '#ffcf7d' : '#3f5190';
              c.beginPath();
              c.roundRect(wx, wy, size * 0.15, size * 0.22, [size * 0.08, size * 0.08, 0, 0]);
              c.fill();
            }
          }
          x += w + 1;
        }
      }
      box(c, 0, L.town, W, B - L.town, linear(c, 0, L.town, 0, B, ['rgba(20,30,80,.05)', 'rgba(14,20,60,.6)']));

      // Two poles, a sheet and the strings of lights
      for (const x of [S.x - edge * 0.7, S.x + S.w + edge * 0.7]) box(c, x - 4, L.pole, 8, B - L.pole, linear(c, x - 4, 0, x + 4, 0, ['#7b5a3a', '#3a2718']));
      box(c, S.x - edge * 0.4, S.y - edge * 0.4, S.w + edge * 0.8, S.h + edge * 0.8, '#0f1638', 2);
      const lights = bulbs(view);
      line(c, lights.list.slice(0, lights.cut), '#0f1638', 1.5);
      line(c, lights.list.slice(lights.cut), '#0f1638', 1.5);

      // Our own rooftop: a low wall and two deck chairs
      box(c, 0, L.wall, W, B - L.wall, linear(c, 0, L.wall, 0, B, ['#2a3a78', '#141d48']));
      box(c, 0, L.wall - 6, W, 11, '#5568ab', 2);
      const chair = clamp((B - low) * 0.62, 40, 96);
      for (const [p, flip] of wide ? [[0.1, 1], [0.2, 1]] : [[0.14, 1]]) deckChair(c, W * p, B - 4, chair, flip);
    },

    move(c, view, time) {
      const { W, B, low, stars, wide } = view;
      const L = rooftopLines(view);
      for (const s of stars) {
        const y = s.y * L.sea * 0.8;
        disc(c, s.x * W, y, s.r, `rgba(255,248,226,${(0.35 + 0.55 * Math.abs(Math.sin(time * s.v + s.p))) * (1 - s.y * 0.7)})`);
      }
      bulbs(view).list.forEach(([x, y], i) => {
        const on = 0.75 + 0.25 * Math.sin(time * 0.9 + i * 1.7);
        glow(c, x, y + 6, 24, '255,206,120', 0.5 * on);
        disc(c, x, y + 6, 4, `rgba(255,236,184,${0.7 + 0.3 * on})`);
      });
      cat(c, W * (wide ? 0.88 : 0.84), L.wall - 5, clamp((B - low) * 0.26, 17, 38), time);
    },
  };

  function deckChair(c, x, y, s, flip) {
    c.save();
    c.translate(x, y);
    c.scale(flip, 1);
    c.lineCap = 'round';
    line(c, [[-s * 0.35, 0], [s * 0.42, -s * 0.52]], '#caa36c', s * 0.06);
    line(c, [[s * 0.4, 0], [-s * 0.48, -s * 0.95]], '#e0bb82', s * 0.06);
    for (const [k, colour] of [[0, '#c2483f'], [1, '#f1e2c0'], [2, '#c2483f'], [3, '#f1e2c0']]) {
      c.strokeStyle = colour;
      c.lineWidth = s * 0.075;
      c.beginPath();
      c.moveTo(-s * 0.46 + k * s * 0.07, -s * 0.95 + k * s * 0.035);
      c.quadraticCurveTo(-s * 0.08 + k * s * 0.05, -s * 0.08 + k * s * 0.02, s * 0.4 + k * s * 0.025, -s * 0.52 + k * s * 0.055);
      c.stroke();
    }
    c.lineCap = 'butt';
    c.restore();
  }

  function cat(c, x, y, s, time) {
    c.fillStyle = c.strokeStyle = '#0c1233';
    const sway = Math.sin(time * 0.8) * 0.3;
    c.lineWidth = s * 0.15;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x + s * 0.35, y - s * 0.05);
    c.bezierCurveTo(x + s * 0.9, y + s * 0.1, x + s * (0.7 + sway), y + s * 0.75, x + s * (1 + sway), y + s * 0.8);
    c.stroke();
    c.lineCap = 'butt';
    c.beginPath();
    c.ellipse(x, y - s * 0.42, s * 0.42, s * 0.55, 0, 0, TAU);
    c.fill();
    disc(c, x - s * 0.08, y - s * 1.08, s * 0.31, '#0c1233');
    for (const k of [-1, 1]) {
      c.beginPath();
      c.moveTo(x - s * 0.08 + k * s * 0.3, y - s * 1.18);
      c.lineTo(x - s * 0.08 + k * s * 0.27, y - s * 1.58);
      c.lineTo(x - s * 0.08 + k * s * 0.03, y - s * 1.33);
      c.fill();
    }
  }

  /* ---------- Putting a room on the page ---------- */

  const ROOMS = { auditorium, cafe, booth, rooftop };

  function createStage(back, front) {
    const b = back.getContext('2d');
    const f = front.getContext('2d');
    let name = 'auditorium';
    let view = null;

    function layout(width, bottom, screen) {
      const ratio = Math.min(2, root.devicePixelRatio || 1);
      for (const canvas of [back, front]) {
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(bottom * ratio);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${bottom}px`;
        canvas.getContext('2d').setTransform(ratio, 0, 0, ratio, 0, 0);
      }
      const rnd = random(7);
      const many = (n) => Array.from({ length: n }, () => ({ x: rnd(), y: rnd(), v: rnd(), p: rnd() * TAU, r: 0.6 + rnd() * 1.3 }));
      const edge = clamp(screen.w * 0.035, 9, 26);
      view = {
        W: width, B: bottom, S: screen, edge,
        low: screen.y + screen.h + edge,
        wide: screen.x > 170,
        motes: many(46), drops: many(Math.round(clamp(width / 7, 60, 190))), stars: many(Math.round(clamp(width / 8, 50, 150))),
      };
      paint();
    }

    function paint() {
      if (!view) return;
      b.clearRect(0, 0, view.W, view.B);
      ROOMS[name].paint(b, view);
    }

    function show(next) {
      name = next in ROOMS ? next : 'auditorium';
      paint();
    }

    function move(time, film) {
      if (!view) return;
      f.clearRect(0, 0, view.W, view.B);
      ROOMS[name].move(f, view, time, film);
    }

    return { layout, show, move };
  }

  root.CinemaRooms = { createStage, ROOM_IDS: Object.keys(ROOMS) };
})(self);
