// Study 2's sound check for the tests and the screenshot tools. The page never
// shows the numbers it plays, so "listening" means noting which parts of the
// recording are played. Install listen() before the page is opened.
export const listen = target => target.addInitScript(() => {
  globalThis.heardNumbers = '';
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (when, offset, duration) { globalThis.heardNumbers += Math.round(offset) + 1; return start.call(this, when, offset, duration); };
});
// Plays the numbers and returns them.
export async function hear(page) {
  await page.evaluate(() => { heardNumbers = ''; });
  await page.click('#sound-play');
  await page.waitForFunction(() => heardNumbers.length === 4);
  return page.evaluate(() => heardNumbers);
}
export async function passSoundCheck(page) {
  await page.waitForSelector('#sound:not([hidden])');
  await page.fill('#sound-answer', await hear(page));
  await page.click('#sound-continue');
  await page.waitForSelector('#sound', {state: 'hidden'});
}
