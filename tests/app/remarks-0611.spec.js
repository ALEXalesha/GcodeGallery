// Законы по замечаниям Алексея 06.11 к сборке 0.1.0 (наведение, выпадающие меню, стрелки крупного окна, лента,
// очередь превью). Окно невидимо (GG_TEST=1).
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { launch, sampleFolder, openFolder, allow, FIX } = require('./helpers');

const THEMES = ['dark', 'light', 'formal', 'night', 'warm'];

test('law 06.11-1: hovering a tile hides its still picture under the live 3D, and shows it again after', async () => {
  const { app, win } = await launch();
  try {
    await openFolder(win, sampleFolder());
    const card = '.gg-card[data-path$="elegoo.gcode"]';
    const opacity = () => win.evaluate((c) => getComputedStyle(document.querySelector(c + ' .gg-img')).opacity, card);
    await win.mouse.move(2, 2);
    await expect.poll(opacity).toBe('1');
    await win.hover(card + ' .gg-pic');
    await expect(win.locator(card + ' canvas.gg-live')).toHaveCount(1);
    await expect.poll(opacity).toBe('0');
    await win.mouse.move(2, 2);
    await expect.poll(() => win.evaluate(() => window.galleryApp.state().live)).toBe(false);
    await expect.poll(opacity).toBe('1');
  } finally { await app.close(); }
});

function ddReport() {
  const lum = (c) => {
    const m = c.match(/\d+(\.\d+)?/g).map(Number);
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]);
  };
  const out = [];
  for (const sel of document.querySelectorAll('select.gg-select')) {
    const btn = sel.nextElementSibling;
    if (!btn || !btn.classList.contains('gg-dd')) { out.push({ problem: 'no button', name: sel.className }); continue; }
    // родной select в документе (для кода и тестов), но глазу, мыши и Tab его нет
    const cs = getComputedStyle(sel), sr = sel.getBoundingClientRect();
    if (cs.display !== 'none' && (Number(cs.opacity) > 0 || sr.width > 1 || sr.height > 1 || cs.pointerEvents !== 'none' || sel.tabIndex >= 0)) out.push({ problem: 'native visible', opacity: cs.opacity, w: sr.width, pe: cs.pointerEvents, tab: sel.tabIndex });
    if (!btn.offsetParent) continue;   // в скрытой панели
    const b = btn.getBoundingClientRect(), a = btn.querySelector('.gg-dd-arrow').getBoundingClientRect(), tx = btn.querySelector('.gg-dd-text').getBoundingClientRect();
    if (b.right - a.right < 10) out.push({ problem: 'arrow at the edge', gap: b.right - a.right });
    if (a.left - tx.right < 4) out.push({ problem: 'text runs into arrow', gap: a.left - tx.right });
    if (btn.querySelector('.gg-dd-text').textContent !== sel.options[sel.selectedIndex].textContent) out.push({ problem: 'label differs' });
  }
  return { out, lum: lum.toString() };
}

test('law 06.11-2: every drop-down is our own button, the arrow keeps 10 px from the edge, label = chosen option', async () => {
  const { app, win } = await launch();
  try {
    await openFolder(win, sampleFolder());
    await win.click('.gg-bar button:has-text("Фильтры"), .gg-bar button:has-text("Filters")').catch(() => {});
    expect((await win.evaluate(ddReport)).out).toEqual([]);
    await win.dblclick('.gg-card[data-path$="prusa.gcode"]');
    await expect(win.locator('.gg-viewer')).toBeVisible();
    expect((await win.evaluate(ddReport)).out).toEqual([]);
    await win.keyboard.press('Escape');
    await win.click('#settings-btn');
    expect((await win.evaluate(ddReport)).out).toEqual([]);
  } finally { await app.close(); }
});

