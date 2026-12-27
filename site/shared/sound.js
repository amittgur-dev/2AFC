// The sound played when a trial's time is up: two soft, low, falling tones (a
// minor third down), a mild "missed it" rather than a reward or an alarm. Made
// with Web Audio, so there is no sound file to load. Browsers allow sound only
// after a click, so unlockSound() is called from the buttons that lead to the
// trials.
let audio = null, awake = false;
export function unlockSound() {
  try { audio ??= new (globalThis.AudioContext ?? globalThis.webkitAudioContext)(); if (audio.state !== 'running') audio.resume()?.catch?.(() => {}); } catch {}
  keepAwake();
  return audio;
}
// After some seconds of silence browsers and headphones put the output to
// sleep, and the next sound comes late. An inaudible signal (-100 dB) keeps it on.
function keepAwake() {
  if (!audio || awake) return;
  try {
    const signal = audio.createConstantSource();
    signal.offset.value = 1e-5;
    signal.connect(audio.destination); signal.start();
    awake = true;
  } catch {}
}
// Plays the sound so that it is heard at `at` (on the clock of
// performance.now()): call it shortly before, and the time the output needs
// (long with wireless headphones) is taken off. Returns a function that calls
// the sound off.
export function gling(at = performance.now()) {
  unlockSound();
  if (!audio) return () => {};
  try {
    const latency = Math.min(.5, audio.outputLatency || audio.baseLatency || 0);
    const t0 = audio.currentTime + Math.max(0, (at - performance.now()) / 1000 - latency);
    const out = audio.createGain(), tones = [];
    out.connect(audio.destination);
    for (const [frequency, delay, volume, length] of [[392, 0, .2, .2], [784, 0, .04, .2], [329.6, .15, .2, .32], [659.3, .15, .04, .32]]) { // G4 to E4, each with a little of its octave so that small speakers carry it
      const tone = audio.createOscillator(), level = audio.createGain();
      tone.type = 'sine'; tone.frequency.value = frequency;
      level.gain.setValueAtTime(0, t0 + delay);
      level.gain.linearRampToValueAtTime(volume, t0 + delay + .006);
      level.gain.exponentialRampToValueAtTime(.0005, t0 + delay + length);
      tone.connect(level).connect(out);
      tone.start(t0 + delay); tone.stop(t0 + delay + length + .03);
      tones.push(tone);
    }
    return () => { try { for (const t of tones) t.stop(); out.disconnect(); } catch {} };
  } catch { return () => {}; }
}
