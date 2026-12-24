/*
 * The page: joins the timer, the rooms and the mixer to the buttons, and
 * remembers everything in this browser.
 */
(function () {
  'use strict';

  const { createTimer, formatTime } = window.CinemaTimer;
  const { createMixer, NAMES } = window.CinemaMixer;
  const { createStage, ROOM_IDS } = window.CinemaRooms;
  const $ = (id) => document.getElementById(id);
  const page = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  const LABELS = { projector: 'Projector', rain: 'Rain', cafe: 'Voices', night: 'Crickets', piano: 'Piano' };
  const ROOM_MIX = {
    auditorium: { projector: 55, rain: 0, cafe: 0, night: 0, piano: 55 },
    cafe: { projector: 0, rain: 65, cafe: 50, night: 0, piano: 25 },
    booth: { projector: 75, rain: 30, cafe: 0, night: 0, piano: 0 },
    rooftop: { projector: 25, rain: 0, cafe: 0, night: 70, piano: 0 },
  };

  /* ---------- Memory ---------- */

  const KEY = 'silent-cinema';

  function dayName(date = new Date()) {
    return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join('-');
  }

  function read() {
    try {
      const data = JSON.parse(localStorage.getItem(KEY));
      return data && typeof data === 'object' ? data : {};
    } catch {
      return {}; // storage is blocked or damaged: start fresh
    }
  }

  const percent = (value, fallback) => (Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : fallback);
  const stored = read();

  const memory = {
    room: ROOM_IDS.includes(stored.room) ? stored.room : 'auditorium',
    picture: typeof stored.picture === 'string' ? stored.picture.slice(0, 60) : '',
    master: percent(stored.master, 70),
    bell: stored.bell !== false,
    flicker: stored.flicker !== false,
    mixes: {},
    today: readToday(stored),
  };
  for (const room of ROOM_IDS) {
    memory.mixes[room] = {};
    for (const name of NAMES) memory.mixes[room][name] = percent(stored.mixes?.[room]?.[name], ROOM_MIX[room][name]);
  }

  function readToday(data) {
    const t = data.today;
    const good = t && t.day === dayName() && Number.isFinite(t.reels) && Number.isFinite(t.minutes);
    return good ? { day: t.day, reels: t.reels, minutes: t.minutes } : { day: dayName(), reels: 0, minutes: 0 };
  }

  // Yesterday's half-finished set is not picked up again, nor is a reel that
  // ran out more than an hour before the page was opened.
  function savedTimer() {
    const t = stored.timer;
    if (!t) return null;
    const fresh = t.status === 'running' ? t.endsAt > Date.now() - 3_600_000 : stored.timerDay === dayName();
    return fresh ? t : null;
  }

  const timer = createTimer({ settings: stored.settings, saved: savedTimer() });
  const mixer = createMixer();
  const stage = createStage($('back'), $('front'));

  function remember() {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        ...memory, settings: timer.state().settings, timer: timer.save(), timerDay: dayName(),
      }));
    } catch {
      // Nothing to do: the page works without it.
    }
  }

  /* ---------- The timer on the screen ---------- */

  const minutesText = (n) => `${n} ${n === 1 ? 'minute' : 'minutes'}`;
  let shownTime = '';

  function showTime(s) {
    const text = formatTime(s.remaining);
    if (text === shownTime) return;
    shownTime = text;
    const time = $('time');
    time.classList.toggle('long', text.length > 5);
    time.replaceChildren(...[...text].map((digit) => {
      const span = document.createElement('span');
      span.textContent = digit;
      if (digit === ':') span.className = 'colon';
      return span;
    }));
    const left = Math.ceil(s.remaining / 60_000);
    time.setAttribute('aria-label', s.remaining < 60_000 ? 'Less than a minute left' : `${minutesText(left)} left`);
    showTitle(s);
  }

  function showTitle(s) {
    const what = s.phase === 'focus' ? 'Reel' : 'Intermission';
    document.title = s.status === 'idle' ? 'Silent Cinema study room' : `${shownTime} ${what}${s.status === 'paused' ? ' (paused)' : ''}`;
  }

  function showState() {
    const s = timer.state();
    const { reelsPerSet } = s.settings;
    const focus = s.phase === 'focus';
    const screen = $('screen');
    const running = s.status === 'running';
    screen.dataset.look = focus ? (s.status === 'idle' ? 'card' : 'leader') : 'intermission';
    screen.classList.toggle('paused', s.status === 'paused');
    screen.toggleAttribute('data-running', running);

    const name = focus ? `Reel ${Math.min(s.reels + 1, reelsPerSet)} of ${reelsPerSet}` : s.phase === 'long' ? 'Long intermission' : 'Intermission';
    $('part').textContent = s.status === 'paused' ? `${name}, paused` : name;
    $('note').textContent = focus ? '' : s.phase === 'long' ? 'The set is finished. Rest properly.' : `Reel ${Math.min(s.reels + 1, reelsPerSet)} is next`;
    $('picture').parentElement.hidden = !focus;

    $('reels').replaceChildren(...Array.from({ length: reelsPerSet }, (_, i) => {
      const dot = document.createElement('i');
      if (i < s.reels) dot.className = 'done';
      return dot;
    }));

    $('main').textContent = running ? 'Pause' : s.status === 'paused' ? 'Resume' : focus ? 'Start reel' : 'Start intermission';
    $('skip').setAttribute('aria-label', focus ? 'Skip to the intermission' : 'Skip the intermission');
    $('rewind').disabled = s.status === 'idle';
    showTime(s);
    showTitle(s);
    showToday();
    draw();
  }

  function showToday() {
    if (memory.today.day !== dayName()) memory.today = readToday({});
    const { reels, minutes } = memory.today;
    const hours = Math.floor(minutes / 60);
    const time = hours ? `${hours} h ${minutes % 60} min` : `${minutes} min`;
    $('today').textContent = reels ? `Today: ${reels} ${reels === 1 ? 'reel' : 'reels'}, ${time}` : '';
  }

  let noticeTimer = 0;
  function announce(text, seconds = 7) {
    $('notice').textContent = text;
    $('notice').classList.add('on');
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => $('notice').classList.remove('on'), seconds * 1000);
  }

  function changed() {
    showState();
    remember();
  }

  function tick() {
    const event = timer.tick();
    if (!event) {
      showTime(timer.state());
      return;
    }
    if (event.finished === 'focus') {
      memory.today = readToday(read()); // another tab may have added to it
      memory.today.reels += 1;
      memory.today.minutes += event.minutes;
    }
    if (memory.bell) mixer.bell();
    const { settings } = timer.state();
    announce({
      focus: `Intermission is over. Next reel: ${minutesText(settings.focus)}.`,
      short: `Reel finished. Intermission: ${minutesText(settings.short)}.`,
      long: `The set is finished. Long intermission: ${minutesText(settings.long)}.`,
    }[event.next], 12);
    changed();
  }

  function startOrPause() {
    if (timer.state().status === 'running') timer.pause();
    else {
      if (memory.bell) mixer.wake(); // so that the bell may ring later
      timer.start();
    }
    changed();
  }

  const rewind = () => { timer.reset(); changed(); };
  const skip = () => { timer.skip(); changed(); };

  // Browsers slow timers down in hidden tabs, but not inside a worker.
  function everyQuarterSecond(run) {
    const code = 'setInterval(() => postMessage(0), 250)';
    try {
      const worker = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
      worker.onmessage = run;
      worker.onerror = () => { worker.onerror = null; setInterval(run, 250); };
    } catch {
      setInterval(run, 250);
    }
  }

  /* ---------- The room behind the screen ---------- */

  let dark = null; // set while the lights are down: when, and where the pointer was
  let turn = 0;
  let lastFrame = 0;

  function draw(now = performance.now()) {
    const s = timer.state();
    const running = s.status === 'running';
    const progress = s.phase === 'focus' ? 1 - s.remaining / s.duration : s.remaining / s.duration;
    const elapsed = (s.duration - s.remaining) / 1000;
    const steady = calm.matches ? Math.floor(elapsed) : elapsed;
    $('screen').style.setProperty('--sweep', `${((steady % 60) * 6).toFixed(1)}deg`);
    stage.move(calm.matches ? 4 : now / 1000, { running: running && !calm.matches, progress, turn });
  }

  function frame(now) {
    requestAnimationFrame(frame);
    if (now - lastFrame < 31) return; // about 30 pictures a second is plenty
    const seconds = Math.min(0.1, (now - lastFrame) / 1000);
    lastFrame = now;
    if (calm.matches) return; // tick() redraws once a second instead
    if (timer.state().status === 'running') turn += seconds * 1.6;
    draw(now);
  }

  function layout() {
    const house = $('house').getBoundingClientRect();
    const screen = $('screen').getBoundingClientRect();
    const desk = document.querySelector('.console').getBoundingClientRect();
    // With the lights down, the room reaches the bottom of the window.
    const bottom = dark ? house.height : desk.top - house.top;
    $('house').style.setProperty('--console', `${desk.height}px`);
    stage.layout(house.width, bottom, {
      x: screen.left - house.left, y: screen.top - house.top, w: screen.width, h: screen.height,
    });
    draw();
  }

  let moving = null;

  function enterRoom(room) {
    memory.room = room;
    page.dataset.room = room;
    for (const button of $('rooms').children) button.setAttribute('aria-pressed', String(button.dataset.room === room));
    showMix();
    mixer.setVolumes(mixLevels());
  }

  // Rooms change with an iris, the way silent films changed scenes.
  async function goTo(room) {
    if (room === memory.room) return;
    enterRoom(room);
    remember();
    moving?.cancel();
    if (calm.matches) {
      stage.show(room);
      draw();
      return;
    }
    const s = $('screen');
    const at = `at ${s.offsetLeft + s.offsetWidth / 2}px ${s.offsetTop + s.offsetHeight / 2}px`;
    const open = `circle(120% ${at})`;
    const shut = `circle(0% ${at})`;
    const scenery = $('scenery');
    try {
      const closing = scenery.animate({ clipPath: [open, shut] }, { duration: 380, easing: 'ease-in', fill: 'forwards' });
      moving = closing;
      await closing.finished;
      stage.show(memory.room);
      draw();
      closing.cancel();
      moving = scenery.animate({ clipPath: [shut, open] }, { duration: 560, easing: 'ease-out' });
    } catch {
      // Another room was chosen half way: that call finishes the job.
    }
  }

  /* ---------- Sound ---------- */

  function mixLevels() {
    return Object.fromEntries(NAMES.map((name) => [name, memory.mixes[memory.room][name] / 100]));
  }

  function setFader(input, value) {
    input.value = value;
    input.style.setProperty('--fill', `${value}%`);
  }

  function buildMixer() {
    for (const name of NAMES) {
      const row = document.createElement('div');
      row.className = 'fader';
      const label = document.createElement('label');
      const input = document.createElement('input');
      label.textContent = LABELS[name];
      label.htmlFor = input.id = `fader-${name}`;
      Object.assign(input, { type: 'range', min: 0, max: 100 });
      input.addEventListener('input', () => {
        const value = Number(input.value);
        memory.mixes[memory.room][name] = value;
        setFader(input, value);
        mixer.setVolumes({ [name]: value / 100 });
        remember();
      });
      row.append(label, input);
      $('faders').append(row);
    }
  }

  function showMix() {
    for (const name of NAMES) setFader($(`fader-${name}`), memory.mixes[memory.room][name]);
  }

  function toggleSound() {
    if (mixer.isPlaying()) mixer.stop();
    else if (!mixer.play()) announce('This browser cannot play the room sounds.');
    const on = mixer.isPlaying();
    $('sound').setAttribute('aria-pressed', String(on));
    $('sound-label').textContent = on ? 'Mute' : 'Play sound';
  }

  function openMixer(open) {
    $('mixer').hidden = !open;
    $('open-mixer').setAttribute('aria-expanded', String(open));
  }

  /* ---------- Lights and full screen ---------- */

  function lightsDown() {
    openMixer(false);
    document.activeElement?.blur();
    document.body.classList.add('lights-down');
    dark = { since: performance.now(), x: null, y: null };
    layout();
    announce('Move the mouse, tap or press any key to bring the lights up.', 3);
  }

  function lightsUp() {
    if (!dark) return;
    dark = null;
    document.body.classList.remove('lights-down');
    layout();
  }

  addEventListener('pointermove', (event) => {
    if (!dark || performance.now() - dark.since < 900) return;
    dark.x ??= event.clientX;
    dark.y ??= event.clientY;
    if (Math.hypot(event.clientX - dark.x, event.clientY - dark.y) > 12) lightsUp();
  });
  addEventListener('pointerdown', () => { if (dark && performance.now() - dark.since > 300) lightsUp(); });

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await page.requestFullscreen();
    } catch {
      announce('Full screen is not available here.');
    }
  }

  /* ---------- Buttons, fields and keys ---------- */

  $('main').addEventListener('click', startOrPause);
  $('rewind').addEventListener('click', rewind);
  $('skip').addEventListener('click', skip);
  $('sound').addEventListener('click', toggleSound);
  $('open-mixer').addEventListener('click', () => openMixer($('mixer').hidden));
  $('lights').addEventListener('click', lightsDown);
  $('fullscreen').addEventListener('click', toggleFullscreen);
  $('rooms').addEventListener('click', (event) => {
    const room = event.target.closest('button')?.dataset.room;
    if (room) goTo(room);
  });
  $('restore-mix').addEventListener('click', () => {
    memory.mixes[memory.room] = { ...ROOM_MIX[memory.room] };
    showMix();
    mixer.setVolumes(mixLevels());
    remember();
  });
  $('master').addEventListener('input', (event) => {
    memory.master = Number(event.target.value);
    setFader(event.target, memory.master);
    mixer.setMaster(memory.master / 100);
    remember();
  });
  $('picture').addEventListener('input', (event) => { memory.picture = event.target.value; remember(); });
  $('picture').addEventListener('keydown', (event) => { if (event.key === 'Enter') event.target.blur(); });
  addEventListener('pointerdown', (event) => {
    if (!$('mixer').hidden && !event.target.closest('.mixer, .sound')) openMixer(false);
  });

  const NUMBERS = ['focus', 'short', 'long', 'reelsPerSet'];

  function showSettings() {
    const { settings } = timer.state();
    for (const id of NUMBERS) $(id).value = settings[id];
    $('autoContinue').checked = settings.autoContinue;
    $('bell').checked = memory.bell;
    $('flicker').checked = memory.flicker;
  }

  for (const id of NUMBERS) {
    $(id).addEventListener('change', (event) => {
      // An empty box keeps the old length
      if (event.target.value !== '') timer.configure({ [id]: event.target.value });
      showSettings();
      changed();
    });
  }
  $('autoContinue').addEventListener('change', (event) => { timer.configure({ autoContinue: event.target.checked }); changed(); });
  $('bell').addEventListener('change', (event) => { memory.bell = event.target.checked; remember(); });
  $('flicker').addEventListener('change', (event) => {
    memory.flicker = event.target.checked;
    page.dataset.flicker = memory.flicker ? 'on' : 'off';
    remember();
  });
  $('open-settings').addEventListener('click', () => { showSettings(); $('settings').showModal(); });
  $('settings').addEventListener('click', (event) => { if (event.target === $('settings')) $('settings').close(); });

  addEventListener('keydown', (event) => {
    if (dark) {
      event.preventDefault();
      lightsUp();
      return;
    }
    if (event.key === 'Escape' && !$('mixer').hidden) {
      openMixer(false);
      $('open-mixer').focus();
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || $('settings').open) return;
    if (event.target.matches('input:not([type="range"])')) return;
    const key = event.key.toLowerCase();
    if (key === ' ') {
      if (event.target.closest('button')) return; // Space already presses it
      event.preventDefault();
      startOrPause();
    } else if (/^[1-4]$/.test(key)) goTo(ROOM_IDS[key - 1]);
    else if (key === 'm') toggleSound();
    else if (key === 'l') lightsDown();
    else if (key === 'n') skip();
    else if (key === 'r') rewind();
    else if (key === 'f' && document.fullscreenEnabled) toggleFullscreen();
  });

  /* ---------- Opening time ---------- */

  function makeGrain() {
    const size = 140;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const c = canvas.getContext('2d');
    const image = c.createImageData(size, size);
    for (let i = 0; i < image.data.length; i += 4) {
      image.data.fill(Math.random() * 255, i, i + 3);
      image.data[i + 3] = 90;
    }
    c.putImageData(image, 0, 0);
    $('grain').style.backgroundImage = `url(${canvas.toDataURL()})`;
  }

  function makeRays() {
    const paths = [];
    for (let i = 0; i < 18; i += 2) {
      const point = (k) => `${200 + Math.cos(Math.PI + (k * Math.PI) / 18) * 420} ${310 + Math.sin(Math.PI + (k * Math.PI) / 18) * 420}`;
      paths.push(`M200 310L${point(i)}L${point(i + 1)}Z`);
    }
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', paths.join(''));
    $('rays').append(path);
  }

  makeGrain();
  makeRays();
  buildMixer();
  $('picture').value = memory.picture;
  $('fullscreen').hidden = !document.fullscreenEnabled;
  page.dataset.flicker = memory.flicker ? 'on' : 'off';
  setFader($('master'), memory.master);
  mixer.setMaster(memory.master / 100);
  enterRoom(memory.room);
  stage.show(memory.room);
  showState();
  new ResizeObserver(layout).observe($('house'));
  new ResizeObserver(layout).observe($('screen'));
  layout();
  everyQuarterSecond(() => {
    tick();
    if (calm.matches) draw();
  });
  requestAnimationFrame(frame);
})();