test('law 06.11-3: the list opens in theme colours, readable in all five themes, and picks like the old select', async () => {
  const { app, win } = await launch();
  try {
    await openFolder(win, sampleFolder());
    const sortBtn = win.locator('.gg-bar select.gg-select + .gg-dd').first();
    for (const theme of THEMES) {
      await win.evaluate((th) => window.galleryApp.setTheme(th), theme);
      await sortBtn.click();
      const list = win.locator('.gg-dd-list');
      await expect(list).toBeVisible();
      const r = await win.evaluate(() => {
        const L = document.querySelector('.gg-dd-list'), item = L.querySelector('.gg-dd-item:not(.gg-dd-on)') || L.querySelector('.gg-dd-item');
        const col = (c) => c.match(/\d+(\.\d+)?/g).map(Number);
        const lum = (m) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
        const bg = col(getComputedStyle(L).backgroundColor), fg = col(getComputedStyle(item).color);
        const a = lum(bg), b = lum(fg);
        const sel = document.querySelector('.gg-bar select.gg-select');
        return { ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), alpha: bg.length > 3 ? bg[3] : 1,
          texts: [...L.querySelectorAll('.gg-dd-item')].map((x) => x.textContent), options: [...sel.options].map((o) => o.textContent),
          inWindow: (() => { const q = L.getBoundingClientRect(); return q.top >= 0 && q.left >= 0 && q.bottom <= innerHeight && q.right <= innerWidth; })() };
      });
      expect(r.ratio, theme).toBeGreaterThanOrEqual(4.5);
      expect(r.alpha, theme + ': list background is solid').toBe(1);
      expect(r.texts).toEqual(r.options);
      expect(r.inWindow, theme).toBe(true);
      await win.keyboard.press('Escape');
      await expect(list).toHaveCount(0);
    }
    // выбор мышью меняет сортировку так же, как раньше системный список
    const before = await win.evaluate(() => document.querySelector('.gg-bar select.gg-select').value);
    await sortBtn.click();
    const pick = await win.evaluate((b) => [...document.querySelectorAll('.gg-dd-item')].findIndex((x, i) => document.querySelector('.gg-bar select.gg-select').options[i].value !== b), before);
    await win.locator('.gg-dd-item').nth(pick).click();
    await expect(win.locator('.gg-dd-list')).toHaveCount(0);
    const after = await win.evaluate(() => ({ v: document.querySelector('.gg-bar select.gg-select').value, label: document.querySelector('.gg-bar .gg-dd .gg-dd-text').textContent,
      opt: (() => { const s = document.querySelector('.gg-bar select.gg-select'); return s.options[s.selectedIndex].textContent; })() }));
    expect(after.v).not.toBe(before);
    expect(after.label).toBe(after.opt);
    // клавиатура: ↓ открывает, ↓ ходит, Enter выбирает, фокус остаётся на кнопке
    await sortBtn.focus();
    await win.keyboard.press('ArrowDown');
    await expect(win.locator('.gg-dd-list')).toBeVisible();
    await win.keyboard.press('ArrowDown');
    await win.keyboard.press('Enter');
    await expect(win.locator('.gg-dd-list')).toHaveCount(0);
    expect(await win.evaluate(() => document.activeElement.classList.contains('gg-dd'))).toBe(true);
    // код ставит value напрямую - подпись успевает
    const sync = await win.evaluate(() => { const s = document.querySelector('.gg-bar select.gg-select'); s.selectedIndex = 0; return [s.nextElementSibling.textContent, s.options[0].textContent]; });
    expect(sync[0]).toBe(sync[1]);
  } finally { await app.close(); }
});

test('law 06.11-4: viewer arrows sit together with "n of m", wrap both ways, and drop the old model at once', async () => {
  const { app, win } = await launch();
  try {
    await openFolder(win, sampleFolder());
    const shown = await win.evaluate(() => window.galleryApp.state().shown);
    const name = (p) => path.win32.basename(p);
    await win.dblclick(`.gg-card[data-path="${shown[0].replace(/\\/g, '\\\\')}"]`);
    const v = win.locator('.gg-viewer');
    await expect(v.locator('.gg-vtitle')).toHaveText(name(shown[0]));
    await expect(v.locator('.gg-vpos')).toHaveText(`1 из ${shown.length}`);
    const gap = await win.evaluate(() => document.querySelector('.gg-vnext').getBoundingClientRect().left - document.querySelector('.gg-vprev').getBoundingClientRect().right);
    expect(gap).toBeLessThan(110);
    await expect(v.locator('.gg-vloading')).toBeHidden({ timeout: 30000 });
    await expect.poll(() => win.evaluate(() => window.galleryApp.state().viewerModel)).toBe(true);
    // ◀ с первого -> последний, и старая модель убрана сразу, в том же такте
    const cleared = await win.evaluate(() => { document.querySelector('.gg-vprev').click(); return window.galleryApp.state().viewerModel; });
    expect(cleared).toBe(false);
    await expect(v.locator('.gg-vtitle')).toHaveText(name(shown[shown.length - 1]));
    await expect(v.locator('.gg-vpos')).toHaveText(`${shown.length} из ${shown.length}`);
    // ▶ с последнего -> первый
    await v.locator('.gg-vnext').click();
    await expect(v.locator('.gg-vtitle')).toHaveText(name(shown[0]));
  } finally { await app.close(); }
});

