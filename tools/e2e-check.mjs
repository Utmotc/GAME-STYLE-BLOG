/**
 * 本地端到端验收脚本（仅开发用，不参与部署）
 *
 * 用真实 Chrome Headless 通过 CDP 驱动前端页面，验证：
 *   1. 静态页面 + 后端 API 同源联通（站点配置、项目列表、评论、点赞数均来自 PostgreSQL）
 *   2. 注册 / 登录后 HUD 展示后端账号状态
 *   3. 项目打卡 / 点赞 / 解锁评论 / 发表评论 / 商铺购买 全链路真实写入后端
 *   4. 前端控制台没有未捕获异常
 *
 * 用法：node tools/e2e-check.mjs [http://127.0.0.1:8080]
 */
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { mkdtempSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const BASE = process.argv[2] || 'http://127.0.0.1:8080';
const CDP_PORT = Number(process.env.CDP_PORT || 9333);
// 管理员凭据只从环境变量读取，仓库内不保存任何真实密码
const ADMIN_USER = process.env.E2E_ADMIN_USER || '';
const ADMIN_PASS = process.env.E2E_ADMIN_PASS || '';
const CHROME =
  process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const userDataDir = mkdtempSync(path.join(os.tmpdir(), 'utmoc-e2e-'));
const results = [];
const consoleErrors = [];

const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? '✔' : '✖'} ${name}${detail ? `  → ${detail}` : ''}`);
};

class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.seq = 0;
    this.pending = new Map();
    this.listeners = new Map();
    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method) {
        for (const cb of this.listeners.get(msg.method) || []) cb(msg.params);
      }
    });
  }

  on(method, cb) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(cb);
  }

  send(method, params = {}) {
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
      setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          reject(new Error(`CDP timeout: ${method}`));
        }
      }, 30_000);
    });
  }
}

async function waitForCdp() {
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${CDP_PORT}/json/version`);
      if (res.ok) return;
    } catch {
      /* retry */
    }
    await sleep(250);
  }
  throw new Error('Chrome CDP 未能启动');
}

async function firstPageTarget() {
  const res = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
  const list = await res.json();
  return list.find((t) => t.type === 'page');
}

