/**
 * 本地 UI 截图脚本（仅开发用）：登录作者账号后截取世界页、个人资料面板、个人资料页、快捷菜单、商铺头衔区
 * 用法：node tools/shot-ui.mjs [http://127.0.0.1:8080]
 */
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const BASE = process.argv[2] || 'http://127.0.0.1:8080';
const CDP_PORT = Number(process.env.CDP_PORT || 9340);
const CHROME =
  process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const userDataDir = mkdtempSync(path.join(os.tmpdir(), 'utmoc-shot-'));
const outDir = path.resolve('shots');
mkdirSync(outDir, { recursive: true });

// 管理员凭据只从环境变量读取，仓库内不保存任何真实密码
const ADMIN_USER = process.env.E2E_ADMIN_USER || '';
const ADMIN_PASS = process.env.E2E_ADMIN_PASS || '';

const waitCdp = async () => {
  for (let i = 0; i < 80; i += 1) {
    try {
      const r = await fetch(`http://127.0.0.1:${CDP_PORT}/json/version`);
      if (r.ok) return;
    } catch {}
    await sleep(250);
  }
  throw new Error('CDP 未就绪');
};

const main = async () => {
  const chrome = spawn(
    CHROME,
    [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--mute-audio',
      '--no-first-run',
      `--remote-debugging-port=${CDP_PORT}`,
      `--user-data-dir=${userDataDir}`,
      'about:blank',
    ],
    { stdio: 'ignore' }
  );
  try {
    await waitCdp();
    const list = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json();
    const target = list.find((t) => t.type === 'page');
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((res) => ws.addEventListener('open', res, { once: true }));

    let seq = 0;
    const pending = new Map();
    const listeners = new Map();
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        const p = pending.get(msg.id);
        pending.delete(msg.id);
        msg.error ? p.reject(new Error(msg.error.message)) : p.resolve(msg.result);
      } else if (msg.method) {
        (listeners.get(msg.method) || []).forEach((cb) => cb(msg.params));
      }
    });
    const send = (method, params = {}) =>
      new Promise((resolve, reject) => {
        const id = ++seq;
        pending.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
        setTimeout(() => {
          if (pending.has(id)) {
            pending.delete(id);
            reject(new Error(`CDP timeout: ${method}`));
          }
        }, 30_000);
      });
    const on = (m, cb) => listeners.set(m, [...(listeners.get(m) || []), cb]);

    await send('Page.enable');
    await send('Runtime.enable');
    on('Page.javascriptDialogOpening', () => send('Page.handleJavaScriptDialog', { accept: true }));

    let loadResolve = null;
    on('Page.loadEventFired', () => {
      if (loadResolve) {
        loadResolve();
        loadResolve = null;
      }
    });
    const goto = async (url, settle = 2200) => {
      const loaded = new Promise((r) => {
        loadResolve = r;
        setTimeout(r, 20_000);
      });
      await send('Page.navigate', { url });
      await loaded;
      await sleep(settle);
    };
    const evaluate = async (expression) => {
      const r = await send('Runtime.evaluate', {
        expression,
        awaitPromise: true,
        returnByValue: true,
        userGesture: true,
      });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
      return r.result.value;
    };
    const shot = async (name) => {
      const { data } = await send('Page.captureScreenshot', { format: 'png' });
      const file = path.join(outDir, name);
      writeFileSync(file, Buffer.from(data, 'base64'));
      console.log('saved', file);
    };

    await send('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 1000,
      deviceScaleFactor: 1,
      mobile: false,
    });

    // 以作者账号登录
    await goto(`${BASE}/`, 2200);
    const code = await evaluate(`(async () => {
      const res = await fetch('/api/v1/auth/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: '${ADMIN_USER}', password: '${ADMIN_PASS}' })
      });
      const json = await res.json();
      if (json.code === 0) localStorage.setItem('utmotc_jwt_token_v1', json.data.token);
      return json.code;
    })()`);
    console.log('login code =', code);

    await goto(`${BASE}/`, 2600);
    await shot('ui-world-logged-in.png');

    // 个人资料小面板
    await evaluate(`document.querySelector('#hud-btn-profile')?.click()`);
    await sleep(500);
    await shot('ui-profile-popover-v2.png');
    await evaluate(`document.body.click()`);
    await sleep(300);

    // 个人资料页
    await goto(`${BASE}/profile/`, 3000);
    await shot('ui-profile-page.png');

    // 快捷菜单
    await goto(`${BASE}/`, 2000);
    await evaluate(`document.querySelector('.js-pause')?.click()`);
    await sleep(500);
    await shot('ui-pause-menu-v2.png');
    await evaluate(`Array.from(document.querySelectorAll('#pause .js-resume')).filter((el) => el.textContent.includes('关闭')).forEach((el) => el.click())`);
    await sleep(300);

    // 商铺头衔切换区（浅色主题）
    await evaluate(`document.documentElement.dataset.theme = 'light'; true`);
    await evaluate(`document.querySelector('#hud-btn-shop')?.click()`);
    await sleep(1200);
    await evaluate(`(() => {
      const left = document.querySelector('#shop-modal .checkin-calendar-box');
      if (left) left.scrollTop = left.scrollHeight;
      return left ? left.scrollTop : -1;
    })()`);
    await sleep(500);
    await shot('ui-shop-titles-light.png');

    ws.close();
  } finally {
    chrome.kill();
    await sleep(300);
  }
};

main().catch((err) => {
  console.error('[shot] fatal:', err);
  process.exitCode = 1;
});