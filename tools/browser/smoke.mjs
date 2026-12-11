import { launch, phone, BASE, SHOTS } from './lib.mjs';
const browser = await launch();
const { page, errors } = await phone(browser);
await page.goto(BASE);
await page.waitForTimeout(1500);
await page.screenshot({ path: SHOTS + '/home.png' });
for (const id of ['klondike', 'freecell', 'pyramid', 'golf', 'mines', '2048', 'mahjong', 'pipes', 'blocks', 'labyrinth', 'slide', 'bubbles', 'slalom', 'walls', 'powder', 'marblerun', 'escape', 'checkers', 'chess', 'catmouse', 'tictactoe', 'dominoes', 'hearts', 'liarsdice', 'go', 'backgammon', 'pinball']) {
  await page.goto(BASE + '#/' + id);
  await page.waitForTimeout(1800);
  await page.screenshot({ path: `${SHOTS}/${id}.png` });
}
console.log('viewport', page.viewportSize());
console.log(errors.length ? errors.join('\n') : 'no console errors');
await browser.close();
