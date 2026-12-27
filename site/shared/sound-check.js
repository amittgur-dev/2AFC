// The sound check (config.soundCheck: {src, count}): the participant hears a few
// numbers and types them, which shows that the sound is on and that a person
// is listening. The numbers are written nowhere on the page. Every answer is
// recorded in session.sound_check; after a wrong one there are new numbers.
import {unlockSound} from './sound.js';

const HELP_AFTER = 3; // wrong answers until the page says what to do without sound
const SECONDS = 1;    // each number's place in the recording, 1 to 9 in order
export function drawNumbers(count, random = Math.random) {
  let out = '';
  while (out.length < count) { const n = String(1 + Math.floor(random() * 9)); if (n !== out.at(-1)) out += n; }
  return out;
}
export const typedNumbers = text => String(text).replace(/\D/g, '');

// Returns {open}; open() shows a fresh check. onAnswer(attempt) is called for
// every answer, onPass() after the right one.
export function soundCheck({src, count}, {onAnswer, onPass}) {
  const $ = id => document.getElementById(id);
  let numbers = '', plays = 0, wrong = 0, recording = null, round = 0;
  const update = () => { $('sound-continue').disabled = !plays || typedNumbers($('sound-answer').value).length !== count; };
  const fresh = () => { let next; do next = drawNumbers(count); while (next === numbers); numbers = next; plays = 0; round++; $('sound-answer').value = ''; update(); };
  const load = audio => recording ??= fetch(src).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); }).then(data => new Promise((done, failed) => audio.decodeAudioData(data, done, failed))).catch(e => { recording = null; throw e; });
  $('sound-play').onclick = async () => {
    const audio = unlockSound(), now = round;
    $('sound-play').disabled = true; $('sound-notice').textContent = '';
    try {
      const sound = await load(audio);
      if (now !== round) return;
      const t0 = audio.currentTime + .15;
      [...numbers].forEach((n, i) => {
        const source = audio.createBufferSource();
        source.buffer = sound; source.connect(audio.destination);
        source.start(t0 + i * SECONDS, (Number(n) - 1) * SECONDS, SECONDS);
      });
      plays++; update(); $('sound-answer').focus();
      await new Promise(r => setTimeout(r, (count * SECONDS + .15) * 1000));
    } catch { $('sound-notice').textContent = 'The sound could not be loaded. Check your connection, then press the button again.'; }
    finally { $('sound-play').disabled = false; }
  };
  $('sound-answer').oninput = update;
  $('sound-form').onsubmit = e => {
    e.preventDefault();
    if ($('sound-continue').disabled) return;
    const typed = typedNumbers($('sound-answer').value), right = typed === numbers;
    onAnswer({played: numbers, typed, plays, right});
    if (right) { $('sound-continue').disabled = true; return onPass(); }
    wrong++; fresh();
    $('sound-notice').textContent = 'These were not the numbers. Please check that your sound is on, then press the button to hear new numbers.';
    $('sound-help').hidden = wrong < HELP_AFTER;
  };
  return {open: () => { fresh(); $('sound-notice').textContent = ''; }};
}