async function main() {
  console.log(`[e2e] target ${BASE}`);
  const chrome = spawn(
    CHROME,
    [
      '--headless=new',
      '--disable-gpu',
      '--disable-dev-shm-usage',
      '--no-first-run',
      '--no-default-browser-check',
      '--hide-scrollbars',
      '--mute-audio',
      `--remote-debugging-port=${CDP_PORT}`,
      `--user-data-dir=${userDataDir}`,
      'about:blank',
    ],
    { stdio: 'ignore' }
  );

  try {
    await waitForCdp();
    const target = await firstPageTarget();
    if (!target) throw new Error('未找到页面 target');
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, { once: true });
      ws.addEventListener('error', reject, { once: true });
    });
    const cdp = new Cdp(ws);

    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');

    cdp.on('Page.javascriptDialogOpening', () => {
      cdp.send('Page.handleJavaScriptDialog', { accept: true }).catch(() => {});
    });
    cdp.on('Runtime.exceptionThrown', (params) => {
      consoleErrors.push(`exception: ${params.exceptionDetails?.text || 'unknown'}`);
    });
    cdp.on('Runtime.consoleAPICalled', (params) => {
      if (params.type === 'error') {
        consoleErrors.push(
          `console.error: ${params.args.map((a) => a.value ?? a.description ?? '').join(' ')}`
        );
      }
    });

    let loadWaiter = null;
    cdp.on('Page.loadEventFired', () => {
      if (loadWaiter) {
        loadWaiter();
        loadWaiter = null;
      }
    });

    const navigate = async (url, settleMs = 1200) => {
      const loaded = new Promise((resolve) => {
        loadWaiter = resolve;
        setTimeout(resolve, 15_000);
      });
      await cdp.send('Page.navigate', { url });
      await loaded;
      await sleep(settleMs);
    };

    const evaluate = async (expression, awaitPromise = true) => {
      const result = await cdp.send('Runtime.evaluate', {
        expression,
        awaitPromise,
        returnByValue: true,
        userGesture: true,
      });
      if (result.exceptionDetails) {
        throw new Error(
          `evaluate failed: ${result.exceptionDetails.text} ${
            result.exceptionDetails.exception?.description || ''
          }`
        );
      }
      return result.result.value;
    };

    // ---------------------------------------------------------------- 1. 访客首页
    await navigate(`${BASE}/`, 1800);
    const home = await evaluate(`(() => {
      const txt = (sel) => document.querySelector(sel)?.textContent?.trim() || '';
      return {
        siteName: txt('[data-site-name]'),
        tagline: txt('[data-site-tagline]'),
        gold: txt('[data-rpg-gold]'),
        user: txt('[data-rpg-user]'),
        title: document.title,
      };
    })()`);
    check('访客首页加载成功', home.title.length > 0, home.title);
    check(
      '站点名称来自后端 /site/config',
      home.siteName === 'UTMOTC 开源工坊',
      home.siteName
    );
    check('未登录时金币显示占位符', home.gold === '---', home.gold);
    check('未登录时显示访客身份', home.user.includes('未登录'), home.user);

    // 后台入口只保留底部栏一处，且直接指向后台登录页
    const adminEntries = await evaluate(`(() => ({
      footer: document.querySelectorAll('a.footer-link[href="/admin/login/"]').length,
      others: Array.from(document.querySelectorAll('a[href^="/admin"]')).filter((a) => !a.classList.contains('footer-link')).length,
    }))()`);
    check(
      '后台入口只保留底部栏一处且指向 /admin/login/',
      adminEntries.footer >= 1 && adminEntries.others === 0,
      JSON.stringify(adminEntries)
    );

    // 2D 世界默认冲刺开启
    const sprint = await evaluate(`(() => {
      const btn = document.getElementById('btn-world-dash');
      return { text: btn?.textContent?.trim() || '', active: btn?.classList.contains('is-active') };
    })()`);
    check(
      '世界页 2D 游戏默认冲刺为开',
      sprint.text.includes('冲刺: 开') && sprint.active === true,
      JSON.stringify(sprint)
    );

    // 快捷菜单只保留开关与退出，不再有页面跳转与重置数据
    await evaluate(`document.querySelector('.js-pause')?.click()`);
    await sleep(400);
    const pauseMenu = await evaluate(`(() => {
      const pause = document.getElementById('pause');
      const navBtns = Array.from(pause?.querySelectorAll('.pause-nav a, .pause-nav button') || []);
      return {
        navCount: navBtns.length,
        hasCheckin: Boolean(pause?.querySelector('[data-open-checkin]')),
        links: Array.from(pause?.querySelectorAll('.pause-nav a') || []).map((a) => a.getAttribute('href')),
        hasReset: Boolean(pause?.querySelector('[data-rpg-reset-btn]')),
        hasLogout: Boolean(pause?.querySelector('.js-pause-logout')),
      };
    })()`);
    check(
      '快捷菜单已移除签到/首页/仓库/作者/登录按钮',
      pauseMenu.hasCheckin === false && (pauseMenu.links || []).length === 0 && pauseMenu.navCount <= 2,
      JSON.stringify(pauseMenu)
    );
    check('快捷菜单已移除重置本地数据按钮', pauseMenu.hasReset === false, String(pauseMenu.hasReset));
    await evaluate(`Array.from(document.querySelectorAll('#pause .js-resume')).filter((el) => el.textContent.includes('关闭')).forEach((el) => el.click())`);
    await sleep(300);

    // ---------------------------------------------------------------- 2. 注册并登录
    const username = `e2e${Date.now().toString(36).slice(-6)}`;
    const register = await evaluate(`(async () => {
      const res = await fetch('/api/v1/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: '${username}',
          displayName: 'E2E 验收员',
          email: '${username}@example.com',
          password: 'secret123'
        })
      });
      const json = await res.json();
      if (json.code === 0) localStorage.setItem('utmotc_jwt_token_v1', json.data.token);
      return { code: json.code, message: json.message, gold: json.data?.state?.gold };
    })()`);
    check('后端注册接口返回成功', register.code === 0, register.message);
    check('注册赠送 100 初始金币', register.gold === 100, String(register.gold));

    await navigate(`${BASE}/`, 2000);
    const loggedIn = await evaluate(`(() => {
      const txt = (sel) => document.querySelector(sel)?.textContent?.trim() || '';
      return { user: txt('[data-rpg-user]'), gold: txt('[data-rpg-gold]'), lv: txt('[data-rpg-lv]') };
    })()`);
    check('登录态 HUD 显示后端昵称', loggedIn.user === 'E2E 验收员', loggedIn.user);
    check('登录态 HUD 显示后端金币', loggedIn.gold === '100', loggedIn.gold);
    check('登录态 HUD 显示后端等级', loggedIn.lv === '01', loggedIn.lv);

    // 登录后世界页左侧「登录 / 注册」切换为「退出登录」
    const worldAuth = await evaluate(`(() => {
      const login = document.querySelector('[data-world-login]');
      const logout = document.querySelector('[data-world-logout]');
      return { loginHidden: login?.hidden, logoutHidden: logout?.hidden };
    })()`);
    check(
      '登录后世界页登录按钮切换为退出登录',
      worldAuth.loginHidden === true && worldAuth.logoutHidden === false,
      JSON.stringify(worldAuth)
    );

    // ---------------------------------------------------------------- 2b. 已登录访问登录页 / 个人资料面板
    await navigate(`${BASE}/login/`, 2600);
    const loginRedirect = await evaluate(`({
      path: location.pathname,
      token: Boolean(localStorage.getItem('utmotc_jwt_token_v1'))
    })`);
    check('已登录访问 /login/ 自动返回首页', loginRedirect.path === '/', loginRedirect.path);

    await navigate(`${BASE}/`, 1800);
    await evaluate(`document.querySelector('#hud-btn-profile')?.click()`);
    await sleep(500);
    const profilePanel = await evaluate(`(() => {
      const pop = document.querySelector('#hud-profile-popover');
      const txt = (sel) => pop?.querySelector(sel)?.textContent?.trim() || '';
      return {
        hidden: pop?.hidden,
        name: txt('[data-rpg-user]'),
        username: txt('[data-rpg-username]'),
        hasLogout: Boolean(pop?.querySelector('#hpp-logout')),
        profileHref: pop?.querySelector('a[href="/profile/"]')?.getAttribute('href') || '',
        quickButtons: pop?.querySelectorAll('[data-open-checkin], [data-open-shop]').length || 0,
        stats: pop?.querySelectorAll('.hpp-stats > div').length || 0,
        onLoginPath: location.pathname,
      };
    })()`);
    check(
      '已登录点击头像弹出个人资料面板',
      profilePanel.hidden === false && profilePanel.onLoginPath === '/',
      JSON.stringify({ hidden: profilePanel.hidden, path: profilePanel.onLoginPath })
    );
    check('面板显示当前账号昵称', profilePanel.name === 'E2E 验收员', profilePanel.name);
    check('面板含等级/金币/签到/打卡四项资料', profilePanel.stats === 4, String(profilePanel.stats));
    check('面板含个人资料入口', profilePanel.profileHref === '/profile/', profilePanel.profileHref);
    check('面板已移除快捷跳转按钮', profilePanel.quickButtons === 0, String(profilePanel.quickButtons));
    check('面板含退出登录按钮', profilePanel.hasLogout === true, String(profilePanel.hasLogout));

    // 关闭面板，继续后续业务验证
    await evaluate(`document.body.click()`);

    // ---------------------------------------------------------------- 3. 详情页数据
    await navigate(`${BASE}/posts/anr-studio/`, 2200);
    const detail = await evaluate(`(async () => {
      const txt = (sel) => document.querySelector(sel)?.textContent?.trim() || '';
      const likes = await (await fetch('/api/v1/posts/likes')).json();
      return {
        apiCount: likes.data.likes['anr-studio'],
        btnText: txt('[data-project-like-btn]'),
        commentCount: txt('#project-comment-count'),
        commentItems: document.querySelectorAll('#project-comments-list .pixel-comment-item').length,
        firstComment: txt('#project-comments-list .pci-body'),
        claimBtn: txt('#btn-complete-quest'),
      };
    })()`);
    check(
      '点赞数来自后端并与 API 一致',
      detail.btnText.includes(String(detail.apiCount)),
      `button="${detail.btnText}" api=${detail.apiCount}`
    );
    check(
      '评论列表来自后端 PostgreSQL',
      detail.commentItems >= 1 && detail.firstComment.length > 0,
      `items=${detail.commentItems}`
    );
    check('打卡按钮初始为待打卡', detail.claimBtn.includes('直接完成'), detail.claimBtn);
    const baseLikes = Number(/(\d+)/.exec(detail.btnText)?.[1] || 0);

    // ---------------------------------------------------------------- 4. 项目打卡
    await evaluate(`document.querySelector('#btn-complete-quest')?.click()`);
    await sleep(4000);
    const afterCheckin = await evaluate(`(() => {
      const txt = (sel) => document.querySelector(sel)?.textContent?.trim() || '';
      return { gold: txt('[data-rpg-gold]'), boss: txt('#info-boss-status'), claim: txt('#btn-complete-quest') };
    })()`);
    check(
      '项目打卡后金币 +80（100 → 180）',
      Number.parseInt(afterCheckin.gold, 10) === 180,
      afterCheckin.gold
    );
    check('打卡后按钮变为已完成', !afterCheckin.claim.includes('直接完成'), afterCheckin.claim);

    // ---------------------------------------------------------------- 5. 点赞（含原地解锁）
    await evaluate(`document.querySelector('[data-project-like-btn]')?.click()`);
    await sleep(6000);
    const afterLike = await evaluate(`(() => {
      const btn = document.querySelector('[data-project-like-btn]');
      return {
        text: btn?.textContent?.trim() || '',
        gold: document.querySelector('[data-rpg-gold]')?.textContent?.trim() || '',
      };
    })()`);
    check('点赞后按钮显示已赞', afterLike.text.includes('已赞'), afterLike.text);
    check(
      '点赞数 +1',
      Number(/(\d+)/.exec(afterLike.text)?.[1] || 0) === baseLikes + 1,
      `${afterLike.text} (base ${baseLikes})`
    );
    check(
      '解锁点赞 30 金币并生效（180 → 150）',
      Number.parseInt(afterLike.gold, 10) === 150,
      afterLike.gold
    );

    // ---------------------------------------------------------------- 6. 解锁评论并发表
    await evaluate(`document.querySelector('#btn-inplace-unlock-comment')?.click()`);
    await sleep(3000);
    const formVisible = await evaluate(
      `!document.querySelector('#form-project-comment')?.hidden`
    );
    check('消耗 50 金币解锁评论后表单出现', formVisible === true, String(formVisible));

    await evaluate(`(() => {
      const area = document.querySelector('#comment-content-input');
      area.value = '前端 E2E 自动投稿：这套前后端分离的打卡与评论链路已经跑通！';
      area.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('#form-project-comment')?.dispatchEvent(new Event('submit', { cancelable: true }));
    })()`);
    await sleep(3000);
    const afterComment = await evaluate(`(() => {
      const items = Array.from(document.querySelectorAll('#project-comments-list .pci-body'));
      return {
        count: items.length,
        hasMine: items.some((el) => el.textContent.includes('E2E 自动投稿')),
        gold: document.querySelector('[data-rpg-gold]')?.textContent?.trim() || '',
      };
    })()`);
    check('新评论写入后端并出现在列表', afterComment.hasMine === true, `items=${afterComment.count}`);
    check('评论解锁扣费正确（150 → 100）', Number.parseInt(afterComment.gold, 10) === 100, afterComment.gold);

    // ---------------------------------------------------------------- 7. 商铺购买主题卡带
    await navigate(`${BASE}/`, 1800);
    await evaluate(`document.querySelector('#hud-btn-shop')?.click()`);
    await sleep(900);

    // 商铺「切换当前佩戴头衔」区块在浅色模式下应使用浅色背景
    const titlePickerTheme = await evaluate(`(() => {
      const probe = document.createElement('div');
      probe.className = 'title-picker-inner';
      probe.style.position = 'fixed';
      probe.style.left = '-9999px';
      document.body.appendChild(probe);
      const root = document.documentElement;
      const prev = root.dataset.theme;
      root.dataset.theme = 'light';
      const light = getComputedStyle(probe).backgroundColor;
      root.dataset.theme = 'dark';
      const dark = getComputedStyle(probe).backgroundColor;
      root.dataset.theme = prev;
      probe.remove();
      const rgb = light.match(/\\d+/g)?.map(Number) || [];
      const luminance = rgb.length >= 3 ? (rgb[0] + rgb[1] + rgb[2]) / 3 : 0;
      return { light, dark, luminance };
    })()`);
    check(
      '商铺头衔切换区块不再使用写死的深色背景',
      titlePickerTheme.light !== 'rgb(18, 24, 51)' && titlePickerTheme.luminance > 100,
      JSON.stringify(titlePickerTheme)
    );

    await evaluate(`document.querySelector('[data-cosmetic-id="theme-gameboy"]')?.click()`);
    await sleep(3200);
    const afterShop = await evaluate(`(() => {
      return {
        theme: document.documentElement.dataset.specialTheme || '',
        gold: document.querySelector('[data-rpg-gold]')?.textContent?.trim() || '',
        shopOpen: !document.querySelector('#shop-modal')?.hidden,
      };
    })()`);
    check('购买主题卡带后全站样式立即生效', afterShop.theme === 'theme-gameboy', afterShop.theme);
    check('主题卡带扣费 45 金币（100 → 55）', Number.parseInt(afterShop.gold, 10) === 55, afterShop.gold);

    // ---------------------------------------------------------------- 8. 刷新后持久化
    await navigate(`${BASE}/`, 1800);
    const afterReload = await evaluate(`(() => ({
      gold: document.querySelector('[data-rpg-gold]')?.textContent?.trim() || '',
      theme: document.documentElement.dataset.specialTheme || '',
      user: document.querySelector('[data-rpg-user]')?.textContent?.trim() || ''
    }))()`);
    check('刷新后金币来自后端持久化', Number.parseInt(afterReload.gold, 10) === 55, afterReload.gold);
    check('刷新后主题装扮保持启用', afterReload.theme === 'theme-gameboy', afterReload.theme);

    // ---------------------------------------------------------------- 8b. 签到面板可正常打开
    await navigate(`${BASE}/`, 1600);
    await evaluate(`document.querySelector('#hud-btn-checkin')?.click()`);
    await sleep(900);
    const checkinOpen = await evaluate(`!document.querySelector('#checkin-modal')?.hidden`);
    check('签到面板可正常打开', checkinOpen === true, String(checkinOpen));
    await evaluate(`document.querySelector('.js-checkin-close')?.click()`);

    // ---------------------------------------------------------------- 8b2. 个人资料页与修改密码
    await navigate(`${BASE}/profile/`, 3200);
    const profileView = await evaluate(`(() => {
      const txt = (id) => document.getElementById(id)?.textContent?.trim() || '';
      return {
        path: location.pathname,
        guardGone: !document.getElementById('profile-guard'),
        name: document.querySelector('[data-rpg-user]')?.textContent?.trim() || '',
        email: txt('profile-email'),
        role: txt('profile-role'),
        created: txt('profile-created'),
        hasForm: Boolean(document.getElementById('form-change-password')),
      };
    })()`);
    check('个人资料页可正常打开', profileView.path === '/profile/' && profileView.hasForm === true, profileView.path);
    check('个人资料页显示账号信息', profileView.name === 'E2E 验收员', profileView.name);
    check('个人资料页显示注册邮箱', profileView.email.includes('@example.com'), profileView.email);
    check('个人资料页显示普通用户角色', profileView.role.includes('普通用户'), profileView.role);

    await evaluate(`(() => {
      document.getElementById('pwd-old').value = 'wrong-password';
      document.getElementById('pwd-new').value = 'newSecret456';
      document.getElementById('pwd-confirm').value = 'newSecret456';
      document.getElementById('form-change-password')?.dispatchEvent(new Event('submit', { cancelable: true }));
    })()`);
    await sleep(1500);
    const wrongOld = await evaluate(`document.getElementById('profile-alert')?.textContent?.trim() || ''`);
    check('修改密码：原密码错误被拒绝', wrongOld.includes('原密码不正确'), wrongOld);

    await evaluate(`(() => {
      document.getElementById('pwd-old').value = 'secret123';
      document.getElementById('pwd-new').value = 'newSecret456';
      document.getElementById('pwd-confirm').value = 'newSecret456';
      document.getElementById('form-change-password')?.dispatchEvent(new Event('submit', { cancelable: true }));
    })()`);
    await sleep(2600);
    const changed = await evaluate(`document.getElementById('profile-alert')?.textContent?.trim() || ''`);
    check('修改密码成功提示', changed.includes('密码修改成功') || changed.includes('✓'), changed);

    const pwdLogin = await evaluate(`(async () => {
      const call = async (pw) => {
        const res = await fetch('/api/v1/auth/login', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: '${username}', password: pw })
        });
        const json = await res.json();
        return json.code;
      };
      return { oldPwd: await call('secret123'), newPwd: await call('newSecret456') };
    })()`);
    check(
      '改密后旧密码失效、新密码可登录',
      pwdLogin.oldPwd === 40101 && pwdLogin.newPwd === 0,
      JSON.stringify(pwdLogin)
    );

    // 未登录访客访问个人资料页会被引导登录
    await evaluate(`localStorage.removeItem('utmotc_jwt_token_v1'); true`);
    await navigate(`${BASE}/profile/`, 3000);
    const profileGuard = await evaluate(`({
      path: location.pathname,
      search: location.search,
      hasForm: Boolean(document.getElementById('form-change-password'))
    })`);
    check(
      '未登录访问 /profile/ 跳转到登录页',
      profileGuard.path === '/login/' && profileGuard.search.includes('redirect=%2Fprofile%2F'),
      JSON.stringify(profileGuard)
    );

    // 重新登录，继续后台相关验证
    await evaluate(`(async () => {
      const res = await fetch('/api/v1/auth/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: '${username}', password: 'newSecret456' })
      });
      const json = await res.json();
      if (json.code === 0) localStorage.setItem('utmotc_jwt_token_v1', json.data.token);
      return json.code;
    })()`);

    // ---------------------------------------------------------------- 8c. 普通账号无法进入后台
    await navigate(`${BASE}/admin/`, 3200);
    const normalAdminAttempt = await evaluate(`({ path: location.pathname })`);
    check(
      '普通账号访问 /admin/ 被拦截到管理员登录页',
      normalAdminAttempt.path.startsWith('/admin/login'),
      normalAdminAttempt.path
    );

    await navigate(`${BASE}/admin/login/`, 1600);
    await evaluate(`(() => {
      document.querySelector('#admin-user').value = '${username}';
      document.querySelector('#admin-pass').value = 'newSecret456';
      document.querySelector('#admin-token').value = 'PIXEL-2026';
      document.querySelector('#form-admin-login')?.dispatchEvent(new Event('submit', { cancelable: true }));
    })()`);
    await sleep(2400);
    const normalAdminLogin = await evaluate(`({
      path: location.pathname,
      message: document.querySelector('#admin-login-alert')?.textContent?.trim() || '',
      token: Boolean(localStorage.getItem('utmotc_jwt_token_v1'))
    })`);
    check(
      '普通账号无法通过后台登录页登录',
      normalAdminLogin.path.startsWith('/admin/login') && normalAdminLogin.message.includes('不是管理员'),
      normalAdminLogin.message
    );
    check('后台登录被拒后前台会话仍然有效', normalAdminLogin.token === true, String(normalAdminLogin.token));

    // ---------------------------------------------------------------- 8d. 个人资料面板退出登录
    await navigate(`${BASE}/`, 1800);
    await evaluate(`document.querySelector('#hud-btn-profile')?.click()`);
    await sleep(400);
    await evaluate(`document.querySelector('#hpp-logout')?.click()`);
    await sleep(800);
    const afterLogout = await evaluate(`({
      user: document.querySelector('[data-rpg-user]')?.textContent?.trim() || '',
      token: Boolean(localStorage.getItem('utmotc_jwt_token_v1')),
      popHidden: document.querySelector('#hud-profile-popover')?.hidden,
      worldLoginHidden: document.querySelector('[data-world-login]')?.hidden,
      worldLogoutHidden: document.querySelector('[data-world-logout]')?.hidden
    })`);
    check(
      '从个人资料面板退出登录后回到访客状态',
      !afterLogout.user.includes('E2E') && afterLogout.token === false && afterLogout.popHidden === true,
      JSON.stringify(afterLogout)
    );
    check(
      '退出后世界页恢复「登录 / 注册」按钮',
      afterLogout.worldLoginHidden === false && afterLogout.worldLogoutHidden === true,
      JSON.stringify({ login: afterLogout.worldLoginHidden, logout: afterLogout.worldLogoutHidden })
    );

    // ---------------------------------------------------------------- 9. 管理员后台
    const adminLogin = await evaluate(`(async () => {
      const res = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: '${ADMIN_USER}', password: '${ADMIN_PASS}' })
      });
      const json = await res.json();
      if (json.code === 0) {
        localStorage.setItem('utmotc_jwt_token_v1', json.data.token);
        localStorage.setItem('utmotc_admin_session_v1', JSON.stringify({ username: '${ADMIN_USER}', loginAt: new Date().toISOString() }));
      }
      return json.code;
    })()`);
    check('管理员账号登录成功', adminLogin === 0, String(adminLogin));

    await navigate(`${BASE}/admin/`, 4000);
    const adminView = await evaluate(`(async () => {
      const txt = (sel) => document.querySelector(sel)?.textContent?.trim() || '';
      const dash = await (await fetch('/api/v1/admin/dashboard', { headers: { Authorization: 'Bearer ' + localStorage.getItem('utmotc_jwt_token_v1') } })).json();
      return {
        path: location.pathname,
        kpiUsers: txt('#kpi-total-users'),
        kpiProjects: txt('#kpi-total-projects'),
        projectRows: document.querySelectorAll('#admin-projects-tbody tr').length,
        checkinRows: document.querySelectorAll('#admin-checkins-tbody tr').length,
        apiUsers: String(dash.data.totals.users),
        apiPosts: String(dash.data.totals.posts),
      };
    })()`);
    check('管理员成功停留在后台页面', adminView.path.startsWith('/admin'), adminView.path);
    check('后台 KPI 用户数与后端一致', adminView.kpiUsers === adminView.apiUsers, `${adminView.kpiUsers} vs ${adminView.apiUsers}`);
    check('后台 KPI 内容数与后端一致', adminView.kpiProjects === adminView.apiPosts, `${adminView.kpiProjects} vs ${adminView.apiPosts}`);
    check('后台内容表格从后端渲染（≥3 行）', adminView.projectRows >= 3, String(adminView.projectRows));
    check('后台签到审计表从后端渲染（≥2 行）', adminView.checkinRows >= 2, String(adminView.checkinRows));
    const adminMaskGone = await evaluate(`!document.getElementById('admin-guard-mask')`);
    check('管理员校验通过后移除后台遮罩', adminMaskGone === true, String(adminMaskGone));

    // 用户管理模块：提供提升/降级管理员按钮
    await evaluate(`document.querySelector('[data-admin-nav="users"]')?.click()`);
    await sleep(600);
    const roleButtons = await evaluate(`({
      roleButtons: document.querySelectorAll('#admin-users-tbody [data-user-role]').length,
      selfBadge: document.body.innerText.includes('当前登录账号'),
    })`);
    check('后台用户表提供提升/降级管理员按钮', roleButtons.roleButtons >= 1, String(roleButtons.roleButtons));
    check('当前登录账号不显示角色切换按钮（含标识）', roleButtons.selfBadge === true, String(roleButtons.selfBadge));

    // ---------------------------------------------------------------- 10. 后台发布内容 → 前台动态出现
    const articleSlug = `e2e-post-${Date.now().toString(36).slice(-5)}`;
    await evaluate(`(() => {
      document.querySelector('#btn-new-article-form')?.click();
      const set = (id, value) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.value = value;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      };
      set('pf-content-type', 'article');
      set('pf-slug', '${articleSlug}');
      set('pf-title', 'E2E 后台发布文章：前后端分离验收');
      set('pf-category', '技术随笔 / 博客');
      set('pf-area', '开源谷书斋');
      set('pf-exp', '100');
      set('pf-gold', '40');
      set('pf-item-name', 'E2E 验收书签');
      set('pf-desc', '由端到端脚本通过后台表单发布，用于验证 CMS 写入数据库并在前台动态展示。');
      set('pf-body', '## E2E 正文' + String.fromCharCode(10, 10) + '这条内容由自动化脚本发布，随后会被清理。');
      document.querySelector('#form-admin-project')?.dispatchEvent(new Event('submit', { cancelable: true }));
    })()`);
    await sleep(4000);

    const published = await evaluate(`(async () => {
      const res = await (await fetch('/api/v1/posts?contentType=article')).json();
      return { found: res.data.some((p) => p.slug === '${articleSlug}'), count: res.data.length };
    })()`);
    check('后台发布内容已写入 PostgreSQL', published.found === true, `article count=${published.count}`);

    await navigate(`${BASE}/posts/`, 3000);
    const dynamicCard = await evaluate(
      `Boolean(document.querySelector('.quest-card[data-slug="${articleSlug}"]'))`
    );
    check('仓库大厅动态出现后台新发布文章卡片', dynamicCard === true, String(dynamicCard));

    const cleaned = await evaluate(`(async () => {
      const res = await fetch('/api/v1/admin/posts/${articleSlug}', {
        method: 'DELETE',
        headers: { Authorization: 'Bearer ' + localStorage.getItem('utmotc_jwt_token_v1') }
      });
      const json = await res.json();
      return json.code;
    })()`);
    check('测试内容已清理', cleaned === 0, String(cleaned));

    // 退出后台：应停留在管理员登录页，且不会因“已登录管理员”被自动跳回后台
    await navigate(`${BASE}/admin/`, 3200);
    await evaluate(`document.querySelector('#btn-admin-logout')?.click()`);
    await sleep(2600);
    const afterAdminLogout = await evaluate(`({
      path: location.pathname,
      token: Boolean(localStorage.getItem('utmotc_jwt_token_v1')),
      hasForm: Boolean(document.querySelector('#form-admin-login'))
    })`);
    check(
      '退出后台后停留在管理员登录页（无循环跳转）',
      afterAdminLogout.path.startsWith('/admin/login') && afterAdminLogout.token === false,
      JSON.stringify(afterAdminLogout)
    );

    check(
      '前端控制台无未捕获异常',
      consoleErrors.filter((e) => !e.includes('favicon')).length === 0,
      consoleErrors.slice(0, 4).join(' | ') || 'clean'
    );

    ws.close();
  } finally {
    chrome.kill();
    await sleep(300);
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\n[e2e] ${results.length - failed.length}/${results.length} passed`);
  if (failed.length) {
    console.log('failed:', failed.map((f) => `${f.name} (${f.detail})`).join('; '));
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('[e2e] fatal:', err);
  process.exitCode = 1;
});