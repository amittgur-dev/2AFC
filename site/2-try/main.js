// Study 2 (Similarity with rotation) for colleagues, served at /2-try/: the
// same experiment with a first page on which the maximum time per trial can be
// changed (?limit=<ms> in the link fills it in). Nothing is recorded. The
// pages, settings and stimuli are study 2's own files, read from ../2/, so this
// version follows every change made there.
import {config} from '../2/config.js';
import {assets, trials} from '../2/stimuli.js';
import {run} from '../shared/app.js';

const input = document.getElementById('limit');
const asked = Number(new URL(location.href).searchParams.get('limit'));
const DEFAULT = config.design.responseWindowMs;
input.value = asked >= Number(input.min) && asked <= Number(input.max) ? Math.round(asked) : DEFAULT;
const seconds = ms => ms / 1000 + (ms === 1000 ? ' second' : ' seconds');
const show = () => { document.getElementById('limit-seconds').textContent = input.validity.valid ? '= ' + seconds(Number(input.value)) : ''; };
input.addEventListener('input', show); show();

document.getElementById('try-form').addEventListener('submit', async e => {
  e.preventDefault();
  const limit = Number(input.value);
  const url = new URL(location.href); url.searchParams.set('limit', limit); history.replaceState(null, '', url);
  // Study 2's page, with its pictures found from here.
  const page = new URL('../2/index.html', location.href);
  const app = new DOMParser().parseFromString(await (await fetch(page)).text(), 'text/html').getElementById('app');
  for (const img of app.querySelectorAll('img')) img.src = new URL(img.getAttribute('src'), page).href;
  document.getElementById('try').replaceWith(document.adoptNode(app));
  const again = document.createElement('p');
  again.innerHTML = '<a class="button primary">Try again, or change the time</a>';
  again.firstChild.href = url.href;
  document.querySelector('#complete .actions').after(again);
  run({
    config: {
      ...config,
      experiment: {id: 'preview-exp2-similarity-with-rotation', name: 'Preview: Similarity with rotation'},
      study: {...config.study, consentText: config.study.consentText.map(t => t.replace(seconds(DEFAULT), seconds(limit)))},
      design: {...config.design, responseWindowMs: limit},
      participant: {...config.participant, requireCode: false, rememberSession: false},
      calibration: {shared: true}, // the card is matched once per screen, not at every try
      soundCheck: {...config.soundCheck, src: '../2/' + config.soundCheck.src},
      storage: {...config.storage, mode: 'local', supabase: null, submitPartialOnLeave: false, allowDownload: false, localKey: 'line-similarity:rotation-try:session:v1'},
      completion: {...config.completion, redirectUrl: ''},
    },
    assets: Object.fromEntries(Object.entries(assets).map(([id, a]) => [id, {...a, src: '../2/' + a.src}])),
    trials,
  });
});
