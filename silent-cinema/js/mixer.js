/*
 * The mixer: plays the loops from sounds.js at the volumes it is given.
 * A loop is only made the first time it is needed.
 */
(function (root) {
  'use strict';

  const { SAMPLE_RATE, SOUNDS } = root.CinemaSounds;
  const NAMES = Object.keys(SOUNDS);

  function createMixer() {
    let context = null;
    let master = null;
    let playing = false;
    let masterVolume = 0.7;
    const volumes = Object.fromEntries(NAMES.map((name) => [name, 0]));
    const channels = {}; // name -> { gain, source }
    const loops = {}; // name -> promise of an AudioBuffer

    // Browsers only allow sound after a click or key press, so call this from one.
    function wake() {
      if (!context) {
        const Context = root.AudioContext || root.webkitAudioContext;
        if (!Context) return false;
        context = new Context();
        master = context.createGain();
        master.gain.value = 0;
        const limiter = context.createDynamicsCompressor();
        limiter.threshold.value = -10;
        limiter.ratio.value = 8;
        master.connect(limiter).connect(context.destination);
      }
      if (context.state !== 'running') context.resume().catch(() => {});
      return true;
    }

    // Our ears hear loudness on a curve; squaring makes a slider feel even.
    const curve = (volume) => volume * volume * 1.6;

    function glide(param, value, seconds) {
      param.cancelScheduledValues(context.currentTime);
      param.setTargetAtTime(value, context.currentTime, seconds / 3);
    }

    function getLoop(name) {
      loops[name] ??= makeLoop(name).then((samples) => {
        const buffer = context.createBuffer(1, samples.length, SAMPLE_RATE);
        buffer.copyToChannel(samples, 0);
        return buffer;
      });
      return loops[name];
    }

    async function updateChannel(name) {
      const wanted = () => playing && volumes[name] > 0;
      if (!context) return;
      if (!channels[name] && wanted()) {
        const buffer = await getLoop(name);
        // Things may have changed while the loop was being made.
        if (!channels[name] && wanted()) {
          const gain = context.createGain();
          gain.gain.value = 0;
          const source = context.createBufferSource();
          source.buffer = buffer;
          source.loop = true;
          source.connect(gain).connect(master);
          source.start(0, Math.random() * buffer.duration);
          channels[name] = { gain, source };
        }
      }
      const channel = channels[name];
      if (channel) glide(channel.gain.gain, wanted() ? curve(volumes[name]) : 0, 0.6);
    }

    const updateAll = () => Promise.all(NAMES.map(updateChannel));

    function play() {
      if (!wake()) return false;
      playing = true;
      glide(master.gain, curve(masterVolume), 0.4);
      updateAll();
      return true;
    }

    function stop() {
      playing = false;
      if (!context) return;
      glide(master.gain, 0, 0.3);
      updateAll();
    }

    function setMaster(volume) {
      masterVolume = volume;
      if (playing) glide(master.gain, curve(volume), 0.2);
    }

    function setVolumes(changes) {
      for (const name of NAMES) {
        if (!(name in changes)) continue;
        volumes[name] = changes[name];
        updateChannel(name);
      }
    }

    // Two soft strokes of a foyer bell. Heard even when the room sound is off.
    function bell() {
      if (!wake()) return;
      const start = context.currentTime + 0.05;
      for (const [delay, pitch] of [[0, 659.25], [0.55, 523.25]]) {
        for (const [ratio, loud, long] of [[1, 0.16, 2.6], [2.01, 0.06, 1.6], [2.76, 0.035, 0.9], [5.4, 0.012, 0.4]]) {
          const tone = context.createOscillator();
          const gain = context.createGain();
          const at = start + delay;
          tone.frequency.value = pitch * ratio;
          gain.gain.setValueAtTime(0, at);
          gain.gain.linearRampToValueAtTime(loud, at + 0.006);
          gain.gain.exponentialRampToValueAtTime(0.0001, at + long);
          tone.connect(gain).connect(context.destination);
          tone.start(at);
          tone.stop(at + long + 0.05);
        }
      }
    }

    return { play, stop, setMaster, setVolumes, bell, wake, isPlaying: () => playing };
  }

  // Make a loop in the background, or right here where workers are not allowed
  // (for example when index.html is opened straight from a folder).
  let worker = null;
  let workerFailed = false;
  const waiting = {};

  function makeLoop(name) {
    const here = () => new Promise((done) => setTimeout(() => done(SOUNDS[name]()), 30));
    if (workerFailed) return here();
    return new Promise((done) => {
      waiting[name] = { done, here };
      try {
        if (!worker) {
          worker = new Worker('js/sounds.js');
          worker.onmessage = ({ data }) => {
            waiting[data.name]?.done(data.loop);
            delete waiting[data.name];
          };
          worker.onerror = (event) => {
            event.preventDefault();
            giveUp();
          };
        }
        worker.postMessage(name);
      } catch {
        giveUp();
      }
    });
  }

  function giveUp() {
    workerFailed = true;
    for (const [name, { done, here }] of Object.entries(waiting)) {
      delete waiting[name];
      here().then(done);
    }
  }

  root.CinemaMixer = { createMixer, NAMES };
})(self);
