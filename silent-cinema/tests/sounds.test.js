const test = require('node:test');
const assert = require('node:assert/strict');
const { SAMPLE_RATE, SOUNDS } = require('../js/sounds.js');

for (const [name, make] of Object.entries(SOUNDS)) {
  test(`${name}: is a clean, evenly loud loop`, () => {
    const data = make();
    assert.ok(data.length > SAMPLE_RATE * 5, 'long enough not to feel repetitive');

    let peak = 0, sum = 0, mean = 0, biggestStep = 0;
    for (let i = 0; i < data.length; i++) {
      const v = data[i];
      if (!Number.isFinite(v)) assert.fail(`sample ${i} is ${v}`);
      peak = Math.max(peak, Math.abs(v));
      sum += v * v;
      mean += v;
      if (i) biggestStep = Math.max(biggestStep, Math.abs(v - data[i - 1]));
    }
    const rms = Math.sqrt(sum / data.length);
    assert.ok(peak <= 0.91, `never clips (peak ${peak.toFixed(2)})`);
    assert.ok(rms > 0.02 && rms < 0.2, `comfortable level (rms ${rms.toFixed(3)})`);
    assert.ok(Math.abs(mean / data.length) < 0.01, 'no constant offset');

    // The jump from the last sample back to the first must be no bigger than
    // the jumps already inside the sound, or the loop would click.
    const seam = Math.abs(data[0] - data[data.length - 1]);
    assert.ok(seam <= biggestStep, `no click where it loops (${seam.toFixed(3)})`);
  });

  test(`${name}: is the same every time`, () => {
    assert.deepEqual(make().slice(0, 500), make().slice(0, 500));
  });
}
