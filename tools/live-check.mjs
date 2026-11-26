/**
 * 线上只读冒烟检查（不写入任何业务数据）
 * 用法：node tools/live-check.mjs [https://example.com]
 */
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { mkdtempSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const BASE = process.argv[2] || 'https://example.com';
const CDP_PORT = Number(process.env.CDP_PORT || 9335);
const CHROME =
  process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const userDataDir = mkdtempSync(path.join(os.tmpdir(), 'utmoc-live-'));

const results = [];
const errors = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? '✔' : '✖'} ${name}${detail ? `  → ${detail}` : ''}`);
};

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
    on('Runtime.exceptionThrown', (p) =>
      errors.push(p.exceptionDetails?.text || 'exception')
    );
    on('Runtime.consoleAPICalled', (p) => {
      if (p.type === 'error') errors.push(p.args.map((a) => a.value ?? a.description).join(' '));
    });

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
      });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
      return r.result.value;
    };

    await goto(`${BASE}/`, 2600);
    const api = await evaluate(`(async () => {
      const health = await (await fetch('/api/v1/health')).json();
      const posts = await (await fetch('/api/v1/posts')).json();
      const site = await (await fetch('/api/v1/site/config')).json();
      return {
        health: health.code,
        postCount: posts.data?.length ?? 0,
        siteName: site.data?.name,
        likes: (await (await fetch('/api/v1/posts/likes')).json()).data?.likes?.['anr-studio'],
      };
    })()`);
    check('线上 /api/v1/health 正常', api.health === 0, String(api.health));
    check('线上项目数据来自 PostgreSQL', api.postCount === 3, `posts=${api.postCount}`);

    await goto(`${BASE}/`, 2600);
    const home = await evaluate(`(() => {
      const txt = (s) => document.querySelector(s)?.textContent?.trim() || '';
      return {
        title: document.title,
        siteName: txt('[data-site-name]'),
        tagline: txt('[data-site-tagline]'),
        gold: txt('[data-rpg-gold]'),
        user: txt('[data-rpg-user]'),
        apiBaseInjected: '__UTMOTC_API_BASE__' in window,
      };
    })()`);
    check('线上首页加载成功', home.title.length > 0, home.title);
    check('线上站点名称来自后端', home.siteName === api.siteName, home.siteName);
    check('线上访客金币占位符正确', home.gold === '---', home.gold);

    // 页脚后台入口指向后台登录页 + 冲刺默认开 + 快捷菜单精简
    const homeUi = await evaluate(`(() => {
      const dash = document.getElementById('btn-world-dash');
      return {
        footerAdminHref: document.querySelector('a.footer-link[href="/admin/login/"]')?.getAttribute('href') || '',
        sprintText: dash?.textContent?.trim() || '',
        sprintActive: Boolean(dash?.classList.contains('is-active')),
        worldLoginVisible: document.querySelector('[data-world-login]')?.hidden === false,
      };
    })()`);
    check('线上页脚后台入口指向 /admin/login/', homeUi.footerAdminHref === '/admin/login/', homeUi.footerAdminHref);
    check(
      '线上 2D 世界默认冲刺开启',
      homeUi.sprintText.includes('冲刺: 开') && homeUi.sprintActive === true,
      JSON.stringify({ text: homeUi.sprintText, active: homeUi.sprintActive })
    );
    check('线上访客显示登录按钮', homeUi.worldLoginVisible === true, String(homeUi.worldLoginVisible));

    await evaluate(`document.querySelector('.js-pause')?.click()`);
    await sleep(500);
    const pause = await evaluate(`(() => {
      const el = document.getElementById('pause');
      return {
        navLinks: Array.from(el?.querySelectorAll('.pause-nav a') || []).length,
        hasCheckin: Boolean(el?.querySelector('.pause-nav [data-open-checkin]')),
        hasReset: Boolean(el?.querySelector('[data-rpg-reset-btn]')),
      };
    })()`);
    check('线上快捷菜单已移除跳转与重置按钮', pause.navLinks === 0 && !pause.hasCheckin && !pause.hasReset, JSON.stringify(pause));
    await evaluate(
      `Array.from(document.querySelectorAll('#pause .js-resume')).filter((el) => el.textContent.includes('关闭')).forEach((el) => el.click())`
    );
    await sleep(300);

    // 访客访问个人资料页应跳转登录
    await goto(`${BASE}/profile/`, 3000);
    const guestProfile = await evaluate(`({ path: location.pathname, search: location.search })`);
    check(
      '线上访客访问 /profile/ 跳转登录页',
      guestProfile.path === '/login/' && guestProfile.search.includes('redirect=%2Fprofile%2F'),
      JSON.stringify(guestProfile)
    );

    await goto(`${BASE}/posts/anr-studio/`, 2600);
    const detail = await evaluate(`(() => {
      const txt = (s) => document.querySelector(s)?.textContent?.trim() || '';
      return {
        likeBtn: txt('[data-project-like-btn]'),
        comments: document.querySelectorAll('#project-comments-list .pixel-comment-item').length,
        firstComment: txt('#project-comments-list .pci-body'),
        claim: txt('#btn-complete-quest'),
      };
    })()`);
    check('线上点赞数来自后端', detail.likeBtn.includes(String(api.likes)), detail.likeBtn);
    check('线上评论从后端渲染', detail.comments >= 1, `items=${detail.comments}`);
    check('线上打卡按钮正常渲染', detail.claim.includes('直接完成'), detail.claim);

    await goto(`${BASE}/posts/`, 2400);
    const postsPage = await evaluate(`(() => ({
      cards: document.querySelectorAll('.quest-card').length,
      filterText: document.querySelector('.page-title')?.textContent?.trim() || '',
    }))()`);
    check('线上仓库大厅卡片渲染', postsPage.cards >= 3, `cards=${postsPage.cards}`);

    await goto(`${BASE}/login/`, 1600);
    const loginPage = await evaluate(
      `Boolean(document.querySelector('#login-username') && document.querySelector('#login-password'))`
    );
    check('线上登录页可用', loginPage === true, String(loginPage));

    await goto(`${BASE}/admin/login/`, 1600);
    const adminPage = await evaluate(`Boolean(document.querySelector('#form-admin-login'))`);
    check('线上后台登录页可用', adminPage === true, String(adminPage));

    // 可选：只读验证后台控制台（需要提供管理员账号，仅做 GET 请求，不修改数据）
    const adminUser = process.env.LIVE_ADMIN_USER;
    const adminPass = process.env.LIVE_ADMIN_PASS;
    if (adminUser && adminPass) {
      const logged = await evaluate(`(async () => {
        const res = await fetch('/api/v1/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: '${adminUser}', password: '${adminPass}' })
        });
        const json = await res.json();
        if (json.code === 0) {
          localStorage.setItem('utmotc_jwt_token_v1', json.data.token);
          localStorage.setItem('utmotc_admin_session_v1', JSON.stringify({ username: '${adminUser}', loginAt: new Date().toISOString() }));
        }
        return json.code;
      })()`);
      check('线上管理员登录接口正常', logged === 0, String(logged));
      await goto(`${BASE}/admin/`, 4200);
      const adminDom = await evaluate(`(() => {
        const txt = (s) => document.querySelector(s)?.textContent?.trim() || '';
        return {
          path: location.pathname,
          kpiUsers: txt('#kpi-total-users'),
          kpiProjects: txt('#kpi-total-projects'),
          projectRows: document.querySelectorAll('#admin-projects-tbody tr').length,
          hint: Boolean(document.getElementById('admin-remote-hint')) && !document.getElementById('admin-remote-hint').hidden,
        };
      })()`);
      check('线上后台控制台可进入', adminDom.path.startsWith('/admin'), adminDom.path);
      check('线上后台 KPI 已渲染', Number(adminDom.kpiUsers) >= 1 && Number(adminDom.kpiProjects) >= 3, `users=${adminDom.kpiUsers} posts=${adminDom.kpiProjects}`);
      check('线上后台内容表渲染', adminDom.projectRows >= 3, String(adminDom.projectRows));
      check('线上后台显示云端数据提示', adminDom.hint === true, String(adminDom.hint));
      const maskGone = await evaluate(`!document.getElementById('admin-guard-mask')`);
      check('线上后台校验后遮罩已移除', maskGone === true, String(maskGone));

      // 个人资料页（管理员）
      await goto(`${BASE}/profile/`, 3200);
      const profilePage = await evaluate(`(() => {
        const txt = (id) => document.getElementById(id)?.textContent?.trim() || '';
        return {
          path: location.pathname,
          hasForm: Boolean(document.getElementById('form-change-password')),
          email: txt('profile-email'),
          role: txt('profile-role'),
          guardGone: !document.getElementById('profile-guard'),
        };
      })()`);
      check('线上个人资料页可用', profilePage.path === '/profile/' && profilePage.hasForm === true, profilePage.path);
      check('线上个人资料页显示邮箱与角色', profilePage.email.includes('@') && profilePage.role.length > 0, `${profilePage.email} / ${profilePage.role}`);
      check('线上个人资料页校验后遮罩已移除', profilePage.guardGone === true, String(profilePage.guardGone));

      // 商铺头衔切换区块浅色模式背景
      await goto(`${BASE}/`, 2200);
      const titleBg = await evaluate(`(() => {
        const probe = document.createElement('div');
        probe.className = 'title-picker-inner';
        probe.style.position = 'fixed';
        probe.style.left = '-9999px';
        document.body.appendChild(probe);
        const root = document.documentElement;
        root.dataset.theme = 'light';
        const light = getComputedStyle(probe).backgroundColor;
        root.dataset.theme = 'dark';
        const dark = getComputedStyle(probe).backgroundColor;
        root.dataset.theme = 'light';
        probe.remove();
        const rgb = light.match(/\\d+/g)?.map(Number) || [];
        return { light, dark, luminance: rgb.length >= 3 ? (rgb[0] + rgb[1] + rgb[2]) / 3 : 0 };
      })()`);
      check(
        '线上商铺头衔区不再使用写死的深色背景',
        titleBg.light !== 'rgb(18, 24, 51)' && titleBg.luminance > 100,
        JSON.stringify(titleBg)
      );
      await evaluate(`localStorage.removeItem('utmotc_jwt_token_v1'); localStorage.removeItem('utmotc_admin_session_v1'); true`);
    }

    check(
      '线上页面控制台无异常',
      errors.length === 0,
      errors.slice(0, 3).join(' | ') || 'clean'
    );

    ws.close();
  } finally {
    chrome.kill();
    await sleep(300);
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\n[live] ${results.length - failed.length}/${results.length} passed`);
  if (failed.length) {
    console.log('failed:', failed.map((f) => `${f.name} (${f.detail})`).join('; '));
    process.exitCode = 1;
  }
};

main().catch((err) => {
  console.error('[live] fatal:', err);
  process.exitCode = 1;
});