test('law 06.11-5: strip tiles are one width whatever the file name, the model area keeps its room', async () => {
  const { app, win } = await launch({ width: 1300, height: 760 });
  try {
    const dir = sampleFolder();
    fs.copyFileSync(path.join(FIX, 'cube.stl'), path.join(dir, '老虎钳爱乐酷配置版 Generic PETG 0.2 very long file name 1h2m.stl'));
    await openFolder(win, dir);
    await win.evaluate(() => window.galleryApp.gallery().select && 0);
    await win.click('.gg-seg >> nth=1');
    const r = await win.evaluate(() => {
      const w = [...document.querySelectorAll('.gg-mini')].map((x) => Math.round(x.getBoundingClientRect().width));
      const top = document.querySelector('.gg-strip-top').getBoundingClientRect().height, all = document.querySelector('.gg-stripview').getBoundingClientRect().height;
      return { w, share: top / all };
    });
    expect(new Set(r.w).size, JSON.stringify(r.w)).toBe(1);
    expect(r.share).toBeGreaterThan(0.45);
  } finally { await app.close(); }
});

test('law 06.11-6: only tiles being built say "building", the rest say "queued"; several files at once; progress in the footer', async () => {
  const { app, win } = await launch();
  try {
    const dir = require('./helpers').tmp('gg-many-');
    for (let i = 0; i < 60; i++) fs.copyFileSync(path.join(FIX, i % 2 ? 'cube.stl' : 'prusa.gcode'), path.join(dir, `f${i}${i % 2 ? '.stl' : '.gcode'}`));
    await allow(win, dir);
    await win.evaluate((f) => window.galleryApp.gallery().openFolder(f), dir);
    const limit = await win.evaluate(() => window.galleryApp.state().limit);
    expect(limit).toBeGreaterThanOrEqual(2);
    let sawProgress = false;
    for (let k = 0; k < 40; k++) {
      const s = await win.evaluate(() => {
        const st = window.galleryApp.state();
        const busyCards = [...document.querySelectorAll('.gg-card.gg-busy')].map((c) => c.dataset.path);
        const waiting = [...document.querySelectorAll('.gg-card:not(.gg-ready):not(.gg-has-pic) .gg-wait')].filter((w) => w.offsetParent);
        return { busyCards, active: st.busy, limit: st.limit, queue: st.queue, foot: document.querySelector('.gg-status').textContent,
          bar: !document.querySelector('.gg-progress').hidden,
          labels: waiting.map((w) => [...w.children].filter((x) => getComputedStyle(x).display !== 'none').map((x) => x.textContent).join('|')) };
      });
      expect(s.busyCards.length).toBeLessThanOrEqual(s.limit);
      for (const p of s.busyCards) expect(s.active).toContain(p);
      for (const l of s.labels) expect(['В очереди', 'Считаю 3D…']).toContain(l);
      if (s.queue > 0 && /готово \d+ из \d+/.test(s.foot) && s.bar) sawProgress = true;
      if (!s.queue) break;
      await win.waitForTimeout(150);
    }
    expect(sawProgress).toBe(true);
    await expect.poll(() => win.evaluate(() => window.galleryApp.state().queue), { timeout: 120000 }).toBe(0);
    expect(await win.evaluate(() => document.querySelector('.gg-progress').hidden)).toBe(true);
  } finally { await app.close(); }
});
