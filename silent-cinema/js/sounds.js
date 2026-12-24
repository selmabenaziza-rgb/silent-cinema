/*
 * The sounds. There are no audio files: each function below works out a loop
 * sample by sample and returns it as numbers between -1 and 1.
 *
 * Every loop has to join up with itself without a click. Continuous noise is
 * cross-faded into its own beginning (seamless), and short events that run past
 * the end wrap round to the start (add).
 */
(function (root) {
  'use strict';

  const SAMPLE_RATE = 22050;
  const TAU = Math.PI * 2;

  // A small repeatable random generator, so the loops are the same every time.
  function random(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const between = (rnd, min, max) => min + rnd() * (max - min);

  // Two-pole filters (the well-known "Audio EQ Cookbook" formulas).
  function filter(type, frequency, q) {
    const w = (TAU * frequency) / SAMPLE_RATE;
    const cos = Math.cos(w);
    const alpha = Math.sin(w) / (2 * q);
    let b0, b1, b2;
    if (type === 'low') { b1 = 1 - cos; b0 = b2 = b1 / 2; }
    else if (type === 'high') { b1 = -(1 + cos); b0 = b2 = -b1 / 2; }
    else { b0 = alpha; b1 = 0; b2 = -alpha; } // band
    const a0 = 1 + alpha;
    const a1 = (-2 * cos) / a0;
    const a2 = (1 - alpha) / a0;
    b0 /= a0; b1 /= a0; b2 /= a0;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    return (x) => {
      const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = x; y2 = y1; y1 = y;
      return y;
    };
  }

  function seamless(length, next) {
    const fade = Math.floor(SAMPLE_RATE * 1.5);
    const raw = new Float32Array(length + fade);
    for (let i = 0; i < raw.length; i++) raw[i] = next(i);
    const out = raw.slice(0, length);
    for (let i = 0; i < fade; i++) {
      const t = (i / fade) * (Math.PI / 2);
      out[i] = raw[i] * Math.sin(t) + raw[length + i] * Math.cos(t);
    }
    return out;
  }

  // Mix a short event into a loop, wrapping past the end.
  function add(loop, startSeconds, seconds, sampleAt) {
    const start = Math.floor(startSeconds * SAMPLE_RATE);
    const count = Math.floor(seconds * SAMPLE_RATE);
    for (let i = 0; i < count; i++) {
      loop[(start + i) % loop.length] += sampleAt(i / SAMPLE_RATE, i);
    }
  }

  // A slow swell that fits a whole number of times into the loop.
  const swell = (i, length, times, phase) => 0.5 + 0.5 * Math.sin((TAU * times * i) / length + phase);

  // A soft echo, run twice round the loop so that its tail wraps too.
  function echo(loop, seconds, feedback, amount) {
    const delay = Math.floor(seconds * SAMPLE_RATE);
    const wet = new Float32Array(loop.length);
    for (let i = 0; i < loop.length * 2; i++) {
      const at = i % loop.length;
      const from = (at - delay + loop.length) % loop.length;
      wet[at] = loop[from] + wet[from] * feedback;
    }
    for (let i = 0; i < loop.length; i++) loop[i] += wet[i] * amount;
  }

  // Remove any constant offset, then set the loudness without ever clipping.
  function level(loop, loudness) {
    let mean = 0;
    for (const v of loop) mean += v;
    mean /= loop.length;
    let sum = 0, peak = 0;
    for (let i = 0; i < loop.length; i++) {
      const v = (loop[i] -= mean);
      sum += v * v;
      peak = Math.max(peak, Math.abs(v));
    }
    const gain = Math.min(loudness / Math.sqrt(sum / loop.length), 0.9 / peak);
    for (let i = 0; i < loop.length; i++) loop[i] *= gain;
    return loop;
  }

  // Film ticking through the gate at 16 frames a second, over a motor hum.
  function projector() {
    const rnd = random(1895);
    const seconds = 10;
    const length = seconds * SAMPLE_RATE;
    const body = filter('band', 420, 0.6);
    const air = filter('band', 1500, 0.7);
    const loop = seamless(length, () => {
      const n = rnd() * 2 - 1;
      return body(n) * 0.05 + air(n) * 0.02;
    });
    for (let i = 0; i < length; i++) {
      const t = i / SAMPLE_RATE;
      loop[i] += 0.035 * Math.sin(TAU * 50 * t) + 0.022 * Math.sin(TAU * 100 * t + 1) + 0.01 * Math.sin(TAU * 150 * t);
    }
    for (let frame = 0; frame < seconds * 16; frame++) {
      const at = frame / 16 + between(rnd, 0, 0.002);
      const strength = between(rnd, 0.75, 1);
      const claw = filter('band', between(rnd, 1050, 1250), 1.4);
      const shutter = filter('band', between(rnd, 520, 600), 1.2);
      add(loop, at, 0.045, (t) => claw(rnd() * 2 - 1) * Math.min(1, t / 0.0015) * Math.exp(-t * 130) * strength * 0.6);
      add(loop, at + 0.028, 0.05, (t) => shutter(rnd() * 2 - 1) * Math.min(1, t / 0.002) * Math.exp(-t * 100) * strength * 0.45);
    }
    return level(loop, 0.06);
  }

  // Steady rain with nearer drops tapping on the glass.
  function rain() {
    const rnd = random(1927);
    const seconds = 16;
    const length = seconds * SAMPLE_RATE;
    const low = filter('low', 5200, 0.6);
    const high = filter('high', 500, 0.6);
    const rumble = filter('low', 260, 0.6);
    const loop = seamless(length, (i) => {
      const n = rnd() * 2 - 1;
      const gust = 0.8 + 0.14 * swell(i, length, 2, 0) + 0.1 * swell(i, length, 5, 2);
      return (high(low(n)) * 0.28 + rumble(n) * 0.5) * gust;
    });
    for (let drop = 0; drop < seconds * 26; drop++) {
      const pitch = between(rnd, 900, 3200);
      const loud = Math.pow(rnd(), 3) * 0.3 + 0.02;
      const decay = between(rnd, 90, 220);
      add(loop, rnd() * seconds, 0.05, (t) => Math.sin(TAU * pitch * t * (1 + t * 3)) * Math.min(1, t / 0.001) * Math.exp(-t * decay) * loud);
    }
    return level(loop, 0.09);
  }

  // A room of low voices, too blurred to follow, with the odd cup.
  function cafe() {
    const rnd = random(1921);
    const seconds = 24;
    const loop = new Float32Array(seconds * SAMPLE_RATE);
    const vowels = [[700, 1150], [450, 1700], [320, 900], [560, 1450], [400, 800]];
    for (let voice = 0; voice < 11; voice++) {
      const base = voice % 2 ? between(rnd, 165, 215) : between(rnd, 95, 135);
      const distance = between(rnd, 0.35, 1);
      let at = rnd() * 3;
      while (at < seconds) {
        const syllables = Math.floor(between(rnd, 4, 13));
        let pitch = base * between(rnd, 1, 1.15);
        for (let s = 0; s < syllables; s++) {
          const long = between(rnd, 0.11, 0.24);
          const [f1, f2] = vowels[Math.floor(rnd() * vowels.length)];
          const first = filter('band', f1 * between(rnd, 0.92, 1.08), 5);
          const second = filter('band', f2 * between(rnd, 0.92, 1.08), 7);
          const from = pitch;
          pitch = Math.max(base * 0.85, pitch * between(rnd, 0.94, 1.03));
          const to = pitch;
          const loud = distance * between(rnd, 0.5, 1);
          let cycle = 0;
          add(loop, at, long, (t) => {
            const p = t / long;
            cycle = (cycle + (from + (to - from) * p) / SAMPLE_RATE) % 1;
            const buzz = 1 - 2 * cycle + (rnd() - 0.5) * 0.3;
            return (first(buzz) + second(buzz) * 0.45) * Math.pow(Math.sin(Math.PI * p), 0.8) * loud * 0.3;
          });
          at += long * between(rnd, 0.8, 1.1);
        }
        at += between(rnd, 0.5, 3.2);
      }
    }
    for (let cup = 0; cup < 9; cup++) {
      const at = rnd() * seconds;
      const pitch = between(rnd, 2300, 3600);
      const loud = between(rnd, 0.02, 0.06);
      for (const [ratio, part] of [[1, 1], [1.51, 0.5], [2.27, 0.25]]) {
        add(loop, at, 0.35, (t) => Math.sin(TAU * pitch * ratio * t) * Math.min(1, t / 0.001) * Math.exp(-t * 16 * ratio) * loud * part);
      }
    }
    echo(loop, 0.053, 0.5, 0.35);
    echo(loop, 0.087, 0.45, 0.3);
    const far = filter('low', 1900, 0.6);
    for (let i = 0; i < loop.length * 2; i++) {
      const v = far(loop[i % loop.length]);
      if (i >= loop.length) loop[i - loop.length] = v;
    }
    return level(loop, 0.07);
  }

  // A rooftop at night: crickets, a light wind and the sea a long way off.
  function night() {
    const rnd = random(1902);
    const seconds = 20;
    const length = seconds * SAMPLE_RATE;
    const wind = filter('low', 380, 0.7);
    const sea = filter('band', 650, 0.5);
    const loop = seamless(length, (i) => {
      const n = rnd() * 2 - 1;
      return wind(n) * (0.35 + 0.35 * swell(i, length, 1, 1)) + sea(n) * 0.2 * Math.pow(swell(i, length, 3, 0), 2);
    });
    for (const [pitch, every, loud] of [[4150, 0.8, 0.028], [4480, 1, 0.018], [3890, 1.25, 0.012]]) {
      const offset = rnd() * every;
      for (let c = 0; c < Math.round(seconds / every); c++) {
        if (rnd() < 0.14) continue;
        const at = offset + c * every + between(rnd, -0.03, 0.03) + 0.05;
        for (let pulse = 0; pulse < 3; pulse++) {
          add(loop, at + pulse * 0.045, 0.034, (t) => Math.sin(TAU * pitch * t) * Math.pow(Math.sin((Math.PI * t) / 0.034), 2) * loud);
        }
      }
    }
    return level(loop, 0.06);
  }

  // A slow piano in F: four chords and a few notes above them, never quite a tune.
  function piano() {
    const rnd = random(1925);
    const seconds = 48;
    const loop = new Float32Array(seconds * SAMPLE_RATE);
    const hertz = (note) => 440 * Math.pow(2, (note - 69) / 12);

    function strike(note, at, loud) {
      const f = hertz(note);
      const long = note < 55 ? 6 : 4.5;
      for (let h = 1; h <= 5 && f * h < 7000; h++) {
        // Turning a point round a circle is far quicker than calling Math.sin.
        const step = (TAU * f * h * (1 + 0.0004 * h * h)) / SAMPLE_RATE;
        const cos = Math.cos(step), sin = Math.sin(step);
        let x = 1, y = 0;
        const strength = (loud * [1, 0.42, 0.16, 0.08, 0.035][h - 1]);
        const fall = Math.exp((-(0.75 + 0.5 * h) * (f / 260 + 0.6)) / SAMPLE_RATE);
        let ring = strength;
        add(loop, at, long, (t) => {
          const nx = x * cos - y * sin;
          y = x * sin + y * cos;
          x = nx;
          ring *= fall;
          return y * ring * Math.min(1, t / 0.008) * Math.min(1, (long - t) / 0.4);
        });
      }
    }

    // Each bar: a bass note, a chord and the notes that sit well above it.
    const bars = [
      [41, [57, 60, 64], [72, 76, 77, 81]],
      [38, [57, 60, 65], [72, 74, 77, 81]],
      [46, [58, 62, 65], [74, 77, 79, 82]],
      [48, [58, 60, 64], [72, 74, 76, 79]],
    ];
    const barSeconds = 6;
    for (let b = 0; b < seconds / barSeconds; b++) {
      const [bass, chord, above] = bars[b % bars.length];
      const at = b * barSeconds;
      strike(bass, at + 0.01, 0.34);
      chord.forEach((note, i) => strike(note, at + 1.5 + i * 0.09 + rnd() * 0.02, between(rnd, 0.13, 0.17)));
      for (const beat of [0, 2.25, 3, 3.75, 4.5]) {
        if (rnd() < 0.42) continue;
        strike(above[Math.floor(rnd() * above.length)], at + beat + 0.02 + rnd() * 0.04, between(rnd, 0.13, 0.22));
      }
    }
    echo(loop, 0.113, 0.55, 0.16);
    echo(loop, 0.171, 0.5, 0.12);
    return level(loop, 0.075);
  }

  const api = { SAMPLE_RATE, SOUNDS: { projector, rain, cafe, night, piano } };
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else if (typeof WorkerGlobalScope !== 'undefined' && root instanceof WorkerGlobalScope) {
    // Loaded as a worker: make loops here so that the page never freezes.
    root.onmessage = ({ data: name }) => {
      const loop = api.SOUNDS[name]();
      root.postMessage({ name, loop }, [loop.buffer]);
    };
  } else {
    root.CinemaSounds = api;
  }
})(typeof self === 'undefined' ? this : self);
