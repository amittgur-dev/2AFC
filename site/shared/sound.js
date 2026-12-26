// The "gling" played when a trial's time is up: two short bell tones made with
// Web Audio, so there is no sound file to load. Browsers allow sound only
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
    for (const [frequency, delay, volume] of [[1318.5, 0, .22], [1975.5, .07, .2]]) {
      const tone = audio.createOscillator(), level = audio.createGain();
      tone.type = 'sine'; tone.frequency.value = frequency;
      level.gain.setValueAtTime(0, t0 + delay);
      level.gain.linearRampToValueAtTime(volume, t0 + delay + .008);
      level.gain.exponentialRampToValueAtTime(.0005, t0 + delay + .42);
      tone.connect(level).connect(audio.destination);
      tone.start(t0 + delay); tone.stop(t0 + delay + .45);
    }
  } catch {}
}
