// Boots VS Code with the dev extension, runs all-views.s, pauses, and
// screenshots every Venus view. Usage: node shoot.js <dark|light> <prefix>
const { chromium } = require(require('os').homedir() + '/.local/lib/playwright/node_modules/playwright-core');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const theme = process.argv[2] || 'dark';
const prefix = process.argv[3] || 'phase0-before';
const MAIN = path.resolve(__dirname, '../..');
const repo = process.env.EXT_PATH || path.resolve(__dirname, '../..');
const code = path.join(MAIN, '.vscode-test/vscode-linux-arm64-1.151.1/code');
const work = path.join(MAIN, 'review/test-programs');
const outDir = path.join(MAIN, 'review/screenshots');
const tmp = fs.mkdtempSync(require('path').join(require('os').tmpdir(), 'vsc-'));
const port = 9300 + Math.floor(Math.random() * 500);
const sleep = ms => new Promise(r => setTimeout(r, ms));

fs.mkdirSync(path.join(tmp, 'ud/User'), { recursive: true });
fs.writeFileSync(path.join(tmp, 'ud/User/settings.json'), JSON.stringify({
  'workbench.colorTheme': theme === 'dark' ? 'Default Dark Modern' : 'Default Light Modern',
  'workbench.startupEditor': 'none',
  'security.workspace.trust.enabled': false,
  'telemetry.telemetryLevel': 'off',
  'update.mode': 'none',
  'chat.disableAIFeatures': true,
  'workbench.tips.enabled': false,
  'window.restoreWindows': 'none',
  'debug.toolBarLocation': 'docked',
}));

(async () => {
  const proc = spawn(code, [
    `--extensionDevelopmentPath=${repo}`, `--user-data-dir=${tmp}/ud`, `--extensions-dir=${tmp}/ext`,
    `--remote-debugging-port=${port}`, '--disable-gpu', '--new-window', '--skip-welcome',
    work, path.join(work, 'all-views.s'),
  ], { stdio: 'ignore' });
  let browser; var page;
  try {
    for (let i = 0; i < 60 && !browser; i++) {
      await sleep(500);
      browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`).catch(() => undefined);
    }

    for (let i = 0; i < 40 && !page; i++) {
      await sleep(500);
      page = browser.contexts().flatMap(c => c.pages()).find(p => p.url().includes('workbench'));
    }
    await page.setViewportSize({ width: 1600, height: 1000 }).catch(() => {});
    await page.waitForSelector('.monaco-workbench .editor-instance', { timeout: 30000 });
    await sleep(3000);
    const shot = async name => {
      const file = path.join(outDir, `${prefix}-${name}-${theme}.png`);
      await page.screenshot({ path: file });
      console.log('saved', file);
    };
    const runCommand = async title => {
      await page.keyboard.press('Control+P');
      await sleep(700);
      await page.keyboard.type(title.startsWith('debug ') ? title : '>' + title, { delay: 20 });
      await sleep(700);
      await page.keyboard.press('Enter');
      await sleep(1500);
    };
    await page.click('.editor-instance .view-lines');
    await runCommand('debug All views');  // stops on entry
    await sleep(6000);
    await page.screenshot({ path: '/tmp/claude-1000/s/457315956302/scratchpad/started.png' });
    await runCommand('Debug: Continue');
    await sleep(3000);
    await runCommand('Debug: Pause');           // pause inside spin loop
    await sleep(3000);
    await runCommand('Venus: Open Terminal');
    await runCommand('View: Show Run and Debug');
    const opts = page.locator('.pane-header', { hasText: 'Venus Options' }).first();
    if (await opts.getAttribute('aria-expanded') !== 'true') await opts.click();
    const views = page.locator('.monaco-list-row', { hasText: 'Views' }).first();
    if (await views.count() && await views.getAttribute('aria-expanded') === 'false') await views.click();
    await sleep(800);
    await shot('layout');
    for (const [title, name] of [['LED Matrix', 'ledmatrix'], ['Robot', 'robot'], ['Seven Segment Board', 'sevenseg'], ['Memory', 'memory']]) {
      const tab = page.locator(`.tabs-container .tab[aria-label^="${title}"]`).first();
      if (await tab.count()) {
        await tab.click(); await sleep(800);
        await runCommand('View: Toggle Maximize Editor Group');
        await shot(name);
        await runCommand('View: Toggle Maximize Editor Group');
      }
      else console.log('missing tab', title);
    }
    await runCommand('Terminal: Focus Terminal');
    await runCommand('View: Toggle Maximized Panel');
    await shot('terminal');
  } catch (e) { await page?.screenshot({ path: '/tmp/claude-1000/s/457315956302/scratchpad/err.png' }).catch(()=>{}); throw e;
  } finally {
    await browser?.close().catch(() => {});
    proc.kill();
  }
})().catch(e => { console.error(e); process.exit(1); });
