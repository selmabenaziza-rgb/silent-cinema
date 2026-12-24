/*
 * The timer. No page code in here, so it can be tested with Node.
 *
 * A set is made of focus "reels" with an intermission after each one, and a
 * long intermission after the last. The time left is always worked out from
 * the clock, so it stays right even when the browser slows a hidden tab down.
 */
(function (root) {
  'use strict';

  const MINUTE = 60_000;
  const DEFAULTS = { focus: 25, short: 5, long: 15, reelsPerSet: 4, autoContinue: false };
  const PHASES = ['focus', 'short', 'long'];

  function wholeNumber(value, min, max, fallback) {
    const n = value === '' || value === null ? NaN : Math.round(Number(value));
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  }

  function cleanSettings(input) {
    const s = { ...DEFAULTS, ...input };
    return {
      focus: wholeNumber(s.focus, 1, 180, DEFAULTS.focus),
      short: wholeNumber(s.short, 1, 180, DEFAULTS.short),
      long: wholeNumber(s.long, 1, 180, DEFAULTS.long),
      reelsPerSet: wholeNumber(s.reelsPerSet, 1, 12, DEFAULTS.reelsPerSet),
      autoContinue: Boolean(s.autoContinue),
    };
  }

  function formatTime(ms) {
    const seconds = Math.max(0, Math.ceil(ms / 1000));
    const two = (n) => String(n).padStart(2, '0');
    return `${two(Math.floor(seconds / 60))}:${two(seconds % 60)}`;
  }

  function createTimer({ now = Date.now, settings, saved } = {}) {
    let config = cleanSettings(settings);
    let phase = 'focus';
    let status = 'idle'; // idle, running or paused
    let reels = 0; // focus reels finished in this set
    let duration = config.focus * MINUTE;
    let remaining = duration; // used while idle or paused
    let endsAt = 0; // used while running

    restore(saved);

    function enter(nextPhase) {
      if (phase === 'long' && nextPhase === 'focus') reels = 0;
      phase = nextPhase;
      status = 'idle';
      duration = config[phase] * MINUTE;
      remaining = duration;
    }

    function timeLeft() {
      return status === 'running' ? Math.max(0, endsAt - now()) : remaining;
    }

    function start() {
      if (status === 'running') return;
      endsAt = now() + remaining;
      status = 'running';
    }

    function pause() {
      if (status !== 'running') return;
      remaining = timeLeft();
      status = 'paused';
    }

    // Call this often. It returns null, or what has just finished.
    function tick() {
      if (status !== 'running' || timeLeft() > 0) return null;
      const finished = phase;
      const minutes = Math.round(duration / MINUTE);
      if (finished === 'focus') {
        reels += 1;
        enter(reels >= config.reelsPerSet ? 'long' : 'short');
      } else {
        enter('focus');
      }
      if (config.autoContinue) start();
      return { finished, minutes, next: phase };
    }

    function skip() {
      enter(phase === 'focus' ? 'short' : 'focus');
    }

    function reset() {
      enter(phase);
    }

    function configure(changes) {
      config = cleanSettings({ ...config, ...changes });
      if (status === 'idle') enter(phase);
    }

    function save() {
      return { phase, status, reels, duration, remaining: timeLeft(), endsAt };
    }

    function restore(data) {
      if (!data || !PHASES.includes(data.phase)) return;
      const { status: was, duration: length, remaining: left } = data;
      if (!(length >= MINUTE && length <= 180 * MINUTE)) return;
      if (was === 'running') {
        if (!(data.endsAt > 0 && data.endsAt - now() <= length)) return;
      } else if (was === 'paused') {
        if (!(left > 0 && left <= length)) return;
      } else if (was !== 'idle') {
        return;
      }
      reels = wholeNumber(data.reels, 0, 12, 0);
      phase = data.phase;
      if (was === 'idle') {
        enter(phase);
        return;
      }
      status = was;
      duration = length;
      remaining = was === 'paused' ? left : length;
      endsAt = was === 'running' ? data.endsAt : 0;
    }

    function state() {
      return { phase, status, reels, duration, remaining: timeLeft(), settings: { ...config } };
    }

    return { start, pause, tick, skip, reset, configure, save, state };
  }

  const api = { createTimer, formatTime, cleanSettings, DEFAULTS };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CinemaTimer = api;
})(typeof self === 'undefined' ? this : self);
