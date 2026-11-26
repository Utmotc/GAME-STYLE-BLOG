import { site } from '../data/site';
import { itemTypeLabel, rarityLabel } from '../lib/labels';
import {
  rpg,
  sfx,
  battle,
  formatLocalYMD,
  SITE_FEATURES,
  AVAILABLE_TITLES,
  UI_THEME_PROPS,
  type ProjectMeta,
  type SiteFeatureDef,
} from './rpg-engine';
import { initOverworld } from './overworld';

(() => {
  const $ = <T extends HTMLElement = HTMLElement>(selector: string, root: Document | HTMLElement = document) =>
    root.querySelector<T>(selector);
  const $$ = <T extends HTMLElement = HTMLElement>(selector: string, root: Document | HTMLElement = document) =>
    Array.from(root.querySelectorAll<T>(selector));
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(pointer: fine)').matches;

  // 1. Inject pixel icon sprite
  const sprite = $('#icon-sprite');
  if (sprite) {
    fetch('/assets/icons.svg')
      .then((res) => res.text())
      .then((svg) => {
        sprite.innerHTML = svg;
      })
      .catch(() => {});
  }

  // 2. Sync RPG State to DOM & initialize Battle System + Overworld
  rpg.syncDOM();
  battle.init();
  initOverworld();

  // 3. Boot screen
  const boot = $('#boot');
  const hideBoot = () => {
    if (!boot) return;
    boot.style.transition = 'opacity .22s steps(3)';
    boot.style.opacity = '0';
    setTimeout(() => boot.remove(), 250);
    document.body.classList.add('is-ready');
  };
  window.addEventListener('load', () => setTimeout(hideBoot, reduced ? 40 : 320), { once: true });
  setTimeout(hideBoot, 1200);

  // 4. Global HUD & Pause controls
  $$('[data-rpg-time-btn]').forEach((btn) =>
    btn.addEventListener('click', () => rpg.toggleTheme())
  );
  $$('[data-rpg-sfx-btn]').forEach((btn) =>
    btn.addEventListener('click', () => rpg.toggleSound())
  );
  $$('[data-rpg-bgm-btn]').forEach((btn) =>
    btn.addEventListener('click', () => rpg.toggleBGM())
  );
  $$('[data-rpg-crt-btn]').forEach((btn) =>
    btn.addEventListener('click', () => rpg.toggleCRT())
  );
  $$('[data-rpg-heal-btn]').forEach((btn) =>
    btn.addEventListener('click', () => rpg.healFull('快捷补给'))
  );
  $$('[data-rpg-reset-btn]').forEach((btn) =>
    btn.addEventListener('click', () => {
      if (window.confirm('确定要重置当前账号的签到日历、项目打卡、等级与金币数据吗？')) {
        rpg.resetSave();
        window.location.reload();
      }
    })
  );

  // 5. Check-in Calendar & Project Check-in Panel Modal (#checkin-modal)
  const checkinModal = $('#checkin-modal');
  const renderCheckInModal = () => {
    if (!checkinModal) return;
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const todayStr = rpg.getTodayStr();
    const checkedToday = rpg.hasCheckedInToday();

    const monthTitleEl = $('#ci-month-title');
    if (monthTitleEl) {
      monthTitleEl.textContent = `📅 ${year} 年 ${month + 1} 月 · 每日签到日历`;
    }

    const todayBadgeEl = $('#ci-today-badge');
    if (todayBadgeEl) {
      todayBadgeEl.textContent = checkedToday ? '✓ 今日已签到' : '⚡ 今日待签到';
      todayBadgeEl.className = checkedToday ? 'is-done-text' : 'is-pending-text';
    }

    const directBtn = $('#btn-direct-daily-checkin') as HTMLButtonElement | null;
    const interactiveBtn = $('#btn-interactive-daily-checkin') as HTMLButtonElement | null;
    if (directBtn) {
      directBtn.textContent = checkedToday ? '✓ 今日已完成签到' : '📅 立即签到打卡';
      directBtn.disabled = checkedToday;
    }
    if (interactiveBtn) {
      interactiveBtn.textContent = checkedToday ? '✓ 明天再来挑战' : '👾 史莱姆互动签到';
      interactiveBtn.disabled = checkedToday;
    }

    // Render calendar days grid (with Makeup Check-in support for past missed days!)
    const makeupUnlocked = rpg.hasFeature('makeup-checkin');
    const gridEl = $('#ci-calendar-grid');
    if (gridEl) {
      const firstDayWeek = new Date(year, month, 1).getDay();
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      const checkedSet = new Set(rpg.state.checkinDates);

      let cells = '';
      for (let e = 0; e < firstDayWeek; e += 1) {
        cells += `<div class="ci-day is-empty"></div>`;
      }
      for (let d = 1; d <= daysInMonth; d += 1) {
        const ymd = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const isDone = checkedSet.has(ymd);
        const isToday = ymd === todayStr;
        const isPastMissed = !isDone && ymd < todayStr;
        cells += `
          <div
            class="ci-day ${isDone ? 'is-checked' : ''} ${isToday ? 'is-today' : ''} ${
          isPastMissed ? 'is-missed' : ''
        }"
            ${isPastMissed ? `data-makeup-date="${ymd}"` : ''}
            title="${ymd} ${
          isDone
            ? '已签到'
            : isToday
            ? '点击上方按钮完成今日签到'
            : isPastMissed
            ? makeupUnlocked
              ? '点击花费 15 金币补签该日'
              : '解锁【漏签补签特权】后可补签该日'
            : '未来日期'
        }">
            <span class="ci-day-num">${d}</span>
            <span class="ci-day-mark">${
              isDone ? '✓ 已签' : isToday ? '今日' : isPastMissed ? (makeupUnlocked ? '可补签' : '漏签') : '·'
            }</span>
          </div>
        `;
      }
      gridEl.innerHTML = cells;

      gridEl.querySelectorAll<HTMLElement>('[data-makeup-date]').forEach((cell) => {
        cell.addEventListener('click', async () => {
          const ymd = cell.dataset.makeupDate!;
          if (!rpg.hasFeature('makeup-checkin')) {
            if (
              window.confirm(
                `🔒【📅 签到日历漏签补签特权】需消耗 40 金币永久解锁（当前持有 ${rpg.state.gold} 金币）。\n是否立即消耗 40 金币解锁补签特权并补签 ${ymd}？`
              )
            ) {
              if (await rpg.unlockFeature('makeup-checkin')) {
                await rpg.makeupCheckIn(ymd);
              }
            }
            renderCheckInModal();
            return;
          }
          await rpg.makeupCheckIn(ymd);
          renderCheckInModal();
        });
      });
    }

    // Render Repository Project & Blog Article Check-in List (permanent once per account)
    const projListEl = $('#ci-project-list');
    if (projListEl) {
      const allProjects = rpg.getAllProjects();
      projListEl.innerHTML = allProjects
        .map((p) => {
          const done = rpg.hasCheckedProject(p.slug);
          const isArticle = p.contentType === 'article';
          const href = p.isCustom ? `/posts/?custom=${encodeURIComponent(p.slug)}` : `/posts/${p.slug}/`;
          return `
            <div class="ci-proj-item ${done ? 'is-done' : ''}">
              <div class="ci-proj-info">
                <div class="ci-proj-top">
                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                    <span class="content-type-pill ${isArticle ? 'is-article' : 'is-project'}">
                      ${isArticle ? '📝 博客文章' : '📦 开源项目'}
                    </span>
                    <span class="ci-proj-id">${p.questId} · ${p.category}</span>
                  </div>
                  <span class="ci-proj-badge ${done ? 'is-done' : 'is-pending'}">
                    ${done ? '✓ 已永久打卡' : '⚡ 待打卡 (限1次)'}
                  </span>
                </div>
                <strong><a href="${href}">${p.title}</a></strong>
                <small>奖励：+${p.expReward} 经验 · +${p.goldReward} 金币 · 【${p.dropItemName}】</small>
              </div>
              <div class="ci-proj-actions">
                ${
                  done
                    ? `<a href="${href}" class="btn btn-small">📖 回顾${isArticle ? '文章' : '文档'}</a>`
                    : `<button type="button" class="btn btn-small btn--gold" data-quick-proj-checkin="${p.slug}">✅ 立即打卡</button>
                       <button type="button" class="btn btn-small btn--brick" data-battle-proj-checkin="${p.slug}">⚡ 互动打卡</button>`
                }
              </div>
            </div>
          `;
        })
        .join('');

      projListEl.querySelectorAll<HTMLElement>('[data-quick-proj-checkin]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const slug = btn.dataset.quickProjCheckin!;
          void rpg.completeProjectCheckIn(slug);
          renderCheckInModal();
          refreshProjectButtons();
        });
      });

      projListEl.querySelectorAll<HTMLElement>('[data-battle-proj-checkin]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const slug = btn.dataset.battleProjCheckin!;
          rpg.closeCheckInModal(false);
          battle.startBattle(slug, slug);
        });
      });
    }
  };

  // 5b. Slide-Down Shop Notice Board (#shop-modal)
  const shopModal = $('#shop-modal');
  const renderShopModal = () => {
    if (!shopModal) return;

    const featListEl = $('#shop-board-features');
    if (featListEl) {
      featListEl.innerHTML = SITE_FEATURES.map((f) => {
        const unlocked = rpg.hasFeature(f.id);
        return `
          <div class="ci-proj-item ${unlocked ? 'is-done' : ''}">
            <div class="ci-proj-info">
              <div class="ci-proj-top">
                <span class="ci-proj-id">网站特权 · 永久生效</span>
                ${
                  unlocked
                    ? `<span class="ci-proj-badge is-done">✓ 已永久解锁</span>`
                    : ''
                }
              </div>
              <strong>${f.name}</strong>
              <small>${f.shortDesc}</small>
            </div>
            <div class="ci-proj-actions">
              <button
                type="button"
                class="btn btn-small ${unlocked ? '' : 'btn--gold'}"
                data-unlock-feature="${f.id}"
                ${unlocked ? 'disabled' : ''}
              >
                ${unlocked ? '✓ 已激活' : `🔓 ${f.price} 金币解锁`}
              </button>
            </div>
          </div>
        `;
      }).join('');
    }

    const titleBoxEl = $('#shop-board-titles');
    if (titleBoxEl) {
      const titleUnlocked = rpg.hasFeature('title-badge');
      const currentTitle = rpg.state.customTitle || '';
      if (!titleUnlocked) {
        titleBoxEl.innerHTML = '';
      } else {
        titleBoxEl.innerHTML = `
          <div class="title-picker-inner" style="margin-top:10px;">
            <div class="tp-head">
              <strong>🎨 切换当前佩戴头衔</strong>
              <span>当前：<b class="user-title-pill is-unlocked">${currentTitle || '未佩戴'}</b></span>
            </div>
            <div class="tp-pills">
              ${AVAILABLE_TITLES.map(
                (t) => `
                  <button
                    type="button"
                    class="btn btn-small ${currentTitle === t.id ? 'btn--gold' : ''}"
                    data-shop-equip-title="${t.id}"
                  >
                    ${currentTitle === t.id ? '★ ' : ''}${t.label}
                  </button>
                `
              ).join('')}
            </div>
          </div>
        `;
        titleBoxEl.querySelectorAll<HTMLElement>('[data-shop-equip-title]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const tid = btn.dataset.shopEquipTitle || '';
            void rpg.selectTitle(tid);
            renderShopModal();
          });
        });
      }
    }

    const itemBoxEl = $('#shop-board-items');
    if (itemBoxEl) {
      itemBoxEl.innerHTML = UI_THEME_PROPS.map((prop) => {
        const unlocked = rpg.hasCosmetic(prop.id);
        const isActive = rpg.isCosmeticActive(prop.id);
        return `
          <div class="ci-proj-item ${isActive ? 'is-active-cosmetic' : unlocked ? 'is-done' : ''}">
            <div class="ci-proj-info">
              <div class="ci-proj-top">
                <span class="ci-proj-id">${prop.categoryLabel}</span>
                ${
                  isActive
                    ? `<span class="ci-proj-badge is-done">★ 使用中</span>`
                    : unlocked
                    ? `<span class="ci-proj-badge is-done">✓ 已解锁</span>`
                    : ''
                }
              </div>
              <strong>${prop.name}</strong>
              <small>${prop.shortDesc}</small>
            </div>
            <div class="ci-proj-actions">
              <button
                type="button"
                class="btn btn-small ${isActive ? 'btn--brick' : 'btn--gold'}"
                data-cosmetic-id="${prop.id}"
              >
                ${
                  !unlocked
                    ? `🔓 ${prop.price} 金币解锁`
                    : isActive
                    ? '✨ 使用中 (关闭)'
                    : '✅ 立即启用'
                }
              </button>
            </div>
          </div>
        `;
      }).join('');

      itemBoxEl.querySelectorAll<HTMLElement>('[data-cosmetic-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const propId = btn.dataset.cosmeticId!;
          void rpg.unlockOrToggleCosmetic(propId);
          renderShopModal();
        });
      });
    }
  };

  $('#hud-btn-gold-log')?.addEventListener('click', (e) => {
    e.stopPropagation();
    closeProfilePopover();
    rpg.toggleGoldLogPopover();
  });
  $('#btn-close-gold-log')?.addEventListener('click', (e) => {
    e.stopPropagation();
    rpg.closeGoldLogPopover();
  });

  // HUD 个人资料小面板：已登录时点击头像区域展开，未登录时正常跳转 /login/
  const profileLink = $('#hud-btn-profile');
  const profilePopover = $('#hud-profile-popover');
  const closeProfilePopover = () => {
    if (!profilePopover || profilePopover.hidden) return;
    profilePopover.hidden = true;
    profileLink?.setAttribute('aria-expanded', 'false');
  };
  profileLink?.addEventListener('click', (e) => {
    if (!rpg.isLoggedIn()) return; // 未登录：交给 <a href="/login/"> 原生跳转
    e.preventDefault();
    const willOpen = profilePopover?.hidden ?? false;
    if (profilePopover) profilePopover.hidden = !willOpen;
    profileLink.setAttribute('aria-expanded', String(willOpen));
    if (willOpen) {
      sfx.blip();
      rpg.closeGoldLogPopover(false);
    }
  });
  $('#hpp-logout')?.addEventListener('click', (e) => {
    e.stopPropagation();
    closeProfilePopover();
    rpg.logout();
  });

  document.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;

    if (profilePopover && !profilePopover.hidden && !target.closest('.hud-hero-wrap')) {
      closeProfilePopover();
    }

    const goldPop = $('#gold-log-popover');
    if (goldPop && !goldPop.hidden && !target.closest('.hud-coin-wrap')) {
      rpg.closeGoldLogPopover(false);
    }

    const openBtn = target.closest('[data-open-checkin]');
    if (openBtn) {
      e.preventDefault();
      closeProfilePopover();
      const isNavbarToggle = openBtn.id === 'hud-btn-checkin';
      rpg.openCheckInModal(isNavbarToggle);
      return;
    }

    const openShopBtn = target.closest('[data-open-shop]');
    if (openShopBtn) {
      e.preventDefault();
      closeProfilePopover();
      const isNavbarToggle = openShopBtn.id === 'hud-btn-shop';
      rpg.openShopModal(isNavbarToggle);
      return;
    }

    const unlockFeatBtn = target.closest<HTMLElement>('[data-unlock-feature]');
    if (unlockFeatBtn) {
      e.preventDefault();
      const featId = unlockFeatBtn.dataset.unlockFeature as SiteFeatureDef['id'];
      if (featId) {
        void rpg.unlockFeature(featId);
      }
      return;
    }

    const likeBtn = target.closest<HTMLElement>('[data-project-like-btn]');
    if (likeBtn) {
      e.preventDefault();
      const slug = likeBtn.dataset.projectLikeBtn || '';
      if (!slug) return;
      if (!rpg.requireAuth('为开源仓库项目点赞')) return;
      if (!rpg.hasFeature('like-feature')) {
        if (
          window.confirm(
            `🔒【👍 项目点赞与热度助威权限】需消耗 30 金币永久解锁（当前持有 ${rpg.state.gold} 金币）。\n是否立即消耗 30 金币永久解锁并为该项目点赞？`
          )
        ) {
          void (async () => {
            if (await rpg.unlockFeature('like-feature')) {
              await rpg.likeProject(slug);
            }
          })();
        }
        return;
      }
      void rpg.likeProject(slug);
    }
  });

  if (checkinModal) {
    $$('.js-checkin-close', checkinModal).forEach((btn) =>
      btn.addEventListener('click', () => {
        rpg.closeCheckInModal();
      })
    );
    checkinModal.addEventListener('click', (e) => {
      if (e.target === checkinModal) {
        rpg.closeCheckInModal();
      }
    });

    $('#btn-direct-daily-checkin')?.addEventListener('click', () => {
      void rpg.completeDailyCheckIn('签到面板打卡');
      renderCheckInModal();
    });

    $('#btn-interactive-daily-checkin')?.addEventListener('click', () => {
      rpg.closeCheckInModal(false);
      battle.startBattle('wild-slime');
    });
  }

  if (shopModal) {
    $$('.js-shop-close', shopModal).forEach((btn) =>
      btn.addEventListener('click', () => {
        rpg.closeShopModal();
      })
    );
    shopModal.addEventListener('click', (e) => {
      if (e.target === shopModal) {
        rpg.closeShopModal();
      }
    });
  }

  window.addEventListener('rpg:checkin-open', renderCheckInModal);
  window.addEventListener('rpg:shop-open', renderShopModal);
  window.addEventListener('rpg:checkin-updated', () => {
    renderCheckInModal();
    renderShopModal();
    refreshProjectButtons();
  });
  window.addEventListener('rpg:features-updated', () => {
    renderCheckInModal();
    renderShopModal();
    renderPlayerWorkshop();
  });
  window.addEventListener('rpg:update', () => {
    renderShopModal();
  });

  // 6. Sync all Project Check-in buttons & Custom Admin Projects across the site
  function injectCustomProjectsToDOM() {
    const customList = rpg.getCustomProjects();
    const allProjects = rpg.getAllProjects();
    const validSlugs = new Set(allProjects.map((p) => p.slug));
    const allCount = allProjects.length;
    $$('[data-total-repos-label]').forEach((el) => {
      el.textContent = `${allCount} 个仓库`;
    });

    // Remove or hide any built-in card deleted via Admin CMS
    $$<HTMLElement>('[data-project-card]').forEach((card) => {
      const slug = card.dataset.projectCard || '';
      if (slug && !validSlugs.has(slug)) {
        card.remove();
      }
    });
    $$<HTMLElement>('#quest-cards-list .quest-card').forEach((card) => {
      const slug = card.dataset.slug || '';
      if (slug && !validSlugs.has(slug)) {
        card.remove();
      }
    });

    if (!customList.length) return;

    // 1) Inject or update into Home page #home-quest-grid
    const homeGrid = $('#home-quest-grid');
    if (homeGrid) {
      customList.forEach((p) => {
        const existing = homeGrid.querySelector<HTMLElement>(`[data-project-card="${p.slug}"]`);
        if (existing) existing.remove();
        const isArticle = p.contentType === 'article';
        const card = document.createElement('article');
        card.className = 'home-quest-card';
        card.dataset.projectCard = p.slug;
        card.innerHTML = `
          <div class="hq-top">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <span class="content-type-pill ${isArticle ? 'is-article' : 'is-project'}">
                ${isArticle ? '📝 博客文章' : '📦 开源项目'}
              </span>
              <span class="hq-id">${p.questId} · ${p.category} <b style="color:var(--green)">[新发布]</b></span>
            </div>
            <span class="hq-rank rank-${(p.rank || 'A').toLowerCase()}">评级 ${p.rank || 'A'}</span>
          </div>
          <h3 class="hq-title">
            <a href="/posts/?custom=${encodeURIComponent(p.slug)}">${p.title}</a>
          </h3>
          <p class="hq-desc">${p.description}</p>
          <div class="hq-meta">
            <span>📍 ${p.areaCn || (isArticle ? '开源谷书斋' : '开源工坊')}</span>
            <span class="hq-reward">🎁 +${p.expReward} 经验 · ${p.dropItemName}</span>
          </div>
          <div class="hq-actions">
            <a class="btn btn-small btn--gold" href="/posts/?custom=${encodeURIComponent(p.slug)}">阅读章节</a>
            <button
              type="button"
              class="btn btn-small btn--brick"
              data-fight-boss="${p.bossId || 'feature-creep'}"
              data-project-slug="${p.slug}"
              data-project-checkin-btn="${p.slug}"
            >
              ✅ 项目打卡
            </button>
            <button
              type="button"
              class="btn btn-small btn--like"
              data-project-like-btn="${p.slug}"
            >
              👍 点赞
            </button>
          </div>
        `;
        homeGrid.appendChild(card);
      });
    }

    // 2) Inject or update into /posts/ #quest-cards-list
    const questList = $('#quest-cards-list');
    if (questList) {
      customList.forEach((p) => {
        const existing = questList.querySelector<HTMLElement>(`[data-slug="${p.slug}"]`);
        if (existing) existing.remove();
        const cType = p.contentType || 'project';
        const isArticle = cType === 'article';
        const div = document.createElement('div');
        div.className = 'quest-card';
        div.setAttribute('role', 'button');
        div.setAttribute('tabindex', '0');
        div.dataset.slug = p.slug;
        div.dataset.contentType = cType;
        div.dataset.questId = p.questId;
        div.dataset.questType = isArticle ? 'LORE QUEST' : 'CRAFT QUEST';
        div.dataset.rank = p.rank || 'A';
        div.dataset.title = p.title;
        div.dataset.desc = p.description;
        div.dataset.cat = `${p.category} · ${isArticle ? '博客文章' : '开源项目'}`;
        div.dataset.time = '5 分钟';
        div.dataset.level = '02';
        div.dataset.stars = '4';
        div.dataset.reward = `打卡奖励：经验 +${p.expReward} / 金币 +${p.goldReward} / 战利品: ${p.dropItemName}`;
        div.dataset.area = p.areaCn || (isArticle ? '开源谷书斋' : '开源工坊');
        div.dataset.bossId = p.bossId || 'feature-creep';
        div.dataset.npc = p.description;
        div.dataset.secret = String(Boolean(p.secret));
        div.dataset.custom = 'true';
        div.dataset.href = `/posts/?custom=${encodeURIComponent(p.slug)}`;
        div.innerHTML = `
          <div class="q-icon-col">
            <span class="q-icon">${isArticle ? '📝' : '📦'}</span>
            <span class="q-rank rank-${(p.rank || 'A').toLowerCase()}">${p.rank || 'A'}</span>
          </div>
          <div class="q-body">
            <div class="q-top-row">
              <div class="q-top-left">
                <span class="content-type-pill ${isArticle ? 'is-article' : 'is-project'}">
                  ${isArticle ? '📝 博客文章' : '📦 开源项目'}
                </span>
                <span class="q-no">${p.questId} · ${p.category} · ${p.areaCn || (isArticle ? '开源谷书斋' : '开源工坊')}</span>
              </div>
              <span class="q-status is-ready">${isArticle ? '新文章' : '新项目'}</span>
            </div>
            <strong class="q-title">${p.title}</strong>
            <p class="q-excerpt">${p.description}</p>
            <div class="q-meta">
              <span>⏱ 5 分钟</span>
              <span>🎁 +${p.expReward} 经验 · ${p.dropItemName}</span>
            </div>
          </div>
        `;
        questList.appendChild(div);
      });
    }
  }

  function refreshProjectButtons() {
    $$('[data-project-checkin-btn]').forEach((btn) => {
      const slug = btn.dataset.projectCheckinBtn || '';
      if (!slug) return;
      const done = rpg.hasCheckedProject(slug);
      btn.textContent = done ? '✓ 已完成打卡' : '✅ 项目打卡';
      btn.classList.toggle('is-claimed', done);
    });
  }

  injectCustomProjectsToDOM();
  refreshProjectButtons();

  // Pause modal
  const pause = $('#pause');
  const openPause = () => {
    if (!pause) return;
    sfx.confirm();
    rpg.syncDOM();
    pause.hidden = false;
    document.body.style.overflow = 'hidden';
  };
  const closePause = () => {
    if (!pause) return;
    sfx.cancel();
    pause.hidden = true;
    document.body.style.overflow = '';
  };
  $$('.js-pause').forEach((btn) => btn.addEventListener('click', openPause));
  $$('.js-resume').forEach((btn) => btn.addEventListener('click', closePause));

  // 暂停菜单里的退出入口随登录态显示
  const syncPauseAuth = () => {
    const logged = rpg.isLoggedIn();
    $$('.js-pause-logout').forEach((el) => {
      el.hidden = !logged;
    });
  };
  syncPauseAuth();
  window.addEventListener('rpg:update', syncPauseAuth);
  $$('.js-pause-logout').forEach((btn) =>
    btn.addEventListener('click', () => {
      rpg.logout();
      syncPauseAuth();
    })
  );

  // 世界页左侧账号按钮：登录后「登录 / 注册」切换为「退出登录」
  const syncWorldAuth = () => {
    const logged = rpg.isLoggedIn();
    $$('[data-world-login]').forEach((el) => {
      el.hidden = logged;
    });
    $$('[data-world-logout]').forEach((el) => {
      el.hidden = !logged;
    });
    $$('[data-footer-login]').forEach((el) => {
      el.hidden = logged;
    });
    $$('[data-footer-profile]').forEach((el) => {
      el.hidden = !logged;
    });
  };
  syncWorldAuth();
  window.addEventListener('rpg:update', syncWorldAuth);
  $$('[data-world-logout]').forEach((btn) =>
    btn.addEventListener('click', () => {
      rpg.logout();
      syncWorldAuth();
    })
  );
  if (pause) {
    pause.addEventListener('click', (e) => {
      if (e.target === pause) closePause();
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (pause && !pause.hidden) closePause();
      const bm = $('#battle-modal');
      if (bm && !bm.hidden) battle.close();
      if (checkinModal && !checkinModal.hidden) rpg.closeCheckInModal();
      if (shopModal && !shopModal.hidden) rpg.closeShopModal();
      closeProfilePopover();
    }
  });

  // 7. Typewriter effect for static [data-type] elements
  $$('[data-type]').forEach((el) => {
    const full = (el.textContent || '').trim();
    if (reduced || !full) return;
    el.textContent = '';
    let i = 0;
    const timer = setInterval(() => {
      el.textContent = full.slice(0, i + 1);
      i += 1;
      if (i >= full.length) clearInterval(timer);
    }, 20);
  });

  // 8. Quest Guild Board (/posts/) interactive controller
  const questCards = $$('.quest-card');
  if (questCards.length) {
    const fields = {
      id: $('#info-id'),
      rank: $('#info-rank'),
      title: $('#info-title'),
      desc: $('#info-desc'),
      cat: $('#info-cat'),
      time: $('#info-time'),
      level: $('#info-level'),
      stars: $('#info-stars'),
      reward: $('#info-reward'),
      area: $('#info-area'),
      npc: $('#info-npc'),
      bossName: $('#info-boss-name'),
      bossDesc: $('#info-boss-desc'),
      bossStatus: $('#info-boss-status'),
    };
    const startBtn = $('#info-start') as HTMLAnchorElement | null;
    const fightBtn = $('#info-fight-btn');
    const infoLikeBtn = $('#info-like-btn');

    const openCustomProjectReader = (proj: ProjectMeta) => {
      const modal = $('#custom-project-modal');
      if (!modal) return;
      const kicker = $('#cp-kicker');
      const title = $('#cp-title');
      const desc = $('#cp-desc');
      const body = $('#cp-body');
      const reward = $('#cp-reward');
      const checkinBtn = $('#cp-checkin-btn') as HTMLButtonElement | null;

      if (kicker) kicker.textContent = `${proj.questId} · ${proj.category}`;
      if (title) title.textContent = proj.title;
      if (desc) desc.textContent = proj.description;
      if (body) {
        body.innerHTML = (proj.body || proj.description)
          .split('\n\n')
          .map((p) => `<p>${p.replace(/\n/g, '<br/>')}</p>`)
          .join('');
      }
      if (reward) {
        reward.textContent = `🎁 打卡奖励：+${proj.expReward} 经验 · +${proj.goldReward} 金币 · 【${proj.dropItemName}】`;
      }
      if (checkinBtn) {
        const done = rpg.hasCheckedProject(proj.slug);
        checkinBtn.textContent = done ? '✓ 该项目已永久打卡' : '✅ 完成该项目打卡';
        checkinBtn.onclick = () => {
          void rpg.completeProjectCheckIn(proj.slug);
          checkinBtn.textContent = '✓ 该项目已永久打卡';
          refreshQuestStates();
        };
      }
      modal.hidden = false;
    };

    $('#cp-close')?.addEventListener('click', () => {
      const modal = $('#custom-project-modal');
      if (modal) modal.hidden = true;
    });

    // Check URL query ?custom=slug
    const urlParams = new URLSearchParams(window.location.search);
    const customParam = urlParams.get('custom');
    if (customParam) {
      const found = rpg.getCustomProjects().find((p) => p.slug === customParam);
      if (found) openCustomProjectReader(found);
    }

    const refreshQuestStates = () => {
      const hasKey = rpg.state.inventory.includes('mithril-key') || rpg.state.level >= 2;
      questCards.forEach((card) => {
        const slug = card.dataset.slug || '';
        const isSecret = card.dataset.secret === 'true';
        const statusBadge = card.querySelector('.q-status');

        if (isSecret && hasKey) {
          card.classList.remove('is-locked');
          card.dataset.unlocked = 'true';
          const unlockHint = card.querySelector('.q-unlock-btn') as HTMLElement | null;
          if (unlockHint) unlockHint.hidden = true;
        }

        const isChecked = rpg.hasCheckedProject(slug);
        card.classList.toggle('is-cleared', isChecked);

        if (statusBadge) {
          if (card.classList.contains('is-locked')) {
            statusBadge.textContent = '已封印';
            statusBadge.className = 'q-status is-lock';
          } else if (isChecked) {
            statusBadge.textContent = '✓ 已打卡';
            statusBadge.className = 'q-status is-clear';
          } else {
            statusBadge.textContent = isSecret ? '已解锁' : '待打卡';
            statusBadge.className = 'q-status is-ready';
          }
        }
      });
      refreshProjectButtons();
    };

    const selectCard = (card: HTMLElement) => {
      if (!card) return;
      if (card.classList.contains('is-locked')) {
        sfx.cancel();
        rpg.toast('🔒 该隐藏仓库受保护！升至等级 02、在首页拿秘银宝箱，或点击「破锁」即可开启！', 'warn');
        return;
      }
      sfx.blip();
      questCards.forEach((c) => c.classList.remove('is-selected'));
      card.classList.add('is-selected');

      const slug = card.dataset.slug || '';
      const isArticle = card.dataset.contentType === 'article';
      const infoTypeEl = $('#info-content-type');
      const infoHeadingEl = $('#info-heading');
      if (infoTypeEl) {
        infoTypeEl.textContent = isArticle ? '📝 博客文章' : '📦 开源项目';
        infoTypeEl.className = `content-type-pill ${isArticle ? 'is-article' : 'is-project'}`;
      }
      if (infoHeadingEl) {
        infoHeadingEl.textContent = isArticle ? '博客文章详情' : '开源项目详情';
      }
      if (fields.id) fields.id.textContent = card.dataset.questId || 'Q-01';
      if (fields.rank) fields.rank.textContent = `评级 ${card.dataset.rank || 'A'}`;
      if (fields.title) fields.title.textContent = card.dataset.title || '';
      if (fields.desc) fields.desc.textContent = card.dataset.desc || '';
      if (fields.cat) fields.cat.textContent = card.dataset.cat || '';
      if (fields.time) fields.time.textContent = card.dataset.time || '';
      if (fields.level) fields.level.textContent = card.dataset.level || '';
      if (fields.reward) fields.reward.textContent = card.dataset.reward || '';
      if (fields.area) fields.area.textContent = card.dataset.area || '';
      if (fields.npc) fields.npc.textContent = card.dataset.npc || '';

      const bossId = card.dataset.bossId || 'feature-creep';
      const isChecked = rpg.hasCheckedProject(slug);
      if (fields.bossName) {
        fields.bossName.textContent = `${(card.dataset.title || '').split('：')[0]} · ${
          isArticle ? '文章阅读打卡' : '项目打卡挑战'
        }`;
      }
      if (fields.bossStatus) {
        fields.bossStatus.textContent = isChecked ? '✓ 已永久打卡' : '⚡ 待打卡 (限1次)';
        fields.bossStatus.className = `boss-tag ${isChecked ? 'is-dead' : 'is-alive'}`;
      }
      if (fightBtn) {
        fightBtn.setAttribute('data-fight-boss', bossId);
        fightBtn.setAttribute('data-project-slug', slug);
        fightBtn.setAttribute('data-project-checkin-btn', slug);
        fightBtn.textContent = isChecked
          ? '✓ 已完成永久打卡'
          : isArticle
          ? '✅ 完成文章打卡 (每账号限 1 次)'
          : '✅ 进行项目打卡 (每账号限 1 次)';
      }
      if (infoLikeBtn) {
        infoLikeBtn.setAttribute('data-project-like-btn', slug);
        rpg.syncDOM();
      }
      if (fields.stars) {
        const count = Number(card.dataset.stars || 3);
        let html = '';
        for (let i = 0; i < 5; i += 1) {
          html += `<span class="px-star ${i < count ? 'on' : 'off'}">★</span>`;
        }
        fields.stars.innerHTML = html;
      }
      if (startBtn && card.dataset.href) {
        startBtn.href = card.dataset.href;
        startBtn.innerHTML = isArticle ? '📖 开始阅读博客文章' : '📖 开始阅读仓库文档';
        startBtn.onclick = (e) => {
          if (card.dataset.custom === 'true') {
            e.preventDefault();
            const proj = rpg.getCustomProjects().find((p) => p.slug === slug);
            if (proj) openCustomProjectReader(proj);
          }
        };
      }
    };

    refreshQuestStates();

    // 后端新增（后台 CMS 动态发布）的项目/文章：在静态卡片列表后追加卡片
    const esc = (value: string) =>
      String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const renderDynamicQuestCards = () => {
      const listEl = $('#quest-cards-list');
      if (!listEl || !rpg.isRemote) return;
      const existing = new Set(questCards.map((c) => c.dataset.slug || ''));
      rpg.getServerOnlyProjects().forEach((proj) => {
        if (existing.has(proj.slug)) return;
        const isArticle = proj.contentType === 'article';
        const mins = Math.max(
          1,
          Math.round(((proj.body || proj.description || '').length || 600) / 300)
        );
        const card = document.createElement('div');
        card.className = 'quest-card';
        card.setAttribute('role', 'button');
        card.tabIndex = 0;
        card.dataset.slug = proj.slug;
        card.dataset.contentType = isArticle ? 'article' : 'project';
        card.dataset.questId = proj.questId || 'A-01';
        card.dataset.questType = proj.questType || 'MAIN QUEST';
        card.dataset.rank = proj.rank || 'A';
        card.dataset.title = proj.title;
        card.dataset.desc = proj.description;
        card.dataset.cat = `${proj.category} · ${isArticle ? '博客文章' : '开源项目'}`;
        card.dataset.time = `${mins} 分钟`;
        card.dataset.level = '1';
        card.dataset.stars = '3';
        card.dataset.reward = `经验 +${proj.expReward} / 金币 +${proj.goldReward} / 战利品: ${proj.dropItemName}`;
        card.dataset.area = proj.areaCn || '开源谷';
        card.dataset.bossId = proj.bossId || 'feature-creep';
        card.dataset.npc = proj.description;
        card.dataset.secret = 'false';
        card.dataset.custom = 'true';
        card.dataset.href = `/posts/?custom=${encodeURIComponent(proj.slug)}`;
        card.innerHTML = `
          <div class="q-icon-col">
            <span class="q-icon">${isArticle ? '📝' : '📦'}</span>
            <span class="q-rank rank-${String(proj.rank || 'A').toLowerCase()}">${esc(proj.rank || 'A')}</span>
          </div>
          <div class="q-body">
            <div class="q-top-row">
              <div class="q-top-left">
                <span class="content-type-pill ${isArticle ? 'is-article' : 'is-project'}">
                  ${isArticle ? '📝 博客文章' : '📦 开源项目'}
                </span>
                <span class="q-no">${esc(proj.questId || 'A-01')} · ${esc(proj.category)} · ${esc(proj.areaCn || '')}</span>
              </div>
              <span class="q-status">待打卡</span>
            </div>
            <strong class="q-title">${esc(proj.title)}</strong>
            <p class="q-excerpt">${esc(proj.description)}</p>
            <div class="q-meta">
              <span class="px-stars">${'<span class="px-star on">★</span>'.repeat(3)}${'<span class="px-star off">★</span>'.repeat(2)}</span>
              <span>⏱ ${mins} 分钟</span>
              <span>🎁 +${proj.expReward} 经验 · ${esc(proj.dropItemName)}</span>
            </div>
          </div>
        `;
        card.addEventListener('click', () => selectCard(card));
        card.addEventListener('dblclick', () => openCustomProjectReader(proj));
        card.addEventListener('keydown', (event) => {
          if (event.key === 'Enter') selectCard(card);
        });
        listEl.appendChild(card);
        questCards.push(card);
        existing.add(proj.slug);
      });
    };

    renderDynamicQuestCards();
    window.addEventListener('rpg:projects-updated', () => {
      renderDynamicQuestCards();
      refreshQuestStates();
    });

    questCards.forEach((card) => {
      card.addEventListener('click', (e) => {
        const unlockBtn = (e.target as HTMLElement).closest('.q-unlock-btn');
        if (unlockBtn) {
          e.stopPropagation();
          if (!rpg.requireAuth('消耗金币解锁隐藏内容')) return;
          void rpg.unlockSecretContent().then((ok) => {
            if (ok) {
              refreshQuestStates();
              selectCard(card);
            }
          });
          return;
        }
        selectCard(card);
      });

      card.addEventListener('dblclick', () => {
        if (!card.classList.contains('is-locked') && card.dataset.href) {
          if (card.dataset.custom === 'true') {
            const proj = rpg.getCustomProjects().find((p) => p.slug === card.dataset.slug);
            if (proj) openCustomProjectReader(proj);
          } else {
            window.location.href = card.dataset.href;
          }
        }
      });
    });

    $$('[data-quest-filter]').forEach((tab) => {
      tab.addEventListener('click', () => {
        sfx.blip();
        const filter = tab.dataset.questFilter || 'ALL';
        $$('[data-quest-filter]').forEach((t) => t.classList.remove('is-active'));
        tab.classList.add('is-active');
        let visibleCount = 0;
        questCards.forEach((card) => {
          const type = card.dataset.questType || '';
          const cType = card.dataset.contentType || 'project';
          let match = false;
          if (filter === 'ALL') match = true;
          else if (filter === 'TYPE_PROJECT') match = cType !== 'article';
          else if (filter === 'TYPE_ARTICLE') match = cType === 'article';
          else match = type.includes(filter);
          card.hidden = !match;
          if (match) visibleCount += 1;
        });

        const listBox = $('#quest-cards-list');
        let emptyNote = $('#quest-filter-empty');
        if (visibleCount === 0 && listBox) {
          if (!emptyNote) {
            emptyNote = document.createElement('div');
            emptyNote.id = 'quest-filter-empty';
            emptyNote.className = 'pixel-comment-empty';
            listBox.appendChild(emptyNote);
          }
          emptyNote.hidden = false;
          emptyNote.innerHTML =
            filter === 'TYPE_ARTICLE'
              ? '📝 暂无普通博客文章记录，作者可在后台管理系统发布新文章后随时阅读！'
              : '暂无符合该筛选条件的内容。';
        } else if (emptyNote) {
          emptyNote.hidden = true;
        }
      });
    });

    window.addEventListener('rpg:update', refreshQuestStates);
    window.addEventListener('rpg:boss-defeated', () => {
      refreshQuestStates();
      const current = questCards.find((c) => c.classList.contains('is-selected'));
      if (current) selectCard(current);
    });

    selectCard(questCards.find((c) => !c.classList.contains('is-locked')) || questCards[0]!);
  }

  // 9. Story Chapter Reader (/posts/[slug]/) interactive features (Check-in, Likes & Pixel Comments)
  const storyProgress = $('#story-progress');
  const storyArticle = $('#story-article');
  if (storyArticle) {
    const slug = storyArticle.dataset.slug || '';
    const claimBtn = $('#btn-complete-quest') as HTMLButtonElement | null;
    const likeUnlockStrip = $('#like-unlock-strip');
    const commentSection = $('#project-comments-section');
    const commentUnlockMask = $('#comment-unlock-mask');
    const commentMaskTitle = $('#comment-mask-title');
    const commentMaskBtn = $('#btn-inplace-unlock-comment');
    const commentPermBadge = $('#comment-perm-badge');
    const commentForm = $('#form-project-comment') as HTMLFormElement | null;
    const commentListEl = $('#project-comments-list');
    const commentCountEl = $('#project-comment-count');
    let selectedMood = '🔥 硬核实用';

    const updateClaimAndFeatureUI = () => {
      if (claimBtn) {
        const done = rpg.hasCheckedProject(slug);
        if (done) {
          claimBtn.textContent = '✓ 本项目已完成永久打卡 · 奖励已入袋';
          claimBtn.classList.add('is-claimed');
        } else {
          claimBtn.textContent = `✅ 直接完成本项目打卡 (+${storyArticle.dataset.exp || 120} 经验)`;
          claimBtn.classList.remove('is-claimed');
        }
      }

      if (likeUnlockStrip) {
        likeUnlockStrip.hidden = rpg.hasFeature('like-feature');
      }

      if (commentSection) {
        const loggedIn = rpg.isLoggedIn();
        const commentUnlocked = rpg.hasFeature('comment-feature');

        if (commentPermBadge) {
          commentPermBadge.textContent = commentUnlocked
            ? '✓ 已永久解锁评论权限'
            : loggedIn
            ? '🔒 待解锁 (50 金币)'
            : '🔒 需登录账号';
          commentPermBadge.className = `pcb-perm-badge ${commentUnlocked ? 'is-unlocked' : 'is-locked'}`;
        }

        if (commentUnlockMask && commentForm) {
          if (commentUnlocked) {
            commentUnlockMask.hidden = true;
            commentForm.hidden = false;
          } else {
            commentUnlockMask.hidden = false;
            commentForm.hidden = true;
            if (commentMaskTitle) {
              commentMaskTitle.textContent = loggedIn
                ? '🔒 项目评论功能需消耗 50 金币永久解锁'
                : '🔒 登录账号并解锁评论权限后即可发表像素评论';
            }
            if (commentMaskBtn) {
              commentMaskBtn.textContent = loggedIn
                ? '🔓 消耗 50 金币立即原地解锁评论功能'
                : '🔑 立即登录账号并解锁评论权限';
            }
          }
        }
      }

      renderCommentsFeed();
      refreshProjectButtons();
      rpg.syncDOM();
    };

    const renderCommentsFeed = () => {
      if (!commentListEl) return;
      const comments = rpg.getProjectComments(slug);
      if (commentCountEl) commentCountEl.textContent = String(comments.length);

      if (comments.length === 0) {
        commentListEl.innerHTML = `
          <div class="pixel-comment-empty">
            💭 暂无开发者留言，解锁评论权限后抢先留下第一条像素评论吧！
          </div>
        `;
        return;
      }

      commentListEl.innerHTML = comments
        .map((c) => {
          const canDelete =
            rpg.isLoggedIn() &&
            (rpg.state.username === c.username || rpg.state.username === 'utmotc');
          return `
            <div class="pixel-comment-item">
              <div class="pci-head">
                <div class="pci-author-row">
                  <strong class="pci-name">👤 ${c.displayName}</strong>
                  <span class="user-title-pill is-unlocked">${c.userTitle}</span>
                  <span class="pci-mood">${c.moodTag}</span>
                </div>
                <div class="pci-meta">
                  <time>${c.createdAt}</time>
                  ${
                    canDelete
                      ? `<button type="button" class="pci-del-btn" data-del-comment="${c.id}">删除</button>`
                      : ''
                  }
                </div>
              </div>
              <p class="pci-body">${c.content.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>
            </div>
          `;
        })
        .join('');

      commentListEl.querySelectorAll<HTMLElement>('[data-del-comment]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.delComment!;
          void rpg.deleteProjectComment(id);
        });
      });
    };

    $$('#comment-mood-selector .mood-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        sfx.blip();
        $$('#comment-mood-selector .mood-chip').forEach((c) => c.classList.remove('is-active'));
        chip.classList.add('is-active');
        selectedMood = chip.dataset.mood || '🔥 硬核实用';
      });
    });

    if (commentForm) {
      commentForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const inputEl = $('#comment-content-input') as HTMLTextAreaElement | null;
        if (!inputEl) return;
        const res = await rpg.addProjectComment(slug, inputEl.value, selectedMood);
        if (res.ok) {
          inputEl.value = '';
          renderCommentsFeed();
        }
      });
    }

    if (claimBtn) {
      claimBtn.addEventListener('click', () => {
        void rpg.completeProjectCheckIn(slug);
        updateClaimAndFeatureUI();
      });
    }

    const themeBtn = $('#btn-reader-theme');
    if (themeBtn) {
      themeBtn.addEventListener('click', () => {
        rpg.toggleTheme();
      });
    }

    updateClaimAndFeatureUI();
    window.addEventListener('rpg:checkin-updated', updateClaimAndFeatureUI);
    window.addEventListener('rpg:features-updated', updateClaimAndFeatureUI);
    window.addEventListener('rpg:comments-updated', renderCommentsFeed);
    window.addEventListener('rpg:likes-updated', updateClaimAndFeatureUI);
    window.addEventListener('rpg:update', updateClaimAndFeatureUI);
  }

  // Always sync --hud-h globally across all pages for sticky bars and dropdown notice boards
  const hudEl = $('.hud');
  const syncHudHeight = () => {
    if (hudEl) {
      document.documentElement.style.setProperty('--hud-h', `${hudEl.offsetHeight}px`);
    }
  };
  syncHudHeight();
  window.addEventListener('resize', syncHudHeight);

  if (storyProgress) {
    const updateScroll = () => {
      const total = document.documentElement.scrollHeight - window.innerHeight;
      const pct = total > 0 ? Math.min(100, Math.max(0, (window.scrollY / total) * 100)) : 0;
      storyProgress.style.width = `${pct}%`;
      const pctLabel = $('#story-progress-pct');
      if (pctLabel) pctLabel.textContent = `${Math.round(pct)}%`;
    };
    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    window.addEventListener('resize', updateScroll);
  }

  // 10. Author Profile & Workshop (/about/) interactive controller
  const invContainer = $('#player-inv-grid');
  const shopContainer = $('#player-shop-grid');
  const achContainer = $('#player-ach-grid');
  const equipContainer = $('#player-equip-slots');
  const featureGridContainer = $('#player-feature-grid');
  const titleSelectorContainer = $('#player-title-selector');

  function renderPlayerWorkshop() {
    if (featureGridContainer) {
      featureGridContainer.innerHTML = SITE_FEATURES.map((f) => {
        const unlocked = rpg.hasFeature(f.id);
        return `
          <div class="shop-card feature-tree-card ${unlocked ? 'is-unlocked' : 'is-locked'}">
            <div class="shop-info">
              <div class="ftc-top">
                <strong>${f.name}</strong>
                <span class="ci-proj-badge ${unlocked ? 'is-done' : 'is-pending'}">
                  ${unlocked ? '✓ 已永久解锁' : `🔒 ${f.price} 金币`}
                </span>
              </div>
              <span>${f.shortDesc}</span>
              <p>${f.fullDesc}</p>
            </div>
            <button
              type="button"
              class="btn btn-small ${unlocked ? '' : 'btn--gold'}"
              data-unlock-feature="${f.id}"
              ${unlocked ? 'disabled' : ''}
            >
              ${unlocked ? '✓ 该功能已永久激活' : `🔓 消耗 ${f.price} 金币永久解锁`}
            </button>
          </div>
        `;
      }).join('');
    }

    if (titleSelectorContainer) {
      const titleUnlocked = rpg.hasFeature('title-badge');
      const currentTitle = rpg.state.customTitle || '';
      if (!titleUnlocked) {
        titleSelectorContainer.innerHTML = `
          <div class="inplace-unlock-strip">
            <span>🎨 <b>账号专属炫彩头衔库（待解锁）：</b>消耗 <b>60 金币</b>永久解锁后，可自由佩戴「💎 开源赞助人」「🕹️ 16-Bit 头号玩家」「🧙‍♂️ 代码炼金术师」「⚡ 开源先锋」头衔，在顶部状态栏和评论区闪耀展示！</span>
            <button type="button" class="btn btn-small btn--gold" data-unlock-feature="title-badge">
              🔓 消耗 60 金币解锁专属头衔
            </button>
          </div>
        `;
      } else {
        titleSelectorContainer.innerHTML = `
          <div class="title-picker-inner">
            <div class="tp-head">
              <strong>🎨 账号专属炫彩头衔佩戴台（已永久解锁）</strong>
              <span>当前佩戴：<b class="user-title-pill is-unlocked">${currentTitle || '未佩戴'}</b></span>
            </div>
            <div class="tp-pills">
              ${AVAILABLE_TITLES.map(
                (t) => `
                  <button
                    type="button"
                    class="btn btn-small ${currentTitle === t.id ? 'btn--gold' : ''}"
                    data-equip-title="${t.id}"
                    title="${t.desc}"
                  >
                    ${currentTitle === t.id ? '★ 佩戴中：' : ''}${t.label}
                  </button>
                `
              ).join('')}
            </div>
          </div>
        `;
        titleSelectorContainer.querySelectorAll<HTMLElement>('[data-equip-title]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const titleId = btn.dataset.equipTitle || '';
            void rpg.selectTitle(titleId);
            renderPlayerWorkshop();
          });
        });
      }
    }
    if (equipContainer) {
      const slots: { key: keyof typeof rpg.state.equipped; label: string; icon: string }[] = [
        { key: 'weapon', label: '主力键盘', icon: '⚔️' },
        { key: 'armor', label: '开发护具', icon: '🥽' },
        { key: 'relic', label: '工作圣物', icon: '🛡️' },
        { key: 'pet', label: '工作伙伴', icon: '🐈' },
      ];
      equipContainer.innerHTML = slots
        .map((s) => {
          const itemId = rpg.state.equipped[s.key];
          const item = site.items.find((i) => i.id === itemId);
          return `
            <div class="equip-slot ${item ? 'is-filled' : 'is-empty'}" data-unequip="${itemId || ''}">
              <span class="equip-type">${s.icon} ${s.label}</span>
              <strong>${item ? item.name : '未穿戴 (点击下方背包装备)'}</strong>
              <small>${item ? item.stats : '---'}</small>
            </div>
          `;
        })
        .join('');

      equipContainer.querySelectorAll<HTMLElement>('[data-unequip]').forEach((el) => {
        el.addEventListener('click', () => {
          const id = el.dataset.unequip;
          if (id) rpg.useOrEquipItem(id);
        });
      });
    }

    if (invContainer) {
      const countEl = $('#inv-slot-count');
      if (countEl) countEl.textContent = `${rpg.state.inventory.length} / ${site.items.length} 已收集`;

      invContainer.innerHTML = site.items
        .map((item) => {
          const owned = rpg.state.inventory.includes(item.id);
          const isEquipped = Object.values(rpg.state.equipped).includes(item.id);
          return `
            <div class="inv-card ${owned ? 'is-owned' : 'is-locked'} ${isEquipped ? 'is-equipped' : ''}" data-item-id="${item.id}">
              <div class="inv-card-top">
                <span class="inv-rarity rarity-${item.rarity.toLowerCase()}">${rarityLabel(item.rarity)}</span>
                <span class="inv-tag">${
                  !owned
                    ? '🔒 未获得'
                    : isEquipped
                    ? '★ 已穿戴'
                    : item.type === 'POTION'
                    ? '🧪 点击饮用'
                    : item.type === 'KEY'
                    ? '🗝️ 仓库密钥'
                    : '⚡ 点击装备'
                }</span>
              </div>
              <strong class="inv-name">${owned ? item.name : '？？？未知装备'}</strong>
              <span class="inv-stats">${owned ? item.stats : '通过项目打卡、探索地图宝箱或在商店兑换'}</span>
              <p class="inv-desc">${owned ? item.desc : '尚未收入背包的开发者工具。'}</p>
            </div>
          `;
        })
        .join('');

      invContainer.querySelectorAll<HTMLElement>('.inv-card.is-owned').forEach((card) => {
        card.addEventListener('click', () => {
          const id = card.dataset.itemId;
          if (id) rpg.useOrEquipItem(id);
        });
      });
    }

    if (shopContainer) {
      const shopItems = site.items.filter((i) => i.price > 0);
      shopContainer.innerHTML = shopItems
        .map((item) => {
          const owned = rpg.state.inventory.includes(item.id) && item.type !== 'POTION';
          return `
            <div class="shop-card ${owned ? 'is-sold' : ''}">
              <div class="shop-info">
                <strong>${item.name} <small>[${itemTypeLabel(item.type)}]</small></strong>
                <span>${item.stats}</span>
                <p>${item.desc}</p>
              </div>
              <button type="button" class="btn btn-small ${owned ? '' : 'btn--gold'}" data-buy-id="${item.id}" ${
            owned ? 'disabled' : ''
          }>
                ${owned ? '✓ 已拥有' : `💰 ${item.price} 金币兑换`}
              </button>
            </div>
          `;
        })
        .join('');

      shopContainer.querySelectorAll<HTMLElement>('[data-buy-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.buyId;
          if (id) rpg.buyItem(id);
        });
      });
    }

    if (achContainer) {
      achContainer.innerHTML = site.achievements
        .map((ach, idx) => {
          const unlocked = rpg.state.achievements.includes(ach.id);
          return `
            <div class="ach-card ${unlocked ? 'is-unlocked' : 'is-locked'}">
              <div class="ach-top">
                <span class="latin">成就 0${idx + 1}</span>
                <span class="ach-badge">${unlocked ? '🏆 已解锁' : '🔒 未达成'}</span>
              </div>
              <strong>${ach.title}</strong>
              <p>${ach.desc}</p>
            </div>
          `;
        })
        .join('');
    }
  }

  renderPlayerWorkshop();
  window.addEventListener('rpg:update', renderPlayerWorkshop);

  $$('[data-skill-card]').forEach((card) => {
    card.addEventListener('click', () => {
      sfx.blip();
      $$('[data-skill-card]').forEach((c) => c.classList.remove('is-selected'));
      card.classList.add('is-selected');
    });
  });

  // 11. Pixel cursor & Page wipe transition
  const cursor = $('#cursor');
  if (cursor && fine && !reduced) {
    document.documentElement.classList.add('has-cursor');
    let shown = false;
    window.addEventListener(
      'pointermove',
      (e) => {
        if (!shown) {
          shown = true;
          cursor.style.opacity = '1';
        }
        cursor.style.transform = `translate(${e.clientX - 4}px, ${e.clientY - 4}px)`;
      },
      { passive: true }
    );
    window.addEventListener('pointerleave', () => {
      shown = false;
      cursor.style.opacity = '0';
    });
    document.addEventListener('pointerover', (e) => {
      const hot = (e.target as HTMLElement).closest(
        'a, button, .quest-card, .inv-card.is-owned, .equip-slot, [data-skill-card], #world-canvas'
      );
      cursor.classList.toggle('is-hot', Boolean(hot));
    });
  }

  const wipe = $('#wipe');
  if (wipe && !reduced) {
    $$('a[href]').forEach((link) => {
      const href = link.getAttribute('href');
      if (!href || href.startsWith('#') || href.startsWith('mailto')) return;
      if (href.startsWith('http') || href.startsWith('//') || link.target === '_blank') return;
      if (!href.startsWith('/')) return;
      link.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        sfx.confirm();
        wipe.classList.add('is-on');
        setTimeout(() => {
          window.location.href = href;
        }, 170);
      });
    });
  }

  const countdown = $('[data-countdown]');
  if (countdown) {
    let n = 9;
    countdown.textContent = String(n);
    setInterval(() => {
      n = n === 0 ? 9 : n - 1;
      countdown.textContent = String(n);
    }, 1000);
  }
})();
