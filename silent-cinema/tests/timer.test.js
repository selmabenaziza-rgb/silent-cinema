const test = require('node:test');
const assert = require('node:assert/strict');
const { createTimer, formatTime, cleanSettings } = require('../js/timer.js');

const MIN = 60_000;

// A clock the tests can move by hand.
function setup(settings, saved) {
  const clock = { t: 1_000_000 };
  const timer = createTimer({ now: () => clock.t, settings, saved });
  return { clock, timer };
}

function playToEnd({ clock, timer }) {
  timer.start();
  clock.t += timer.state().remaining;
  return timer.tick();
}

test('opens on a full focus reel, not running', () => {
  const { timer } = setup();
  const s = timer.state();
  assert.equal(s.phase, 'focus');
  assert.equal(s.status, 'idle');
  assert.equal(s.remaining, 25 * MIN);
});

test('counts down from the clock, not from the number of ticks', () => {
  const { clock, timer } = setup();
  timer.start();
  clock.t += 10 * MIN; // a throttled tab: no ticks for ten minutes
  assert.equal(timer.tick(), null);
  assert.equal(timer.state().remaining, 15 * MIN);
});

test('pausing holds the time and resuming continues from it', () => {
  const { clock, timer } = setup();
  timer.start();
  clock.t += 5 * MIN;
  timer.pause();
  clock.t += 60 * MIN;
  assert.equal(timer.state().remaining, 20 * MIN);
  assert.equal(timer.tick(), null);
  timer.start();
  clock.t += 1 * MIN;
  assert.equal(timer.state().remaining, 19 * MIN);
});

test('starting twice does not restart the reel', () => {
  const { clock, timer } = setup();
  timer.start();
  clock.t += 5 * MIN;
  timer.start();
  assert.equal(timer.state().remaining, 20 * MIN);
});

test('a finished focus reel is counted and leads to a short intermission', () => {
  const s = setup();
  const event = playToEnd(s);
  assert.deepEqual(event, { finished: 'focus', minutes: 25, next: 'short' });
  assert.equal(s.timer.state().phase, 'short');
  assert.equal(s.timer.state().status, 'idle');
  assert.equal(s.timer.state().reels, 1);
  assert.equal(s.timer.tick(), null, 'finishes only once');
});

test('the fourth reel leads to the long intermission, then the set starts over', () => {
  const s = setup();
  const order = [];
  for (let i = 0; i < 9; i++) order.push(playToEnd(s).next);
  assert.deepEqual(order, ['short', 'focus', 'short', 'focus', 'short', 'focus', 'long', 'focus', 'short']);
  assert.equal(s.timer.state().reels, 1);
});

test('auto-continue starts the next part by itself', () => {
  const s = setup({ autoContinue: true });
  playToEnd(s);
  assert.equal(s.timer.state().status, 'running');
  assert.equal(s.timer.state().remaining, 5 * MIN);
});

test('waking from a long sleep finishes one reel, not several', () => {
  const s = setup({ autoContinue: true });
  s.timer.start();
  s.clock.t += 8 * 60 * MIN;
  assert.equal(s.timer.tick().finished, 'focus');
  assert.equal(s.timer.tick(), null);
  assert.equal(s.timer.state().remaining, 5 * MIN);
});

test('skipping a focus reel does not count it', () => {
  const { timer } = setup();
  timer.start();
  timer.skip();
  assert.equal(timer.state().phase, 'short');
  assert.equal(timer.state().reels, 0);
  timer.skip();
  assert.equal(timer.state().phase, 'focus');
});

test('skipping the long intermission starts a new set', () => {
  const s = setup({ reelsPerSet: 1 });
  playToEnd(s);
  assert.equal(s.timer.state().phase, 'long');
  s.timer.skip();
  assert.equal(s.timer.state().phase, 'focus');
  assert.equal(s.timer.state().reels, 0);
});

test('rewinding returns to the start of the same part', () => {
  const { clock, timer } = setup();
  timer.start();
  clock.t += 5 * MIN;
  timer.reset();
  assert.equal(timer.state().status, 'idle');
  assert.equal(timer.state().remaining, 25 * MIN);
});

test('new lengths apply at once when idle, and after the current reel when running', () => {
  const a = setup();
  a.timer.configure({ focus: 50 });
  assert.equal(a.timer.state().remaining, 50 * MIN);

  const b = setup();
  b.timer.start();
  b.clock.t += 5 * MIN;
  b.timer.configure({ focus: 50 });
  assert.equal(b.timer.state().remaining, 20 * MIN);
  b.timer.reset();
  assert.equal(b.timer.state().remaining, 50 * MIN);
});

test('a finished reel reports the minutes it really ran', () => {
  const s = setup();
  s.timer.start();
  s.timer.configure({ focus: 50 });
  s.clock.t += 25 * MIN;
  assert.equal(s.timer.tick().minutes, 25);
});

test('a running reel survives a page reload', () => {
  const a = setup();
  a.timer.start();
  a.clock.t += 5 * MIN;
  const saved = JSON.parse(JSON.stringify(a.timer.save()));
  const clock = { t: a.clock.t + 2 * MIN };
  const timer = createTimer({ now: () => clock.t, saved });
  assert.equal(timer.state().status, 'running');
  assert.equal(timer.state().remaining, 18 * MIN);
});

test('damaged saved data falls back to a fresh reel', () => {
  for (const saved of [null, 7, {}, { phase: 'nope' }, { phase: 'focus', status: 'running', endsAt: 'x' },
    { phase: 'focus', status: 'paused', remaining: -5, duration: 1 },
    { phase: 'focus', status: 'running', endsAt: 9e15, duration: 25 * MIN }]) {
    const { timer } = setup(undefined, saved);
    assert.equal(timer.state().status, 'idle');
    assert.equal(timer.state().remaining, 25 * MIN);
  }
});

test('settings are kept inside sensible limits', () => {
  assert.deepEqual(cleanSettings({ focus: 0, short: 999, long: 'abc', reelsPerSet: 2.6, autoContinue: 1 }),
    { focus: 1, short: 180, long: 15, reelsPerSet: 3, autoContinue: true });
  assert.equal(cleanSettings({ focus: '' }).focus, 25);
});

test('time is shown rounded up, so a new reel reads 25:00 and the end reads 00:00', () => {
  assert.equal(formatTime(25 * MIN), '25:00');
  assert.equal(formatTime(25 * MIN - 1), '25:00');
  assert.equal(formatTime(999), '00:01');
  assert.equal(formatTime(0), '00:00');
  assert.equal(formatTime(-50), '00:00');
  assert.equal(formatTime(120 * MIN), '120:00');
});
