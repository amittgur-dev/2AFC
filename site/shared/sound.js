// The sound played when a trial's time is up: two soft, low, falling tones (a
// minor third down), a mild "missed it" rather than a reward or an alarm. Made
// with Web Audio, so there is no sound file to load. Browsers allow sound only
// after a click, so unlockSound() is called from the buttons that lead to the
// trials.
let audio = null;
export function unlockSound() {
  try { audio ??= new (globalThis.AudioContext ?? globalThis.webkitAudioContext)(); if (audio.state !== 'running') audio.resume()?.catch?.(() => {}); } catch {}
}
export function gling() {
  unlockSound();
  if (!audio) return;
  try {
    const t0 = audio.currentTime + .01;
    for (const [frequency, delay, volume, length] of [[392, 0, .2, .2], [784, 0, .04, .2], [329.6, .15, .2, .32], [659.3, .15, .04, .32]]) { // G4 to E4, each with a little of its octave so that small speakers carry it
      const tone = audio.createOscillator(), level = audio.createGain();
      tone.type = 'sine'; tone.frequency.value = frequency;
      level.gain.setValueAtTime(0, t0 + delay);
      level.gain.linearRampToValueAtTime(volume, t0 + delay + .02);
      level.gain.exponentialRampToValueAtTime(.0005, t0 + delay + length);
      tone.connect(level).connect(audio.destination);
      tone.start(t0 + delay); tone.stop(t0 + delay + length + .03);
    }
  } catch {}
}
