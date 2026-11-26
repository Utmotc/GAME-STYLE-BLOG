import { rpg, sfx, battle } from './rpg-engine';

interface MapEntity {
  id: string;
  type: 'building' | 'npc' | 'chest' | 'campfire' | 'monster' | 'cat';
  name: string;
  badge: string;
  iconKey: 'castle' | 'crystal' | 'fire' | 'cat' | 'fairy' | 'hammer' | 'chest' | 'key' | 'calendar' | 'check';
  x: number;
  y: number;
  radius: number;
  chestItem?: string;
  chestGold?: number;
  chestExp?: number;
  href?: string;
}

interface DialogChoice {
  label: string;
  action: () => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  text?: string;
  life: number;
  maxLife: number;
  kind: 'text' | 'smoke' | 'spark' | 'dust' | 'ambient';
}

interface SceneryProp {
  y: number;
  draw: () => void;
}

export function initOverworld() {
  const canvas = document.getElementById('world-canvas') as HTMLCanvasElement | null;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Virtual 16-bit world dimensions (480x270), backed by a 3x (1440x810) high-DPI buffer
  // so every virtual pixel is a razor-sharp 3x3 integer block and all text/icons render at native high resolution!
  const W = 480;
  const H = 270;
  const S = 3; // 3x integer supersampling scale (1440 x 810 backing buffer)
  canvas.width = W * S;
  canvas.height = H * S;
  ctx.imageSmoothingEnabled = false;

  const entities: MapEntity[] = [
    {
      id: 'guild',
      type: 'building',
      name: '开源仓库大厅 · 项目列表',
      badge: '开源仓库',
      iconKey: 'castle',
      x: 102,
      y: 126,
      radius: 36,
      href: '/posts/',
    },
    {
      id: 'tower',
      type: 'building',
      name: '404号作者高塔 · 档案与工坊',
      badge: '作者档案',
      iconKey: 'crystal',
      x: 414,
      y: 128,
      radius: 34,
      href: '/about/',
    },
    {
      id: 'campfire',
      type: 'campfire',
      name: '编译篝火营地 · 休息与主题切换',
      badge: '编译篝火',
      iconKey: 'fire',
      x: 234,
      y: 172,
      radius: 24,
    },
    {
      id: 'cat-bit',
      type: 'cat',
      name: '版本控制使魔「提交猫」',
      badge: '提交猫',
      iconKey: 'cat',
      x: 192,
      y: 178,
      radius: 20,
    },
    {
      id: 'npc-lia',
      type: 'npc',
      name: '向导 NPC · 仓库精灵',
      badge: '仓库精灵',
      iconKey: 'fairy',
      x: 154,
      y: 150,
      radius: 22,
    },
    {
      id: 'npc-smith',
      type: 'npc',
      name: '编译器铁匠 · 老周',
      badge: '铁匠老周',
      iconKey: 'hammer',
      x: 298,
      y: 152,
      radius: 22,
    },
    {
      id: 'chest-1',
      type: 'chest',
      name: '松林木宝箱',
      badge: '木宝箱',
      iconKey: 'chest',
      x: 46,
      y: 224,
      radius: 22,
      chestItem: 'coffee-elixir',
      chestGold: 35,
      chestExp: 45,
    },
    {
      id: 'chest-2',
      type: 'chest',
      name: '溪畔藏书箱',
      badge: '藏书箱',
      iconKey: 'chest',
      x: 436,
      y: 226,
      radius: 22,
      chestItem: 'sage-bookmark',
      chestGold: 45,
      chestExp: 55,
    },
    {
      id: 'chest-3',
      type: 'chest',
      name: '瀑布秘银宝箱',
      badge: '秘银宝箱',
      iconKey: 'key',
      x: 234,
      y: 88,
      radius: 22,
      chestItem: 'mithril-key',
      chestGold: 80,
      chestExp: 90,
    },
    {
      id: 'wild-slime',
      type: 'monster',
      name: '每日签到史莱姆 (每天限1次)',
      badge: '每日签到',
      iconKey: 'calendar',
      x: 384,
      y: 214,
      radius: 24,
    },
  ];

  const treeCoords: { x: number; y: number; variant: 'oak' | 'pine' }[] = [
    { x: 24, y: 92, variant: 'pine' },
    { x: 174, y: 82, variant: 'oak' },
    { x: 292, y: 84, variant: 'pine' },
    { x: 458, y: 94, variant: 'pine' },
    { x: 22, y: 178, variant: 'oak' },
    { x: 74, y: 242, variant: 'pine' },
    { x: 158, y: 246, variant: 'oak' },
    { x: 288, y: 244, variant: 'pine' },
    { x: 460, y: 186, variant: 'oak' },
  ];

  const lampCoords: { x: number; y: number }[] = [
    { x: 138, y: 134 },
    { x: 184, y: 154 },
    { x: 282, y: 154 },
    { x: 382, y: 136 },
  ];

  // Delta-time normalized movement speed (virtual pixels per second!)
  // 58 px/sec = relaxed, comfortable RPG walking pace (~0.95 px per 60Hz frame)
  const player = {
    x: 234,
    y: 208,
    walkSpeedPerSec: 58,
    dashing: true,
    dir: 'down' as 'up' | 'down' | 'left' | 'right',
    moving: false,
    targetX: null as number | null,
    targetY: null as number | null,
    targetEntity: null as MapEntity | null,
    waveTimer: 0,
    trail: [] as { x: number; y: number; alpha: number }[],
  };

  // 默认开启冲刺；Shift 为临时加速（松开后回到冲刺开关的锁定状态）
  let sprintLocked = true;

  const keys: Record<string, boolean> = {};
  const particles: Particle[] = [];
  let tick = 0; // Normalized 60Hz virtual tick
  let lastFrameTime = performance.now();
  let tickAccumulator = 0;
  let stepSoundCooldown = 0;
  let nearestEntity: MapEntity | null = null;

  for (let i = 0; i < 16; i += 1) {
    particles.push({
      x: 20 + Math.random() * (W - 40),
      y: 70 + Math.random() * (H - 85),
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.25,
      size: 2,
      color: i % 2 === 0 ? '#ffd447' : '#8fd9ff',
      life: Math.floor(Math.random() * 100),
      maxLife: 999999,
      kind: 'ambient',
    });
  }

  const portraitEl = document.getElementById('dialog-portrait') as HTMLImageElement | null;
  const speakerEl = document.getElementById('dialog-speaker');
  const textEl = document.getElementById('dialog-text');
  const choicesEl = document.getElementById('dialog-choices');
  const locationHintEl = document.getElementById('world-location-hint');
  const dashBtn = document.getElementById('btn-world-dash');
  const interactBtn = document.getElementById('btn-world-interact');

  let typeTimer: number | null = null;

  function showDialogue(
    speaker: string,
    portrait: string,
    text: string,
    choices: DialogChoice[] = []
  ) {
    if (portraitEl) portraitEl.src = portrait;
    if (speakerEl) speakerEl.textContent = speaker;
    if (typeTimer !== null) clearInterval(typeTimer);

    if (textEl) {
      textEl.textContent = '';
      let idx = 0;
      typeTimer = window.setInterval(() => {
        textEl.textContent = text.slice(0, idx + 1);
        if (idx % 3 === 0) sfx.type();
        idx += 1;
        if (idx >= text.length && typeTimer !== null) {
          clearInterval(typeTimer);
          typeTimer = null;
        }
      }, 16);
    }

    if (choicesEl) {
      choicesEl.innerHTML = '';
      choices.forEach((c, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'dialog-choice-btn';
        btn.innerHTML = `<span class="choice-num">${i + 1}</span><span>${c.label}</span>`;
        btn.addEventListener('click', () => {
          sfx.confirm();
          c.action();
        });
        choicesEl.appendChild(btn);
      });
    }
  }

  function spawnFloatText(x: number, y: number, text: string, color = '#ffd447') {
    particles.push({
      x,
      y,
      vx: 0,
      vy: -0.4,
      size: 2,
      color,
      text,
      life: 0,
      maxLife: 60,
      kind: 'text',
    });
  }

  function defaultLiaDialogue() {
    showDialogue(
      'NPC · 仓库精灵',
      '/assets/npc-lia.svg',
      '「欢迎来到 16-Bit UTMOTC 开源谷！你可以点击地面悠闲散步、过石拱桥看瀑布，每天找史莱姆签到一次，或进仓库大厅为项目打卡！」',
      [
        {
          label: '📜 推荐一个必读开源仓库',
          action: () => {
            showDialogue(
              'NPC · 仓库精灵',
              '/assets/npc-lia.svg',
              '「强烈推荐 S 级开源项目《ANR-Studio：给 ANR 做一个看得见的状态表》！阅读并完成该项目永久打卡还能拿到【Tauri 工作台】！」',
              [
                {
                  label: '🚀 立即前往阅读 ANR-Studio',
                  action: () => {
                    window.location.href = '/posts/anr-studio/';
                  },
                },
                {
                  label: '🗺️ 打开开源仓库全部列表',
                  action: () => {
                    window.location.href = '/posts/';
                  },
                },
                {
                  label: '↩ 返回上一层对话',
                  action: () => defaultLiaDialogue(),
                },
              ]
            );
          },
        },
        {
          label: '🗝️ 听说瀑布旁藏着一个秘银宝箱？',
          action: () => {
            showDialogue(
              'NPC · 仓库精灵',
              '/assets/npc-lia.svg',
              '「嘘！看到广场正北方、山崖瀑布旁边的紫色秘银宝箱了吗？里面藏着【GitHub 密钥】，拿到它就能直接解锁隐藏仓库 LoginCCITNet！」',
              [
                {
                  label: '🏃 自动寻路去开瀑布秘银宝箱！',
                  action: () => {
                    const chest3 = entities.find((e) => e.id === 'chest-3')!;
                    player.targetX = chest3.x;
                    player.targetY = chest3.y + 16;
                    player.targetEntity = chest3;
                  },
                },
                {
                  label: '↩ 返回上一层对话',
                  action: () => defaultLiaDialogue(),
                },
              ]
            );
          },
        },
        {
          label: '📅 打开每日签到日历 & 项目打卡面板',
          action: () => {
            rpg.openCheckInModal();
          },
        },
        {
          label: '👾 找签到史莱姆完成今日签到 (每天限1次)',
          action: () => {
            const slime = entities.find((e) => e.id === 'wild-slime')!;
            player.targetX = slime.x - 16;
            player.targetY = slime.y;
            player.targetEntity = slime;
          },
        },
      ]
    );
  }

  function interactWith(entity: MapEntity) {
    player.waveTimer = 28;
    if (rpg.isLoggedIn()) {
      rpg.unlockAchievement('first-step');
    }

    if (entity.type === 'building') {
      sfx.confirm();
      if (entity.id === 'guild') {
        showDialogue(
          '🏰 开源仓库大厅 · 项目打卡板',
          '/assets/npc-lia.svg',
          '「推开公会厚重的橡木大门，里面陈列着作者的开源仓库项目。每个账号可以对每个仓库进行 1 次永久打卡并领取专属装备！」',
          [
            {
              label: '🚪 进入开源仓库大厅 (/posts/)',
              action: () => {
                window.location.href = '/posts/';
              },
            },
            {
              label: '📖 直接阅读：ANR-Studio',
              action: () => {
                window.location.href = '/posts/anr-studio/';
              },
            },
            { label: '↩ 留在村落继续探索', action: () => defaultLiaDialogue() },
          ]
        );
      } else {
        showDialogue(
          '🔮 404号作者高塔 · 档案与工坊',
          '/assets/avatar.svg',
          `「当前账号等级 ${String(rpg.state.level).padStart(2, '0')}，持有 ${rpg.state.gold} 枚金币。塔内展示了作者 UTMOTC 的技术栈星盘、工具背包、成就墙与积分商店。」`,
          [
            {
              label: '🧙‍♂️ 进入作者档案与工具工坊 (/about/)',
              action: () => {
                window.location.href = '/about/';
              },
            },
            {
              label: '🧪 饮用高塔灵泉恢复满状态',
              action: () => {
                rpg.healFull('高塔灵泉');
                spawnFloatText(player.x, player.y - 22, '生命/法力全满！', '#6fd37b');
              },
            },
            { label: '↩ 留在村落继续探索', action: () => defaultLiaDialogue() },
          ]
        );
      }
      return;
    }

    if (entity.type === 'cat') {
      if (!rpg.requireAuth('与使魔提交猫互动领奖')) return;
      sfx.meow();
      if (rpg.isRemote) {
        // 云端模式：奖励与每日次数由后端数据库裁决
        void rpg.petCat();
      } else {
        rpg.state.pettedCatCount += 1;
        rpg.unlockAchievement('cat-lover');
        if (rpg.state.pettedCatCount === 1) {
          rpg.gainExp(20, '撸猫使魔提交猫');
          rpg.gainGold(15, '提交猫叼来的幸运币');
        } else {
          rpg.save();
        }
      }
      spawnFloatText(entity.x, entity.y - 20, '♥ 呼噜噜~', '#ff8f80');
      const catLines = [
        '「喵呜～（提交猫用毛茸茸的脑袋蹭了蹭你的手，顺便一口吞掉了两个 git merge 冲突。）」',
        '「呼噜噜……（提交猫在篝火旁翻了个身露出肚皮：代码写累了就去签个到喝杯咖啡喵！）」',
        '「喵！（提交猫踩了踩机械键盘，帮你把 cargo check 的警告全部清零了！）」',
      ];
      const line = catLines[(rpg.state.pettedCatCount - 1) % catLines.length]!;
      showDialogue('🐈 版本控制使魔 · 提交猫（Lv.99）', '/assets/cat-bit.svg', line, [
        {
          label: '🐟 再挠挠提交猫的下巴 (听 8-bit 呼噜)',
          action: () => interactWith(entity),
        },
        {
          label: '🎒 查看提交猫在装备栏里的属性加成',
          action: () => {
            window.location.href = '/about/';
          },
        },
        { label: '↩ 返回广场', action: () => defaultLiaDialogue() },
      ]);
      return;
    }

    if (entity.type === 'campfire') {
      if (rpg.isLoggedIn()) {
        rpg.healFull('编译篝火小憩');
        spawnFloatText(entity.x, entity.y - 22, '✨ 状态全满', '#6fd37b');
      }
      showDialogue(
        '🔥 编译篝火营地 · 休息与主题切换',
        '/assets/avatar.svg',
        '「温暖的像素篝火与炼金药锅咕嘟作响，你的生命与法力已完全恢复！你还可以拨动篝火切换全站的浅色 / 深色主题。」',
        [
          {
            label: '🌗 拨动篝火切换：浅色 / 深色主题',
            action: () => {
              rpg.toggleTheme();
            },
          },
          {
            label: '🎵 奏响 / 暂停 16-Bit 开源谷芯片背景乐',
            action: () => {
              rpg.toggleBGM();
            },
          },
          { label: '↩ 结束休息', action: () => defaultLiaDialogue() },
        ]
      );
      return;
    }

    if (entity.type === 'chest') {
      if (!rpg.requireAuth(`开启地图宝箱【${entity.name}】`)) return;
      const opened = rpg.state.openedChests.includes(entity.id);
      if (opened) {
        sfx.blip();
        showDialogue(
          `📦 ${entity.name}（已开启）`,
          '/assets/avatar.svg',
          '「这个宝箱已经被你开启过啦，里面的战利品已经存放在你的工具背包里！」',
          [
            {
              label: '🎒 打开作者档案查看工具背包',
              action: () => {
                window.location.href = '/about/';
              },
            },
            { label: '↩ 继续探索开源谷', action: () => defaultLiaDialogue() },
          ]
        );
      } else {
        // 云端模式：宝箱一次性奖励由后端事务结算
        void rpg.openChest(entity.id, {
          name: entity.name,
          gold: entity.chestGold,
          exp: entity.chestExp,
          item: entity.chestItem,
        });
        sfx.chest();
        spawnFloatText(entity.x, entity.y - 20, `+${entity.chestGold} 金币 +宝物!`, '#ffd447');

        const msg =
          entity.chestItem === 'mithril-key'
            ? '「🎉 咔哒！你打开了瀑布旁的秘银宝箱，获得了【GitHub 密钥】、80 枚金币与 90 经验！现在你可以前往仓库大厅直接阅读《LoginCCITNet》了！」'
            : `「🎉 宝箱弹开了！你获得了 +${entity.chestGold} 金币、+${entity.chestExp} 经验 以及一件实用开发者装备，已自动收入背包！」`;

        showDialogue(`📦 开启成功 · ${entity.name}`, '/assets/avatar.svg', msg, [
          {
            label:
              entity.chestItem === 'mithril-key'
                ? '🗝️ 立即前往阅读《LoginCCITNet》！'
                : '🎒 前往工具背包穿戴新装备',
            action: () => {
              window.location.href =
                entity.chestItem === 'mithril-key'
                  ? '/posts/loginccitnet/'
                  : '/about/';
            },
          },
          { label: '↩ 继续寻找其他宝箱', action: () => defaultLiaDialogue() },
        ]);
      }
      return;
    }

    if (entity.type === 'monster') {
      battle.startBattle('wild-slime');
      return;
    }

    if (entity.id === 'npc-lia') {
      sfx.confirm();
      defaultLiaDialogue();
      return;
    }

    if (entity.id === 'npc-smith') {
      sfx.confirm();
      showDialogue(
        '🔨 编译器铁匠 · 老周',
        '/assets/avatar.svg',
        '「叮当！好工具就像千锤百炼的秘银刃，打开就能用，关掉不打扰！想在我这儿兑换补给，还是查看你的签到打卡记录？」',
        [
          {
            label: '☕ 花费 25 金币购买并饮用【手冲咖啡】',
            action: () => {
              rpg.buyItem('coffee-elixir');
            },
          },
          {
            label: '🥽 花费 80 金币锻造【VS Code 护目镜 (智力+14)】',
            action: () => {
              rpg.buyItem('crt-goggles');
            },
          },
          {
            label: '📅 打开每日签到日历 & 项目打卡面板',
            action: () => {
              rpg.openCheckInModal();
            },
          },
          { label: '↩ 告别铁匠老周', action: () => defaultLiaDialogue() },
        ]
      );
    }
  }

  const syncDashBtn = () => {
    if (!dashBtn) return;
    dashBtn.textContent = player.dashing ? '⚡ 冲刺: 开' : '⚡ 冲刺: 关';
    dashBtn.classList.toggle('is-active', player.dashing);
  };
  syncDashBtn();

  dashBtn?.addEventListener('click', () => {
    sfx.blip();
    sprintLocked = !sprintLocked;
    player.dashing = sprintLocked;
    syncDashBtn();
  });

  interactBtn?.addEventListener('click', () => {
    if (nearestEntity) {
      interactWith(nearestEntity);
    } else {
      const lia = entities.find((e) => e.id === 'npc-lia')!;
      interactWith(lia);
    }
  });

  window.addEventListener('keydown', (e) => {
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const modalOpen =
      !document.getElementById('battle-modal')?.hidden ||
      !document.getElementById('checkin-modal')?.hidden ||
      !document.getElementById('pause')?.hidden;
    if (modalOpen) return;

    const k = e.key.toLowerCase();
    if (k === 'shift') {
      player.dashing = true;
      syncDashBtn();
    }
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      keys[k] = true;
      player.targetX = null;
      player.targetY = null;
      player.targetEntity = null;
      if (k.startsWith('arrow')) e.preventDefault();
    } else if (k === ' ' || k === 'e' || k === 'enter') {
      e.preventDefault();
      if (nearestEntity) {
        interactWith(nearestEntity);
      } else {
        player.waveTimer = 28;
        sfx.blip();
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    keys[k] = false;
    if (k === 'shift') {
      // 松开 Shift 后回到冲刺开关的锁定状态（默认开）
      player.dashing = sprintLocked;
      syncDashBtn();
    }
  });

  document.querySelectorAll<HTMLElement>('[data-map-goto]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.mapGoto;
      const ent = entities.find((e) => e.id === targetId);
      if (ent) {
        sfx.blip();
        player.targetX = ent.x;
        player.targetY = Math.min(H - 14, ent.y + 18);
        player.targetEntity = ent;
      }
    });
  });

  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = W / rect.width;
    const scaleY = H / rect.height;
    const cx = Math.round((e.clientX - rect.left) * scaleX);
    const cy = Math.round((e.clientY - rect.top) * scaleY);

    const clickedEntity = entities.find((ent) => {
      const dx = ent.x - cx;
      const dy = ent.y - 10 - cy;
      return Math.hypot(dx, dy) <= ent.radius;
    });

    sfx.blip();
    if (clickedEntity) {
      const distToPlayer = Math.hypot(clickedEntity.x - player.x, clickedEntity.y - player.y);
      if (distToPlayer <= clickedEntity.radius + 20) {
        interactWith(clickedEntity);
      } else {
        player.targetX = clickedEntity.x;
        player.targetY = Math.min(H - 12, clickedEntity.y + 16);
        player.targetEntity = clickedEntity;
      }
    } else {
      player.targetX = Math.max(18, Math.min(W - 18, cx));
      player.targetY = Math.max(76, Math.min(H - 12, cy));
      player.targetEntity = null;
    }
  });

  defaultLiaDialogue();

  // ============================================================================
  // 3X SUPERSAMPLED PIXEL ENGINE & CRISP PIXEL ICON MATRICES
  // ============================================================================
  // Every virtual pixel (1x1 in 480x270) is drawn as an exact SxS (3x3) block on the 1440x810 buffer!
  function px(x: number, y: number, w: number, h: number, fill: string) {
    ctx!.fillStyle = fill;
    ctx!.fillRect(
      Math.round(x) * S,
      Math.round(y) * S,
      Math.max(1, Math.round(w)) * S,
      Math.max(1, Math.round(h)) * S
    );
  }

  function drawDitherBand(y: number, h: number, colA: string, colB: string) {
    px(0, y, W, h, colA);
    for (let dy = 0; dy < h; dy += 2) {
      const offset = (dy / 2) % 2 === 0 ? 0 : 2;
      for (let dx = offset; dx < W; dx += 4) {
        px(dx, y + dy, 2, 2, colB);
      }
    }
  }

  function drawSpriteMatrix(
    cx: number,
    bottomY: number,
    rows: string[],
    palette: Record<string, string>,
    scale = 1,
    flipX = false
  ) {
    const h = rows.length;
    const w = rows[0]?.length || 0;
    const startX = Math.round(cx - (w * scale) / 2);
    const startY = Math.round(bottomY - h * scale);

    for (let r = 0; r < h; r += 1) {
      const row = rows[r]!;
      for (let c = 0; c < w; c += 1) {
        const ch = row[flipX ? w - 1 - c : c]!;
        if (ch === '.' || ch === ' ') continue;
        const col = palette[ch];
        if (!col) continue;
        px(startX + c * scale, startY + r * scale, scale, scale, col);
      }
    }
  }

  // Hand-crafted 8x8 pixel icons for badges (replaces blurry browser emojis!)
  const MINI_ICONS: Record<MapEntity['iconKey'], { rows: string[]; pal: Record<string, string> }> = {
    castle: {
      pal: { R: '#ff6b57', Y: '#ffd447', W: '#fff6d6', K: '#14182e' },
      rows: [
        'R.RR.RR.',
        'RRRRRRRR',
        '.WWWWWW.',
        '.WYYWYY.',
        '.WWWWWW.',
        '.WWKKWW.',
        '.WWKKWW.',
      ],
    },
    crystal: {
      pal: { C: '#8fd9ff', W: '#ffffff', P: '#b48eff', Y: '#ffd447' },
      rows: [
        '...YY...',
        '..CPPC..',
        '.CWPPWC.',
        'CCWPPWCC',
        '.CPPPPC.',
        '..CPPC..',
        '...YY...',
      ],
    },
    fire: {
      pal: { R: '#e85d4a', O: '#ff9638', Y: '#ffd447', W: '#ffffff' },
      rows: [
        '....R...',
        '..R.OR..',
        '.ROOOOR.',
        'ROOYYOOR',
        'ROYWWOOR',
        '.ROYYOR.',
        '..RRRR..',
      ],
    },
    cat: {
      pal: { K: '#ffd447', P: '#ff8f80', W: '#ffffff' },
      rows: [
        'K.....K.',
        'KK...KK.',
        'KKKKKKK.',
        'KWKKKWK.',
        'KKKPKKK.',
        '.KKKKK..',
        '..RRR...',
      ],
    },
    fairy: {
      pal: { C: '#8fd9ff', Y: '#ffd447', W: '#ffffff' },
      rows: [
        '...YY...',
        'W.CCCC.W',
        'WWCCCCWW',
        '.WCCCCW.',
        '..YYYY..',
        '..CCCC..',
        '...CC...',
      ],
    },
    hammer: {
      pal: { S: '#c2cbe6', G: '#7d85a3', B: '#b86228', Y: '#ffd447' },
      rows: [
        '.SSSSSS.',
        'SSSSSSSS',
        '.GGGGGG.',
        '...BB...',
        '...BB...',
        '...YY...',
        '...BB...',
      ],
    },
    chest: {
      pal: { B: '#db8346', D: '#8f4919', Y: '#ffd447', W: '#ffffff' },
      rows: [
        '.YYYYYY.',
        'YBBBBBBY',
        'YYYYYYYY',
        'YBBWWBBY',
        'YDDDDDDY',
        'YYYYYYYY',
      ],
    },
    key: {
      pal: { Y: '#ffd447', W: '#fffdf0' },
      rows: [
        '.YYYY...',
        'YW..WY..',
        'YW..WY..',
        '.YYYY...',
        '...YY...',
        '...YYYY.',
        '...YY.Y.',
      ],
    },
    calendar: {
      pal: { R: '#ff6b57', W: '#fff6d6', Y: '#ffd447', G: '#46a85e' },
      rows: [
        '.R....R.',
        'RRRRRRRR',
        'WWWWWWWW',
        'WYYWWGGW',
        'WYYWWGGW',
        'WWWWWWWW',
      ],
    },
    check: {
      pal: { G: '#6fd37b', W: '#ffffff' },
      rows: [
        '......GG',
        '.....GGW',
        '....GGW.',
        'GG.GGW..',
        '.GGGW...',
        '..GG....',
      ],
    },
  };

  function drawMiniIconInScreenSpace(
    screenX: number,
    screenY: number,
    iconKey: MapEntity['iconKey'],
    pixelSize = 2
  ) {
    const icon = MINI_ICONS[iconKey];
    if (!icon) return;
    icon.rows.forEach((row, r) => {
      for (let c = 0; c < row.length; c += 1) {
        const ch = row[c]!;
        if (ch === '.' || ch === ' ') continue;
        const col = icon.pal[ch];
        if (!col) continue;
        ctx!.fillStyle = col;
        ctx!.fillRect(
          Math.round(screenX + c * pixelSize),
          Math.round(screenY + r * pixelSize),
          pixelSize,
          pixelSize
        );
      }
    });
  }

  // ============================================================================
  // SCENERY & ENVIRONMENT RENDERING (480x270 VIRTUAL GRID AT 3X SHARPNESS)
  // ============================================================================
  function drawBackdropAndTerrain(isNight: boolean) {
    if (isNight) {
      px(0, 0, W, 20, '#0a0e24');
      drawDitherBand(18, 6, '#0a0e24', '#141c3d');
      px(0, 24, W, 20, '#141c3d');
      drawDitherBand(42, 6, '#141c3d', '#222f5e');
      px(0, 48, W, 22, '#222f5e');

      const stars = [
        [28, 12], [68, 22], [112, 10], [156, 26], [204, 14], [254, 9],
        [298, 20], [372, 12], [446, 18], [92, 34], [228, 30], [326, 28],
      ];
      stars.forEach(([sx, sy], idx) => {
        const phase = (Math.floor(tick) + idx * 17) % 60;
        if (phase < 45) {
          px(sx!, sy!, 2, 2, idx % 3 === 0 ? '#ffd447' : '#ffffff');
          if (phase < 15 && idx % 2 === 0) {
            px(sx! - 2, sy!, 6, 2, 'rgba(255, 255, 255, 0.35)');
            px(sx!, sy! - 2, 2, 6, 'rgba(255, 255, 255, 0.35)');
          }
        }
      });

      px(412, 8, 22, 22, 'rgba(255, 212, 71, 0.12)');
      px(416, 12, 14, 14, '#fff6d6');
      px(418, 10, 10, 18, '#fff6d6');
      px(414, 14, 18, 10, '#fff6d6');
      px(413, 12, 10, 12, '#0a0e24');
      px(424, 18, 2, 2, '#e6c875');
    } else {
      px(0, 0, W, 20, '#459df0');
      drawDitherBand(18, 6, '#459df0', '#70befa');
      px(0, 24, W, 20, '#70befa');
      drawDitherBand(42, 6, '#70befa', '#ace0ff');
      px(0, 48, W, 22, '#ace0ff');

      const sunPulse = Math.floor(tick / 25) % 2;
      px(412 - sunPulse, 8 - sunPulse, 22 + sunPulse * 2, 22 + sunPulse * 2, 'rgba(255, 212, 71, 0.28)');
      px(415, 11, 16, 16, '#ffd447');
      px(413, 13, 20, 12, '#ffd447');
      px(417, 9, 12, 20, '#ffd447');
      px(418, 14, 10, 10, '#fffdf0');
    }

    const clouds = [
      { base: 30, y: 14, w: 44, speed: 0.1 },
      { base: 190, y: 22, w: 36, speed: 0.07 },
      { base: 340, y: 12, w: 48, speed: 0.09 },
    ];
    clouds.forEach((c) => {
      const cx = ((c.base + tick * c.speed) % (W + 80)) - 50;
      const cTop = isNight ? '#3d4c85' : '#ffffff';
      const cMid = isNight ? '#2c3869' : '#f2f6ff';
      const cBot = isNight ? '#1d264d' : '#c7ddf5';
      px(cx + 8, c.y, c.w - 16, 4, cTop);
      px(cx + 4, c.y + 3, c.w - 8, 5, cTop);
      px(cx, c.y + 6, c.w, 5, cMid);
      px(cx + 2, c.y + 10, c.w - 4, 3, cBot);
    });

    const mtnPeaks = [
      { x: 0, w: 84, h: 36 },
      { x: 64, w: 96, h: 46 },
      { x: 140, w: 88, h: 34 },
      { x: 206, w: 110, h: 48 },
      { x: 294, w: 92, h: 38 },
      { x: 366, w: 114, h: 44 },
    ];
    mtnPeaks.forEach((m) => {
      const baseCol = isNight ? '#192347' : '#4a6e91';
      const litCol = isNight ? '#263566' : '#658eb3';
      const snowCol = isNight ? '#8fa8d6' : '#f5faff';
      const steps = 10;
      for (let s = 0; s < steps; s += 1) {
        const ratio = s / steps;
        const sliceW = Math.round(m.w * (1 - ratio * 0.78));
        const sliceX = Math.round(m.x + (m.w - sliceW) / 2);
        const sliceY = Math.round(68 - (s + 1) * (m.h / steps));
        const sliceH = Math.ceil(m.h / steps) + 1;
        px(sliceX, sliceY, sliceW, sliceH, baseCol);
        px(sliceX, sliceY, Math.ceil(sliceW * 0.45), sliceH, litCol);
        if (s >= steps - 3) {
          px(sliceX + 2, sliceY, Math.max(4, sliceW - 4), sliceH, snowCol);
        }
      }
    });

    px(0, 62, W, 10, isNight ? '#14302b' : '#266345');
    for (let rx = 0; rx < W; rx += 12) {
      const bump = (rx * 7) % 6;
      px(rx, 58 + bump, 10, 8, isNight ? '#1c423a' : '#327d56');
    }
    px(0, 68, W, 8, isNight ? '#2b2d42' : '#6e655f');
    px(0, 68, W, 3, isNight ? '#3f4361' : '#8c827a');

    const grassBase = isNight ? '#1c473b' : '#48a35c';
    const grassTileAlt = isNight ? '#194035' : '#429955';
    const grassHi = isNight ? '#296350' : '#6bd177';
    const grassShadow = isNight ? '#13332a' : '#317a43';

    px(0, 74, W, H - 74, grassBase);

    for (let tx = 0; tx < W; tx += 16) {
      for (let ty = 74; ty < H; ty += 16) {
        if (((tx / 16 + Math.floor(ty / 16)) & 1) === 0) {
          px(tx, ty, 16, 16, grassTileAlt);
        }
        const seed = (tx * 19 + ty * 31) % 17;
        if (seed < 5) {
          px(tx + 4, ty + 6, 2, 3, grassShadow);
          px(tx + 6, ty + 5, 2, 4, grassHi);
          px(tx + 8, ty + 7, 2, 2, grassShadow);
        } else if (seed === 7 || seed === 11) {
          px(tx + 6, ty + 8, 6, 2, grassShadow);
          px(tx + 8, ty + 6, 2, 2, seed === 7 ? '#ffd447' : '#ff8f80');
          px(tx + 7, ty + 7, 2, 2, '#fffdf0');
        }
      }
    }

    const waterDeep = isNight ? '#183666' : '#297ec4';
    const waterMid = isNight ? '#224b8a' : '#3fa2eb';
    const waterFoam = isNight ? '#90c8ff' : '#dff6ff';
    const bankDark = isNight ? '#2d2938' : '#786048';
    const bankLight = isNight ? '#423d52' : '#ab8e6c';

    px(328, 56, 38, 22, bankDark);
    px(332, 56, 30, 22, waterMid);
    for (let wf = 0; wf < 5; wf += 1) {
      const wfY = 56 + ((tick * 0.6 + wf * 5) % 20);
      px(335 + wf * 5, wfY, 3, 5, waterFoam);
    }
    const foamPulse = Math.floor(tick / 10) % 2;
    px(330 - foamPulse, 73, 34 + foamPulse * 2, 6, waterFoam);
    px(334, 71, 26, 3, '#ffffff');

    for (let ry = 76; ry < H; ry += 4) {
      const curve = Math.round(Math.sin((ry - 76) * 0.035) * 10);
      const rx = 330 + curve;
      px(rx - 4, ry, 42, 4, bankDark);
      px(rx - 2, ry, 38, 4, bankLight);
      px(rx, ry, 34, 4, waterDeep);
      px(rx + 3, ry, 28, 4, waterMid);
      if (((ry + Math.floor(tick * 0.45)) % 18) < 4) {
        px(rx + 8 + ((ry * 3) % 14), ry + 1, 6, 2, waterFoam);
      }
    }

    const lilies = [
      { x: 342, y: 112 },
      { x: 356, y: 196 },
      { x: 344, y: 238 },
    ];
    lilies.forEach((l) => {
      px(l.x, l.y, 7, 5, isNight ? '#1f5c44' : '#359452');
      px(l.x + 1, l.y - 1, 5, 6, isNight ? '#287556' : '#56c26e');
      px(l.x + 2, l.y + 1, 3, 2, '#ff8f80');
    });

    const stoneBase = isNight ? '#444866' : '#cfc0a3';
    const stoneHi = isNight ? '#595f85' : '#e6d9be';
    const stoneLo = isNight ? '#2b2e45' : '#9e8c6e';
    const curbCol = isNight ? '#23263b' : '#7a684d';

    function drawCobbleRoad(rx: number, ry: number, rw: number, rh: number) {
      px(rx - 2, ry - 2, rw + 4, rh + 4, curbCol);
      px(rx, ry, rw, rh, stoneBase);
      for (let sx = rx + 2; sx < rx + rw - 4; sx += 8) {
        for (let sy = ry + 2; sy < ry + rh - 3; sy += 6) {
          const shift = (sy / 6) % 2 === 0 ? 0 : 3;
          px(sx + shift, sy, 5, 4, stoneLo);
          px(sx + shift, sy, 4, 3, stoneHi);
        }
      }
    }

    drawCobbleRoad(76, 152, 344, 24);
    drawCobbleRoad(90, 120, 24, 36);
    drawCobbleRoad(402, 122, 24, 34);
    drawCobbleRoad(184, 138, 100, 56);
    drawCobbleRoad(222, 192, 24, 68);
    for (let py = 92; py < 136; py += 9) {
      px(229, py, 10, 6, curbCol);
      px(230, py + 1, 8, 4, stoneHi);
    }

    const bx = 320;
    const by = 148;
    const bw = 54;
    const bh = 28;
    px(bx + 2, by + bh, bw - 4, 5, 'rgba(10, 14, 30, 0.45)');
    px(bx, by, bw, bh, '#472c18');
    px(bx + 2, by + 2, bw - 4, bh - 4, '#8a5936');
    for (let pxX = bx + 4; pxX < bx + bw - 4; pxX += 6) {
      px(pxX, by + 2, 4, bh - 4, '#a66f46');
      px(pxX, by + 3, 4, 2, '#c2885d');
    }
    px(bx - 2, by - 3, bw + 4, 5, '#595f75');
    px(bx - 2, by + bh - 2, bw + 4, 5, '#595f75');
    [bx - 2, bx + bw - 4].forEach((postX) => {
      px(postX, by - 6, 6, 8, '#373b4d');
      px(postX + 1, by - 5, 4, 6, '#7b829e');
      px(postX + 1, by - 7, 4, 2, '#ffd447');
      px(postX, by + bh - 3, 6, 8, '#373b4d');
      px(postX + 1, by + bh - 2, 4, 6, '#7b829e');
    });

    function drawFenceRow(fx: number, fy: number, count: number) {
      for (let i = 0; i < count; i += 1) {
        const x = fx + i * 12;
        px(x, fy + 2, 12, 2, '#5c3a21');
        px(x, fy + 6, 12, 2, '#5c3a21');
        px(x, fy, 4, 10, '#472c18');
        px(x + 1, fy + 1, 2, 8, '#9e6b43');
      }
    }
    drawFenceRow(64, 180, 7);
    drawFenceRow(154, 126, 3);
    drawFenceRow(268, 126, 3);

    function drawFlowerbed(fx: number, fy: number) {
      px(fx, fy, 26, 10, '#5c3a21');
      px(fx + 2, fy + 2, 22, 6, '#3b2313');
      px(fx + 3, fy + 1, 20, 6, '#2f7a44');
      const cols = ['#ff6b57', '#ffd447', '#8fd9ff', '#ff8fb8'];
      for (let i = 0; i < 4; i += 1) {
        px(fx + 4 + i * 5, fy, 3, 3, cols[i]!);
        px(fx + 5 + i * 5, fy + 1, 1, 1, '#ffffff');
      }
    }
    drawFlowerbed(54, 134);
    drawFlowerbed(124, 134);
    drawFlowerbed(186, 196);
    drawFlowerbed(256, 196);
  }

  function drawDetailedTree(x: number, y: number, variant: 'oak' | 'pine', isNight: boolean) {
    px(x - 12, y - 3, 24, 6, 'rgba(10, 14, 28, 0.35)');
    px(x - 4, y - 16, 8, 16, '#3b2314');
    px(x - 3, y - 15, 4, 14, '#70462a');
    px(x - 2, y - 14, 2, 12, '#94603c');

    if (variant === 'pine') {
      const cDark = isNight ? '#11302a' : '#1e5938';
      const cMid = isNight ? '#19473d' : '#2d7d4c';
      const cLit = isNight ? '#286957' : '#4eb369';
      const tiers = [
        { dy: -14, w: 28, h: 10 },
        { dy: -23, w: 22, h: 10 },
        { dy: -31, w: 16, h: 9 },
        { dy: -37, w: 8, h: 7 },
      ];
      tiers.forEach((t) => {
        px(x - t.w / 2 - 1, y + t.dy - 1, t.w + 2, t.h + 2, '#14182e');
        px(x - t.w / 2, y + t.dy, t.w, t.h, cDark);
        px(x - t.w / 2 + 1, y + t.dy, t.w - 4, t.h - 2, cMid);
        px(x - t.w / 2 + 2, y + t.dy + 1, Math.floor(t.w * 0.45), t.h - 4, cLit);
      });
    } else {
      const cOut = '#14182e';
      const cDark = isNight ? '#173d32' : '#276b3f';
      const cMid = isNight ? '#225947' : '#3ea158';
      const cLit = isNight ? '#337d62' : '#6fd37b';
      const cGold = isNight ? '#469c78' : '#a3eb8d';

      px(x - 16, y - 34, 32, 20, cOut);
      px(x - 13, y - 38, 26, 26, cOut);
      px(x - 15, y - 33, 30, 18, cDark);
      px(x - 12, y - 37, 24, 24, cDark);
      px(x - 14, y - 33, 26, 15, cMid);
      px(x - 11, y - 36, 20, 19, cMid);
      px(x - 12, y - 35, 14, 10, cLit);
      px(x - 8, y - 36, 10, 6, cGold);
      px(x + 2, y - 31, 8, 7, cLit);
    }
  }

  function drawStreetlamp(x: number, y: number, isNight: boolean) {
    if (isNight) {
      ctx!.fillStyle = 'rgba(255, 212, 71, 0.14)';
      ctx!.beginPath();
      ctx!.arc(x * S, (y - 18) * S, (24 + Math.sin(tick * 0.1) * 2) * S, 0, Math.PI * 2);
      ctx!.fill();
    }
    px(x - 3, y - 2, 6, 3, 'rgba(0,0,0,0.35)');
    px(x - 2, y - 4, 4, 4, '#23283d');
    px(x - 1, y - 20, 2, 17, '#343b59');
    px(x - 4, y - 25, 8, 6, '#14182e');
    px(x - 3, y - 24, 6, 4, isNight ? '#ffd447' : '#a8e6ff');
    if (isNight) {
      px(x - 2, y - 23, 4, 2, '#ffffff');
    }
    px(x - 5, y - 26, 10, 2, '#23283d');
    px(x - 3, y - 28, 6, 2, '#343b59');
  }

  function drawGuildHall(x: number, y: number, isNight: boolean) {
    px(x - 44, y - 4, 88, 8, 'rgba(10, 14, 28, 0.4)');
    px(x - 40, y - 10, 80, 10, '#14182e');
    px(x - 39, y - 9, 78, 8, '#5a607a');
    for (let sx = x - 36; sx < x + 36; sx += 10) {
      px(sx, y - 8, 8, 5, '#767d9c');
    }

    px(x - 38, y - 38, 76, 30, '#14182e');
    px(x - 36, y - 36, 72, 27, isNight ? '#d9c6a3' : '#fbf0d9');
    const beamCol = '#6e4324';
    px(x - 36, y - 36, 4, 27, beamCol);
    px(x + 32, y - 36, 4, 27, beamCol);
    px(x - 14, y - 36, 3, 27, beamCol);
    px(x + 11, y - 36, 3, 27, beamCol);
    px(x - 36, y - 23, 72, 3, beamCol);

    px(x + 22, y - 64, 10, 18, '#14182e');
    px(x + 23, y - 63, 8, 16, '#9e3528');
    px(x + 21, y - 66, 12, 3, '#5c1f18');
    if (Math.floor(tick) % 30 === 0 && particles.filter((p) => p.kind === 'smoke').length < 4) {
      particles.push({
        x: x + 27,
        y: y - 68,
        vx: 0.18,
        vy: -0.28,
        size: 4,
        color: isNight ? 'rgba(200, 210, 240, 0.45)' : 'rgba(255, 255, 255, 0.7)',
        life: 0,
        maxLife: 70,
        kind: 'smoke',
      });
    }

    const roofTiers = [
      { dy: -42, w: 86, h: 6, col: '#9e2b20' },
      { dy: -48, w: 78, h: 6, col: '#c73b2c' },
      { dy: -54, w: 68, h: 6, col: '#e85d4a' },
      { dy: -59, w: 54, h: 5, col: '#ff7b69' },
    ];
    roofTiers.forEach((t) => {
      px(x - t.w / 2 - 1, y + t.dy - 1, t.w + 2, t.h + 2, '#14182e');
      px(x - t.w / 2, y + t.dy, t.w, t.h, t.col);
      for (let rx = x - t.w / 2 + 4; rx < x + t.w / 2 - 4; rx += 8) {
        px(rx, y + t.dy + 2, 4, 2, '#822017');
      }
    });
    px(x - 26, y - 61, 52, 2, '#ffd447');

    px(x - 9, y - 22, 18, 20, '#14182e');
    px(x - 7, y - 20, 14, 18, '#59341a');
    px(x - 6, y - 19, 6, 16, '#7d4b28');
    px(x + 1, y - 19, 5, 16, '#7d4b28');
    px(x - 2, y - 11, 2, 2, '#ffd447');
    px(x + 1, y - 11, 2, 2, '#ffd447');
    px(x - 11, y - 2, 22, 3, '#c4b69b');

    const winBg = isNight ? '#ffd447' : '#70c4ff';
    const winHi = isNight ? '#fffdf0' : '#d4f1ff';
    [-29, 17].forEach((wx) => {
      px(x + wx, y - 33, 12, 10, '#14182e');
      px(x + wx + 1, y - 32, 10, 8, winBg);
      px(x + wx + 2, y - 31, 3, 3, winHi);
      px(x + wx + 5, y - 32, 2, 8, '#14182e');
      px(x + wx + 1, y - 29, 10, 2, '#14182e');
      px(x + wx - 1, y - 23, 14, 4, '#59341a');
      px(x + wx + 1, y - 24, 10, 2, '#46a85e');
      px(x + wx + 2, y - 25, 2, 2, '#ff6b57');
      px(x + wx + 7, y - 25, 2, 2, '#ffd447');
    });

    // Crisp Signboard
    px(x - 20, y - 45, 40, 9, '#14182e');
    px(x - 19, y - 44, 38, 7, '#ffd447');
    px(x - 18, y - 43, 36, 5, '#232b52');
    ctx!.fillStyle = '#ffd447';
    ctx!.font = `bold ${5 * S}px "PressStart", "Zpix", monospace`;
    ctx!.textAlign = 'center';
    ctx!.fillText('REPOS', x * S, (y - 39) * S);
  }

  function drawAuthorTower(x: number, y: number, isNight: boolean) {
    px(x - 34, y - 4, 68, 8, 'rgba(10, 14, 28, 0.42)');

    const runeAlpha = 0.25 + Math.sin(tick * 0.08) * 0.12;
    px(x - 14, y + 1, 28, 6, `rgba(143, 217, 255, ${runeAlpha})`);

    px(x - 28, y - 46, 56, 46, '#14182e');
    px(x - 26, y - 44, 52, 42, '#2d3766');
    px(x - 20, y - 44, 40, 42, '#3d4b87');
    px(x - 12, y - 44, 24, 42, '#4d5ea3');

    for (let by = y - 40; by < y - 6; by += 8) {
      px(x - 24, by, 8, 4, '#232b52');
      px(x + 16, by + 3, 8, 4, '#232b52');
    }
    px(x - 25, y - 24, 6, 16, '#358f52');
    px(x - 23, y - 28, 4, 8, '#5ec476');

    const domeTiers = [
      { dy: -52, w: 62, h: 6, col: '#5647ab' },
      { dy: -58, w: 52, h: 6, col: '#6c5ce7' },
      { dy: -64, w: 40, h: 6, col: '#8778f5' },
      { dy: -69, w: 26, h: 5, col: '#a496ff' },
      { dy: -73, w: 12, h: 4, col: '#c6bdff' },
    ];
    domeTiers.forEach((t) => {
      px(x - t.w / 2 - 1, y + t.dy - 1, t.w + 2, t.h + 2, '#14182e');
      px(x - t.w / 2, y + t.dy, t.w, t.h, t.col);
      px(x - 1, y + t.dy, 2, t.h, '#ffd447');
    });

    const bob = Math.sin(tick * 0.08) * 2.5;
    px(x - 1, y - 80, 2, 7, '#ffd447');
    px(x - 5, y - 87 + bob, 10, 10, '#14182e');
    px(x - 4, y - 86 + bob, 8, 8, '#ffd447');
    px(x - 2, y - 84 + bob, 4, 4, '#ffffff');
    const orbX = Math.cos(tick * 0.07) * 14;
    const orbY = Math.sin(tick * 0.07) * 4;
    px(x + orbX - 1, y - 82 + bob + orbY, 3, 3, '#8fd9ff');

    px(x - 9, y - 40, 18, 12, '#14182e');
    px(x - 7, y - 38, 14, 8, '#ffd447');
    px(x - 5, y - 37, 10, 6, '#b48eff');
    px(x - 2, y - 36, 4, 4, '#fffdf0');

    px(x - 9, y - 20, 18, 20, '#14182e');
    px(x - 7, y - 18, 14, 18, isNight ? '#b48eff' : '#70c4ff');
    px(x - 5, y - 16, 10, 16, isNight ? '#d5bfff' : '#bdf0ff');
  }

  function drawCampfireAndCauldron(x: number, y: number, isNight: boolean) {
    if (isNight) {
      ctx!.fillStyle = 'rgba(255, 175, 55, 0.16)';
      ctx!.beginPath();
      ctx!.arc(x * S, (y - 6) * S, (44 + Math.sin(tick * 0.14) * 3) * S, 0, Math.PI * 2);
      ctx!.fill();
    }

    px(x - 26, y - 14, 8, 18, '#14182e');
    px(x - 25, y - 13, 6, 16, '#8a5632');
    px(x - 24, y - 12, 3, 14, '#ab7046');

    const cx = x + 18;
    const cy = y - 2;
    px(cx - 8, cy - 1, 16, 3, 'rgba(0,0,0,0.35)');
    px(cx - 8, cy - 11, 16, 11, '#14182e');
    px(cx - 7, cy - 10, 14, 9, '#2d334d');
    px(cx - 5, cy - 9, 8, 7, '#485175');
    px(cx - 6, cy - 11, 12, 2, '#6fd37b');
    const bOffset = Math.floor(tick / 10) % 4;
    px(cx - 2 + (bOffset % 3), cy - 13 - bOffset, 2, 2, '#9be7c4');

    px(x - 11, y - 3, 22, 6, '#363b52');
    px(x - 9, y - 4, 18, 5, '#6e4324');
    px(x - 7, y - 5, 14, 4, '#945d36');

    const f = Math.floor(tick / 5) % 3;
    px(x - 7, y - 12, 14, 8, '#14182e');
    px(x - 6, y - 11, 12, 7, '#e85d4a');
    px(x - 4 + (f - 1), y - 15, 8, 8, '#ff9638');
    px(x - 3, y - 13, 6, 6, '#ffd447');
    px(x - 1, y - 10, 3, 4, '#fffdf4');
  }

  const CAT_PALETTE: Record<string, string> = {
    K: '#0d1021',
    B: '#1c2342',
    P: '#ff8f80',
    Y: '#ffd447',
    R: '#e85d4a',
    W: '#ffffff',
  };
  const CAT_SPRITE = [
    '.KK......KK...',
    '.KPK....KPK...',
    '.KKKKKKKKKK...',
    'KKBBBBBBBBKK..',
    'KBYWKBBKBYWK.K',
    'KBBBBBBBBBBK.K',
    '.KBBBPPBBBK.KK',
    '.KKRRRRRRKK.K.',
    '..KBBYYBBKKK..',
    '.KKBBBBBBBBK..',
    '.KBBBBBBBBBK..',
    '..KKK..KKK....',
  ];

  const LIA_PALETTE: Record<string, string> = {
    K: '#14182e',
    Y: '#ffd447',
    C: '#8fd9ff',
    B: '#4da6eb',
    S: '#ffe3c4',
    P: '#ff9eb5',
    V: '#7a6cf0',
    W: '#fffaf0',
  };
  const LIA_SPRITE = [
    '....KKKKKK....',
    '...KYYYYYYK...',
    '..KCCCCCCCCK..',
    '.KCCCCCCCCCCK.',
    '.KCCSSSSSSCCK.',
    'WKCSKSSSSKSCKW',
    'WKCSSSPPSSSCKW',
    '.KBBSSSSSSBBK.',
    '..KKVVVVVVKK..',
    '.KVVWWWWWWVVK.',
    '.KVVWWWWWWVVK.',
    '..KVVWWWWVVK..',
    '...KKK..KKK...',
  ];

  const SMITH_PALETTE: Record<string, string> = {
    K: '#14182e',
    H: '#6e4324',
    S: '#f5c396',
    G: '#d0d6eb',
    R: '#b83728',
    A: '#454c66',
    Y: '#ffd447',
  };
  const SMITH_SPRITE = [
    '...KKKKKKKK...',
    '..KHHHHHHHHK..',
    '..KSSSSSSSSK..',
    '..KSKSSSSKSK..',
    '..KGGGGGGGGK..',
    '.KKGGGGGGGGKK.',
    'KRRAAAAAAAARRK',
    'KRRAAAAAAAARRK',
    '.KKAAAAAAAAKK.',
    '..KKKKKKKKKK..',
    '...KKK..KKK...',
  ];

  const SLIME_PALETTE: Record<string, string> = {
    K: '#14182e',
    Y: '#ffd447',
    G: '#6fd37b',
    R: '#e85d4a',
    L: '#ff8a7a',
    W: '#ffffff',
  };
  const SLIME_SPRITE = [
    '....K..K..K...',
    '...KYYYYYYYK..',
    '...KKKKKKKKK..',
    '..KKKKKKKKKK..',
    '.KKLLLLLLLLKK.',
    'KKLLWWLLLLLLKK',
    'KRRRRRRRRRRRRK',
    'KRRKWWRKKWWRRK',
    'KRRKKRRKKRRKRK',
    'KRRRRRRRRRRRRK',
    'KKRRRRRRRRRRKK',
    '.KKKKKKKKKKKK.',
  ];

  function drawCatEntity(x: number, y: number) {
    const bob = Math.floor(tick / 20) % 2;
    px(x - 7, y - 2, 14, 3, 'rgba(0,0,0,0.34)');
    drawSpriteMatrix(x, y + bob, CAT_SPRITE, CAT_PALETTE, 1, false);
  }

  function drawLiaEntity(x: number, y: number) {
    const floatY = Math.round(Math.sin(tick * 0.08) * 2);
    px(x - 7, y - 2, 14, 3, 'rgba(0,0,0,0.32)');
    drawSpriteMatrix(x, y - 2 + floatY, LIA_SPRITE, LIA_PALETTE, 1, false);
  }

  function drawSmithEntity(x: number, y: number) {
    const strike = Math.floor(tick / 16) % 2;
    px(x - 8, y - 2, 16, 3, 'rgba(0,0,0,0.35)');
    drawSpriteMatrix(x - 4, y, SMITH_SPRITE, SMITH_PALETTE, 1, false);
    px(x + 7, y - 9, 13, 9, '#14182e');
    px(x + 8, y - 8, 11, 4, '#959eb8');
    px(x + 9, y - 4, 9, 4, '#525a75');
    px(x + 4, y - 15 + strike * 5, 6, 4, '#ffd447');
  }

  // Larger, ultra-clear 18x14 Pixel Treasure Chest
  function drawChestEntity(ent: MapEntity) {
    const opened = rpg.state.openedChests.includes(ent.id);
    const isSecret = ent.id === 'chest-3';
    const x = ent.x;
    const y = ent.y;

    // Shadow
    px(x - 11, y - 2, 22, 4, 'rgba(0,0,0,0.42)');
    // Outer dark pixel outline
    px(x - 10, y - 15, 20, 15, '#14182e');
    // Chest body
    px(x - 9, y - 14, 18, 13, isSecret ? '#5e4dcf' : '#9e4f1e');
    // Top domed lid highlight
    px(x - 9, y - 14, 18, 5, isSecret ? '#8c7cf7' : '#d6783a');
    px(x - 8, y - 13, 16, 2, isSecret ? '#b4a8ff' : '#f09c5e');
    // Golden vertical straps & horizontal rim
    px(x - 9, y - 9, 18, 2, '#14182e');
    px(x - 9, y - 8, 18, 2, '#ffd447');
    px(x - 6, y - 14, 2, 13, '#ffd447');
    px(x + 4, y - 14, 2, 13, '#ffd447');

    if (opened) {
      px(x - 9, y - 16, 18, 3, '#14182e');
      px(x - 7, y - 11, 14, 3, '#8fd9ff');
    } else {
      // Bright Golden Lock Clasp
      px(x - 2, y - 10, 4, 5, '#14182e');
      px(x - 1, y - 9, 2, 3, '#fffdf0');
      // 4-point pixel star sparkle above chest
      if ((Math.floor(tick) + x) % 40 < 22) {
        px(x - 1, y - 20, 2, 4, '#ffd447');
        px(x - 2, y - 19, 4, 2, '#ffffff');
      }
    }
  }

  function drawSlimeEntity(ent: MapEntity) {
    const signed = rpg.hasCheckedInToday();
    const bounce = Math.round(Math.abs(Math.sin(tick * 0.08)) * 4);
    const sx = Math.round(ent.x + Math.sin(tick * 0.025) * 6);
    const sy = ent.y;
    px(sx - 9, sy - 2, 18, 4, 'rgba(0,0,0,0.34)');
    const pal = signed
      ? { ...SLIME_PALETTE, R: '#3ca858', L: '#7ae892' }
      : SLIME_PALETTE;
    drawSpriteMatrix(sx, sy - bounce, SLIME_SPRITE, pal, 1, false);
  }

  function drawPlayerEntity() {
    for (let i = player.trail.length - 1; i >= 0; i -= 1) {
      const t = player.trail[i]!;
      px(t.x - 5, t.y - 14, 10, 13, `rgba(143, 217, 255, ${t.alpha})`);
      t.alpha -= 0.05;
      if (t.alpha <= 0) player.trail.splice(i, 1);
    }

    const x = Math.round(player.x);
    const y = Math.round(player.y);
    const walkCycle = player.moving ? Math.floor(tick / 5) % 4 : 0;
    const bob = player.moving && (walkCycle === 1 || walkCycle === 3) ? -1 : 0;
    const isBlink = (Math.floor(tick) % 150) > 144;

    if (player.targetX !== null && player.targetY !== null) {
      const tx = player.targetX;
      const ty = player.targetY;
      const pulse = Math.floor(tick / 10) % 2;
      px(tx - 6 - pulse, ty - 1, 12 + pulse * 2, 2, '#ffd447');
      px(tx - 1, ty - 6 - pulse, 2, 12 + pulse * 2, '#ffd447');
    }

    px(x - 7, y - 2, 14, 4, 'rgba(10, 14, 28, 0.45)');

    const footL = walkCycle === 1 ? -2 : walkCycle === 3 ? 1 : 0;
    const footR = walkCycle === 3 ? -2 : walkCycle === 1 ? 1 : 0;
    px(x - 5, y - 3 + footL, 4, 3, '#14182e');
    px(x + 1, y - 3 + footR, 4, 3, '#14182e');

    px(x - 6, y - 11 + bob, 12, 9, '#14182e');
    px(x - 5, y - 10 + bob, 10, 7, '#359653');
    px(x - 4, y - 10 + bob, 8, 6, '#52c46e');
    px(x - 2, y - 10 + bob, 4, 6, '#1c2342');
    px(x - 1, y - 7 + bob, 2, 2, '#ffd447');

    const waveOffset = player.waveTimer > 0 ? -4 : 0;
    px(x - 7, y - 9 + bob, 2, 5, '#27733e');
    px(x - 7, y - 5 + bob, 2, 2, '#ffe0b8');
    px(x + 5, y - 9 + bob + waveOffset, 2, 5, '#27733e');
    px(x + 5, y - 5 + bob + waveOffset, 2, 2, '#ffe0b8');

    px(x - 6, y - 12 + bob, 12, 3, '#14182e');
    px(x - 5, y - 11 + bob, 10, 2, '#e85d4a');
    const scarfFlutter = player.moving ? (walkCycle % 2 === 0 ? 1 : -1) : 0;
    px(x + 4, y - 11 + bob + scarfFlutter, 4, 3, '#ff7866');

    px(x - 6, y - 19 + bob, 12, 8, '#14182e');
    px(x - 5, y - 18 + bob, 10, 7, '#ffe0b8');
    px(x - 5, y - 13 + bob, 10, 2, '#f2c28d');

    if (player.dir !== 'up') {
      const eyeShift = player.dir === 'left' ? -1 : player.dir === 'right' ? 1 : 0;
      const eyeH = isBlink ? 1 : 3;
      px(x - 4 + eyeShift, y - 16 + bob, 2, eyeH, '#14182e');
      px(x + 2 + eyeShift, y - 16 + bob, 2, eyeH, '#14182e');
      if (!isBlink) {
        px(x - 4 + eyeShift, y - 16 + bob, 1, 1, '#ffffff');
        px(x + 2 + eyeShift, y - 16 + bob, 1, 1, '#ffffff');
      }
    } else {
      px(x - 5, y - 18 + bob, 10, 6, '#3d2718');
    }

    px(x - 8, y - 20 + bob, 16, 3, '#14182e');
    px(x - 7, y - 20 + bob, 14, 2, '#2d3766');
    px(x - 6, y - 24 + bob, 12, 4, '#14182e');
    px(x - 5, y - 23 + bob, 10, 3, '#41508f');
    px(x - 5, y - 21 + bob, 4, 2, '#ffd447');
    px(x + 1, y - 21 + bob, 4, 2, '#ffd447');
    px(x - 4, y - 21 + bob, 2, 1, '#8fd9ff');
    px(x + 2, y - 21 + bob, 2, 1, '#8fd9ff');

    if (player.waveTimer > 0) {
      player.waveTimer -= 1;
    }
  }

  // ============================================================================
  // RAZOR-SHARP NATIVE 3X TEXT PLAQUES & PIXEL ICONS (ZERO EMOJI BLUR!)
  // ============================================================================
  function drawEntityPlaque(ent: MapEntity, isNearest: boolean) {
    const offsetH =
      ent.id === 'tower' ? 92 : ent.id === 'guild' ? 68 : ent.type === 'monster' ? 24 : 26;
    const bxScreen = Math.round(ent.x * S);
    const byScreen = Math.round((ent.y - offsetH) * S);
    const bounce = (Math.floor(tick / 14) % 2) * S;

    const labelText = isNearest ? `[E] ${ent.badge}` : ent.badge;
    const fontSize = isNearest ? 24 : 21; // Crisp 24px / 21px Zpix font on 1440x810 buffer!
    ctx!.font = `bold ${fontSize}px "Zpix", "Microsoft YaHei", monospace`;
    const textW = Math.ceil(ctx!.measureText(labelText).width);
    const iconSpace = 24; // 8x8 icon * 2px + gap
    const padX = 16;
    const boxW = textW + iconSpace + padX * 2;
    const boxH = isNearest ? 38 : 32;
    const boxX = Math.round(bxScreen - boxW / 2);
    const boxY = Math.round(byScreen - boxH + (isNearest ? bounce : 0));

    if (isNearest) {
      // High-contrast Golden Active Plaque
      ctx!.fillStyle = '#14182e';
      ctx!.fillRect(boxX - 3, boxY - 3, boxW + 6, boxH + 6);
      ctx!.fillStyle = '#ffd447';
      ctx!.fillRect(boxX, boxY, boxW, boxH);
      // Bouncing pointer arrow below plaque
      ctx!.fillStyle = '#14182e';
      ctx!.fillRect(bxScreen - 6, boxY + boxH + 3, 12, 6);
      ctx!.fillStyle = '#ffd447';
      ctx!.fillRect(bxScreen - 3, boxY + boxH, 6, 6);

      // Crisp pixel icon
      drawMiniIconInScreenSpace(boxX + padX, boxY + Math.round((boxH - 14) / 2), ent.iconKey, 2);

      // Razor-sharp dark ink text
      ctx!.fillStyle = '#14182e';
      ctx!.textAlign = 'left';
      ctx!.textBaseline = 'middle';
      ctx!.fillText(labelText, boxX + padX + iconSpace, boxY + boxH / 2 + 1);
    } else if (ent.type === 'building' || ent.type === 'monster' || ent.type === 'chest') {
      // Dark Slate Landmark Plaque with Gold Top Rim
      ctx!.fillStyle = '#0d1021';
      ctx!.fillRect(boxX - 2, boxY - 2, boxW + 4, boxH + 4);
      ctx!.fillStyle = '#1a2244';
      ctx!.fillRect(boxX, boxY, boxW, boxH);
      ctx!.fillStyle = ent.type === 'monster' ? '#ff6b57' : '#ffd447';
      ctx!.fillRect(boxX, boxY, boxW, 3);

      // Crisp pixel icon
      drawMiniIconInScreenSpace(boxX + padX, boxY + Math.round((boxH - 14) / 2) + 1, ent.iconKey, 2);

      // Razor-sharp cream/gold text
      ctx!.fillStyle = ent.type === 'monster' ? '#ffb5ab' : '#fff8e6';
      ctx!.textAlign = 'left';
      ctx!.textBaseline = 'middle';
      ctx!.fillText(labelText, boxX + padX + iconSpace, boxY + boxH / 2 + 2);
    }
  }

  // ============================================================================
  // MAIN DELTA-TIME NORMALIZED GAME LOOP
  // ============================================================================
  function updateAndRender(now = performance.now()) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;

    // Advance virtual 60Hz tick strictly proportional to elapsed real seconds
    const frames60 = dt * 60;
    tick += frames60;
    tickAccumulator += frames60;

    // 1. Movement & Pathfinding Logic (frame-rate independent!)
    let dx = 0;
    let dy = 0;
    if (keys['w'] || keys['arrowup']) dy -= 1;
    if (keys['s'] || keys['arrowdown']) dy += 1;
    if (keys['a'] || keys['arrowleft']) dx -= 1;
    if (keys['d'] || keys['arrowright']) dx += 1;

    const stepDist = player.walkSpeedPerSec * (player.dashing ? 1.55 : 1) * dt;

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      player.x += (dx / len) * stepDist;
      player.y += (dy / len) * stepDist;
      player.moving = true;
      if (Math.abs(dx) > Math.abs(dy)) {
        player.dir = dx < 0 ? 'left' : 'right';
      } else {
        player.dir = dy < 0 ? 'up' : 'down';
      }
    } else if (player.targetX !== null && player.targetY !== null) {
      const tdx = player.targetX - player.x;
      const tdy = player.targetY - player.y;
      const dist = Math.hypot(tdx, tdy);
      if (dist > 2.2) {
        const move = Math.min(dist, stepDist);
        player.x += (tdx / dist) * move;
        player.y += (tdy / dist) * move;
        player.moving = true;
        if (Math.abs(tdx) > Math.abs(tdy)) {
          player.dir = tdx < 0 ? 'left' : 'right';
        } else {
          player.dir = tdy < 0 ? 'up' : 'down';
        }
      } else {
        player.moving = false;
        player.targetX = null;
        player.targetY = null;
        if (player.targetEntity) {
          const ent = player.targetEntity;
          player.targetEntity = null;
          interactWith(ent);
        }
      }
    } else {
      player.moving = false;
    }

    player.x = Math.max(18, Math.min(W - 18, player.x));
    player.y = Math.max(82, Math.min(H - 10, player.y));

    if (player.moving) {
      stepSoundCooldown -= frames60;
      if (stepSoundCooldown <= 0) {
        stepSoundCooldown = player.dashing ? 14 : 22;
        sfx.step();
        if (player.dashing) {
          player.trail.push({ x: player.x, y: player.y, alpha: 0.32 });
        }
      }
    }

    // 2. Find nearest interactive entity
    let best: MapEntity | null = null;
    let bestDist = 999;
    entities.forEach((ent) => {
      const d = Math.hypot(ent.x - player.x, ent.y - player.y);
      if (d <= ent.radius + 18 && d < bestDist) {
        best = ent;
        bestDist = d;
      }
    });
    nearestEntity = best;

    const slimeEnt = entities.find((e) => e.id === 'wild-slime');
    if (slimeEnt) {
      const signed = rpg.hasCheckedInToday();
      slimeEnt.badge = signed ? '今日已签' : '每日签到';
      slimeEnt.iconKey = signed ? 'check' : 'calendar';
    }

    if (locationHintEl) {
      if (nearestEntity) {
        locationHintEl.innerHTML = `📍 靠近：<b>${(nearestEntity as MapEntity).name}</b> · 按 <kbd>E</kbd> / <kbd>SPACE</kbd> 或直接点击互动`;
      } else {
        locationHintEl.innerHTML = `🧭 UTMOTC 开源谷 · 点击地图建筑、人物或地面自动寻路（支持 <kbd>WASD</kbd> 移动 · <kbd>Shift</kbd> 冲刺 · <kbd>E</kbd> 互动）`;
      }
    }

    // 3. Render Base Terrain & Backdrop
    const isNight = rpg.state.theme === 'dark';
    drawBackdropAndTerrain(isNight);

    // 4. Build Y-Sorted Scenery & Entities List
    const drawList: SceneryProp[] = [];

    treeCoords.forEach((t) => {
      drawList.push({
        y: t.y,
        draw: () => drawDetailedTree(t.x, t.y, t.variant, isNight),
      });
    });

    lampCoords.forEach((l) => {
      drawList.push({
        y: l.y,
        draw: () => drawStreetlamp(l.x, l.y, isNight),
      });
    });

    entities.forEach((ent) => {
      drawList.push({
        y: ent.y,
        draw: () => {
          if (ent.id === 'guild') drawGuildHall(ent.x, ent.y, isNight);
          else if (ent.id === 'tower') drawAuthorTower(ent.x, ent.y, isNight);
          else if (ent.id === 'campfire') drawCampfireAndCauldron(ent.x, ent.y, isNight);
          else if (ent.id === 'cat-bit') drawCatEntity(ent.x, ent.y);
          else if (ent.id === 'npc-lia') drawLiaEntity(ent.x, ent.y);
          else if (ent.id === 'npc-smith') drawSmithEntity(ent.x, ent.y);
          else if (ent.type === 'chest') drawChestEntity(ent);
          else if (ent.type === 'monster') drawSlimeEntity(ent);
        },
      });
    });

    drawList.push({
      y: player.y,
      draw: () => drawPlayerEntity(),
    });

    drawList.sort((a, b) => a.y - b.y);
    drawList.forEach((item) => item.draw());

    // 5. Render Razor-Sharp Entity Plaques & Custom Pixel Icons
    entities.forEach((ent) => {
      drawEntityPlaque(ent, nearestEntity?.id === ent.id);
    });

    // 6. Update & Render Particles
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i]!;
      p.life += frames60;

      if (p.kind === 'ambient') {
        p.x += (p.vx + Math.sin((tick + i * 20) * 0.04) * 0.2) * frames60;
        p.y += (p.vy + Math.cos((tick + i * 15) * 0.05) * 0.16) * frames60;
        if (p.x < 12) p.x = W - 14;
        if (p.x > W - 12) p.x = 14;
        if (p.y < 72) p.y = H - 14;
        if (p.y > H - 12) p.y = 74;

        if (isNight) {
          const alpha = 0.35 + Math.sin((tick + i * 19) * 0.1) * 0.35;
          px(p.x - 1, p.y - 1, 4, 4, `rgba(255, 212, 71, ${alpha * 0.4})`);
          px(p.x, p.y, 2, 2, '#ffd447');
        } else {
          const flap = Math.floor((tick + i * 7) / 6) % 2;
          px(p.x, p.y, 2, 2, p.color);
          px(p.x - 1, p.y - flap, 1, 2, '#ffffff');
          px(p.x + 2, p.y - flap, 1, 2, '#ffffff');
        }
        continue;
      }

      p.x += p.vx * frames60;
      p.y += p.vy * frames60;

      if (p.kind === 'text' && p.text) {
        ctx!.font = 'bold 26px "Zpix", "Microsoft YaHei", monospace';
        ctx!.textAlign = 'center';
        ctx!.textBaseline = 'middle';
        ctx!.fillStyle = '#14182e';
        ctx!.fillText(p.text, Math.round(p.x * S) + 3, Math.round(p.y * S) + 3);
        ctx!.fillStyle = p.color;
        ctx!.fillText(p.text, Math.round(p.x * S), Math.round(p.y * S));
      } else if (p.kind === 'smoke') {
        const s = p.size + Math.floor(p.life / 18);
        px(p.x - s / 2, p.y - s / 2, s, s, p.color);
      } else {
        px(p.x, p.y, p.size, p.size, p.color);
      }

      if (p.life >= p.maxLife) {
        particles.splice(i, 1);
      }
    }

    requestAnimationFrame(updateAndRender);
  }

  requestAnimationFrame(updateAndRender);
}
