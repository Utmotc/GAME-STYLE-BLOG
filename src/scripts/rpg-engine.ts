import { site, type RPGItem, type RPGMonster } from '../data/site';
import {
  apiClient,
  type AdminDashboardData,
  type AdminUserSummary,
  type SiteConfigData,
} from './api-client';

export interface ProjectMeta {
  slug: string;
  contentType?: 'project' | 'article';
  questId: string;
  title: string;
  category: string;
  rank: 'S' | 'A' | 'B';
  areaCn: string;
  expReward: number;
  goldReward: number;
  dropItem: string;
  dropItemName: string;
  bossId: string;
  secret: boolean;
  description: string;
  body?: string;
  date?: string;
  isCustom?: boolean;
}

export interface SiteFeatureDef {
  id: 'like-feature' | 'comment-feature' | 'makeup-checkin' | 'title-badge';
  name: string;
  icon: string;
  price: number;
  shortDesc: string;
  fullDesc: string;
}

export const SITE_FEATURES: SiteFeatureDef[] = [
  {
    id: 'like-feature',
    name: '👍 项目点赞与热度助威权限',
    icon: '👍',
    price: 30,
    shortDesc: '可为全站开源仓库项目点赞助威 (+15 经验/项目)',
    fullDesc: '永久解锁全站开源仓库点赞权限！可在世界页、仓库列表与文章详情页为喜欢的项目点亮像素红心并提升热度榜排名。',
  },
  {
    id: 'comment-feature',
    name: '💬 项目评论与像素留言板权限',
    icon: '💬',
    price: 50,
    shortDesc: '可在每个仓库文章底部发表像素评论与技术标签',
    fullDesc: '永久解锁全站项目评论区发言权限！可在任意开源仓库章节下发表技术留言、粘贴心情徽章，评论永久绑定账号展示。',
  },
  {
    id: 'makeup-checkin',
    name: '📅 签到日历漏签补签特权',
    icon: '📅',
    price: 40,
    shortDesc: '解锁日历补签功能，可点击本月漏签日期进行补签',
    fullDesc: '永久解锁签到日历补签特权！解锁后点击签到日历中本月任意过去漏签日期，仅需 15 金币/天即可完成补签并续接连续签到天数。',
  },
  {
    id: 'title-badge',
    name: '🎨 账号专属炫彩头衔铭牌',
    icon: '🎨',
    price: 60,
    shortDesc: '解锁 4 款炫彩开发者头衔，在状态栏与评论区闪耀展示',
    fullDesc: '永久解锁账号专属头衔系统！可自由切换佩戴「💎 开源赞助人」「🕹️ 16-Bit 头号玩家」「🧙‍♂️ 代码炼金术师」「⚡ 开源先锋」炫彩铭牌。',
  },
];

export const AVAILABLE_TITLES = [
  { id: '💎 开源赞助人', label: '💎 开源赞助人', desc: '用金币解锁并支持开源谷建设的核心伙伴' },
  { id: '🕹️ 16-Bit 头号玩家', label: '🕹️ 16-Bit 头号玩家', desc: '精通像素世界与代码工坊的资深玩家' },
  { id: '🧙‍♂️ 代码炼金术师', label: '🧙‍♂️ 代码炼金术师', desc: '将奇思妙想锻造成实用工具的炼金大师' },
  { id: '⚡ 开源先锋', label: '⚡ 开源先锋', desc: '热衷探索开源仓库的先行开发者' },
];

export interface UICosmeticDef {
  id: string;
  category: 'theme' | 'weather' | 'cursor' | 'frame';
  categoryLabel: string;
  name: string;
  price: number;
  shortDesc: string;
}

export const UI_THEME_PROPS: UICosmeticDef[] = [
  {
    id: 'theme-gameboy',
    category: 'theme',
    categoryLabel: '🎨 限定主题配色',
    name: '🕹️ GameBoy 复古掌机绿主题',
    price: 45,
    shortDesc: '将全站面板与背景切换为 1989 经典掌机荧光豆绿复古配色',
  },
  {
    id: 'theme-cyber',
    category: 'theme',
    categoryLabel: '🎨 限定主题配色',
    name: '🌆 赛博霓虹紫金主题',
    price: 55,
    shortDesc: '将全站切换为暗夜霓虹紫底色配电光青高对比边框主题',
  },
  {
    id: 'theme-amber',
    category: 'theme',
    categoryLabel: '🎨 限定主题配色',
    name: '🍂 琥珀暖阳羊皮卷主题',
    price: 45,
    shortDesc: '温暖护眼的复古琥珀金棕羊皮卷配色，适合长文沉浸阅读',
  },
  {
    id: 'fx-snow',
    category: 'weather',
    categoryLabel: '✨ 全站背景粒子',
    name: '❄️ 8-Bit 像素飘雪特效',
    price: 40,
    shortDesc: '在全站页面背景开启轻盈飘落的 8-Bit 像素初雪粒子',
  },
  {
    id: 'fx-fireflies',
    category: 'weather',
    categoryLabel: '✨ 全站背景粒子',
    name: '🌠 流星与萤火虫粒子',
    price: 45,
    shortDesc: '在全站背景开启呼吸闪烁的像素金色萤火虫与微光粒子',
  },
  {
    id: 'fx-sakura',
    category: 'weather',
    categoryLabel: '✨ 全站背景粒子',
    name: '🌸 像素落樱飘花特效',
    price: 45,
    shortDesc: '在全站背景开启柔和飘落的像素樱花花瓣动态特效',
  },
  {
    id: 'cursor-sword',
    category: 'cursor',
    categoryLabel: '🖱️ 像素鼠标皮肤',
    name: '⚔️ 黄金像素圣剑光标',
    price: 35,
    shortDesc: '将全站鼠标指针替换为 16-Bit 黄金勇者圣剑造型',
  },
  {
    id: 'cursor-paw',
    category: 'cursor',
    categoryLabel: '🖱️ 像素鼠标皮肤',
    name: '🐾 提交猫肉垫光标',
    price: 35,
    shortDesc: '将全站鼠标指针替换为可爱的像素猫咪粉嫩肉垫造型',
  },
  {
    id: 'cursor-wand',
    category: 'cursor',
    categoryLabel: '🖱️ 像素鼠标皮肤',
    name: '🪄 星辰魔法杖光标',
    price: 35,
    shortDesc: '将全站鼠标指针替换为镶嵌蓝宝石的像素星辰法杖',
  },
  {
    id: 'frame-crown',
    category: 'frame',
    categoryLabel: '👑 顶栏头像特效',
    name: '👑 黄金皇冠流光头像框',
    price: 50,
    shortDesc: '为左上角顶栏头像与作者头像加上像素小皇冠与金色呼吸流光边框',
  },
];

export interface GoldLogEntry {
  id: string;
  amount: number;
  reason: string;
  time: string;
}

export interface ProjectComment {
  id: string;
  projectSlug: string;
  username: string;
  displayName: string;
  userTitle: string;
  moodTag: string;
  content: string;
  createdAt: string;
}

export interface SaveState {
  username: string;
  displayName: string;
  level: number;
  exp: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  gold: number;
  inventory: string[];
  equipped: {
    weapon: string;
    armor: string;
    relic: string;
    pet: string;
  };
  openedChests: string[];
  completedQuests: string[];
  defeatedBosses: string[];
  /** Daily check-in dates in YYYY-MM-DD format (max once per day) */
  checkinDates: string[];
  /** Permanently checked-in repository project slugs for this account (max once per project forever) */
  checkedProjects: string[];
  /** Gold-unlocked website feature IDs ('like-feature', 'comment-feature', 'makeup-checkin', 'title-badge') */
  unlockedFeatures: string[];
  /** Gold-unlocked UI & Theme cosmetic prop IDs */
  unlockedCosmetics: string[];
  /** Currently active UI & Theme cosmetic props by category */
  activeCosmetics: {
    theme: string;
    weather: string;
    cursor: string;
    frame: string;
  };
  /** Recent gold gain & spend history records */
  goldHistory: GoldLogEntry[];
  /** Repository project slugs liked by this account */
  likedProjects: string[];
  /** Equipped custom title badge */
  customTitle: string;
  achievements: string[];
  theme: 'light' | 'dark';
  soundOn: boolean;
  bgmOn: boolean;
  crtOn: boolean;
  pettedCatCount: number;
}

export interface UserAccount {
  username: string;
  displayName: string;
  email: string;
  password: string;
  role: 'admin' | 'user';
  status: 'active' | 'banned';
  createdAt: string;
  save: SaveState;
}

const LEGACY_SAVE_KEY = 'utmotc_save_v3';
const THEME_PREF_KEY = 'utmotc_theme_pref_v1';
const USERS_KEY = 'utmotc_users_v1';
const CURRENT_USER_KEY = 'utmotc_current_user_v1';
const CUSTOM_PROJECTS_KEY = 'utmotc_custom_projects_v1';
const DELETED_PROJECTS_KEY = 'utmotc_deleted_projects_v1';
const SITE_CONFIG_KEY = 'utmotc_site_config_v1';
const PROJECT_LIKES_KEY = 'utmotc_project_likes_v1';
const PROJECT_COMMENTS_KEY = 'utmotc_project_comments_v1';

export function formatLocalYMD(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const DEFAULT_STATE: SaveState = {
  username: 'guest',
  displayName: '未登录访客',
  level: 1,
  exp: 0,
  hp: 100,
  maxHp: 100,
  mp: 60,
  maxMp: 60,
  gold: 100,
  inventory: ['mech-blade', 'coffee-elixir', 'cat-bit'],
  equipped: {
    weapon: 'mech-blade',
    armor: '',
    relic: '',
    pet: 'cat-bit',
  },
  openedChests: [],
  completedQuests: [],
  defeatedBosses: [],
  checkinDates: [],
  checkedProjects: [],
  unlockedFeatures: [],
  unlockedCosmetics: [],
  activeCosmetics: {
    theme: '',
    weather: '',
    cursor: '',
    frame: '',
  },
  goldHistory: [],
  likedProjects: [],
  customTitle: '',
  achievements: [],
  theme: 'light',
  soundOn: true,
  bgmOn: false,
  crtOn: false,
  pettedCatCount: 0,
};

/** Read-only state used when not logged in (no anonymous local save exists) */
const GUEST_VIEW_STATE: SaveState = {
  ...DEFAULT_STATE,
  username: 'guest',
  displayName: '未登录访客',
  level: 1,
  exp: 0,
  gold: 0,
  inventory: [],
  equipped: {
    weapon: '',
    armor: '',
    relic: '',
    pet: '',
  },
};

// ============================================================================
// 8-BIT CHIPTUNE WEB AUDIO SYNTHESIZER
// ============================================================================
class ChiptuneSynth {
  private ctx: AudioContext | null = null;
  private bgmTimer: number | null = null;
  private bgmStep = 0;

  private ensureCtx(): AudioContext | null {
    if (!rpg.state.soundOn && !rpg.state.bgmOn) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration = 0.08,
    type: OscillatorType = 'square',
    vol = 0.07,
    delay = 0,
    slideTo?: number
  ) {
    if (!rpg.state.soundOn) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }

    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  blip() {
    this.playTone(520, 0.045, 'square', 0.045);
  }

  confirm() {
    this.playTone(587.33, 0.06, 'square', 0.06, 0);
    this.playTone(880, 0.09, 'square', 0.06, 0.055);
  }

  cancel() {
    this.playTone(440, 0.06, 'square', 0.05, 0);
    this.playTone(293.66, 0.09, 'square', 0.05, 0.055);
  }

  type() {
    const pitch = 620 + Math.random() * 140;
    this.playTone(pitch, 0.025, 'square', 0.025);
  }

  step() {
    this.playTone(150 + Math.random() * 35, 0.035, 'triangle', 0.035, 0, 90);
  }

  coin() {
    this.playTone(987.77, 0.07, 'square', 0.07, 0);
    this.playTone(1318.51, 0.22, 'square', 0.07, 0.07);
  }

  chest() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.12, 'square', 0.07, idx * 0.09);
    });
  }

  meow() {
    this.playTone(720, 0.14, 'triangle', 0.08, 0, 980);
    this.playTone(960, 0.22, 'triangle', 0.07, 0.13, 540);
  }

  slash() {
    this.playTone(420, 0.12, 'sawtooth', 0.08, 0, 110);
    this.playTone(280, 0.09, 'square', 0.06, 0.04, 85);
  }

  magic() {
    const notes = [587.33, 739.99, 880, 1174.66, 1479.98];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.1, 'triangle', 0.07, idx * 0.055);
    });
  }

  hit() {
    this.playTone(160, 0.14, 'sawtooth', 0.09, 0, 55);
  }

  heal() {
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.14, 'triangle', 0.07, idx * 0.07);
    });
  }

  levelUp() {
    const fanfare = [
      { f: 523.25, d: 0.1, t: 0 },
      { f: 523.25, d: 0.1, t: 0.11 },
      { f: 523.25, d: 0.1, t: 0.22 },
      { f: 523.25, d: 0.24, t: 0.33 },
      { f: 415.3, d: 0.22, t: 0.58 },
      { f: 466.16, d: 0.22, t: 0.81 },
      { f: 523.25, d: 0.16, t: 1.04 },
      { f: 466.16, d: 0.1, t: 1.22 },
      { f: 523.25, d: 0.42, t: 1.33 },
    ];
    fanfare.forEach((n) => this.playTone(n.f, n.d, 'square', 0.075, n.t));
  }

  startBGM() {
    this.stopBGM();
    const melody = [
      392.0, 440.0, 523.25, 659.25, 587.33, 523.25, 440.0, 392.0,
      349.23, 440.0, 523.25, 587.33, 523.25, 440.0, 392.0, 329.63,
    ];
    const bass = [
      196.0, 196.0, 261.63, 261.63, 220.0, 220.0, 196.0, 196.0,
      174.61, 174.61, 220.0, 220.0, 196.0, 196.0, 164.81, 164.81,
    ];
    this.bgmStep = 0;
    const tick = () => {
      if (!rpg.state.bgmOn) return;
      const ctx = this.ensureCtx();
      if (ctx) {
        const idx = this.bgmStep % melody.length;
        const now = ctx.currentTime;
        const osc1 = ctx.createOscillator();
        const g1 = ctx.createGain();
        osc1.type = 'triangle';
        osc1.frequency.setValueAtTime(melody[idx]!, now);
        g1.gain.setValueAtTime(0.028, now);
        g1.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        osc1.connect(g1);
        g1.connect(ctx.destination);
        osc1.start(now);
        osc1.stop(now + 0.35);

        if (idx % 2 === 0) {
          const osc2 = ctx.createOscillator();
          const g2 = ctx.createGain();
          osc2.type = 'square';
          osc2.frequency.setValueAtTime(bass[idx]!, now);
          g2.gain.setValueAtTime(0.014, now);
          g2.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
          osc2.connect(g2);
          g2.connect(ctx.destination);
          osc2.start(now);
          osc2.stop(now + 0.68);
        }
      }
      this.bgmStep += 1;
      this.bgmTimer = window.setTimeout(tick, 380);
    };
    tick();
  }

  stopBGM() {
    if (this.bgmTimer !== null) {
      clearTimeout(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}

export const sfx = new ChiptuneSynth();

// ============================================================================
// GLOBAL PERSISTENT RPG, AUTH & CHECK-IN ENGINE
// ============================================================================
class RPGEngine {
  state: SaveState = { ...GUEST_VIEW_STATE };

  // ---------------------------------------------------------------------------
  // 远程后端（前后端分离）数据缓存。启用远程模式后，账号与全部经济数据均由
  // 后端 PostgreSQL 事务裁决，本地只保留一份用于即时渲染的镜像。
  // ---------------------------------------------------------------------------
  remotePosts: ProjectMeta[] | null = null;
  remoteLikes: Record<string, number> | null = null;
  remoteComments = new Map<string, ProjectComment[]>();
  remoteSiteConfig: SiteConfigData | null = null;
  adminUsers: AdminUserSummary[] = [];
  adminComments: ProjectComment[] = [];
  adminPosts: ProjectMeta[] = [];
  adminDashboard: AdminDashboardData | null = null;
  currentUserRole: 'admin' | 'user' = 'user';
  remoteReady = false;
  accountInfo: {
    username: string;
    displayName: string;
    email: string;
    role: 'admin' | 'user';
    createdAt: string;
  } | null = null;
  private bootstrapPromise: Promise<void> | null = null;

  constructor() {
    this.load();
    if (this.isRemote) {
      void this.bootstrapRemote();
    }
  }

  /** 是否启用后端远程模式 */
  get isRemote(): boolean {
    return apiClient.isRemoteEnabled;
  }

  // ---------------------------------------------------------------------------
  // 远程模式：启动引导、状态应用与站点配置同步
  // ---------------------------------------------------------------------------
  async bootstrapRemote(): Promise<void> {
    if (this.bootstrapPromise) return this.bootstrapPromise;
    this.bootstrapPromise = this.runBootstrap();
    return this.bootstrapPromise;
  }

  private async runBootstrap(): Promise<void> {
    if (!this.isRemote || typeof window === 'undefined') return;

    const [siteRes, postsRes, likesRes] = await Promise.all([
      apiClient.siteConfig.get(),
      apiClient.posts.list(),
      apiClient.posts.likes(),
    ]);

    if (siteRes?.code === 0 && siteRes.data) {
      this.remoteSiteConfig = siteRes.data;
    }
    if (postsRes?.code === 0 && Array.isArray(postsRes.data)) {
      this.remotePosts = postsRes.data;
      window.dispatchEvent(new CustomEvent('rpg:projects-updated', { detail: this.remotePosts }));
    }
    if (likesRes?.code === 0 && likesRes.data) {
      this.remoteLikes = likesRes.data.likes || {};
      if (Array.isArray(likesRes.data.liked) && this.isLoggedIn()) {
        this.state.likedProjects = likesRes.data.liked;
      }
    }

    const storySlug = this.getCurrentStorySlug();
    if (storySlug) await this.loadComments(storySlug);

    const token = apiClient.getToken();
    if (!token) {
      // 云端模式下 Token 是登录凭据的唯一来源：没有 Token 就不信任浏览器里的旧缓存会话
      if (this.isLoggedIn()) this.clearSessionState();
    } else {
      const me = await apiClient.auth.me();
      if (me?.code === 0 && me.data) {
        this.applyRemoteState(me.data.state, me.data.user);
      } else if (me && (me.code === 40101 || me.code === 40302)) {
        apiClient.setToken('');
        this.clearSessionState();
      }
    }

    this.remoteReady = true;
    this.syncDOM();
    window.dispatchEvent(new CustomEvent('rpg:update', { detail: this.state }));
    window.dispatchEvent(new CustomEvent('rpg:checkin-updated'));
    window.dispatchEvent(new CustomEvent('rpg:features-updated'));
    window.dispatchEvent(new CustomEvent('rpg:likes-updated'));
    window.dispatchEvent(new CustomEvent('rpg:comments-updated'));
  }

  /** 用后端返回的权威 SaveState 覆盖本地镜像（保留设备级偏好） */
  applyRemoteState(
    remoteState: Partial<SaveState> | null | undefined,
    user?: {
      username?: string;
      displayName?: string;
      role?: string;
      email?: string;
      createdAt?: string;
    } | null
  ): void {
    if (!remoteState) return;
    if (typeof window === 'undefined') return;
    const prefs = {
      theme: this.state.theme,
      soundOn: this.state.soundOn,
      bgmOn: this.state.bgmOn,
      crtOn: this.state.crtOn,
    };
    this.state = {
      ...DEFAULT_STATE,
      ...remoteState,
      username: user?.username || remoteState.username || this.state.username,
      displayName: user?.displayName || remoteState.displayName || this.state.displayName,
      theme: prefs.theme,
      soundOn: prefs.soundOn,
      bgmOn: prefs.bgmOn,
      crtOn: prefs.crtOn,
    } as SaveState;
    this.currentUserRole = (user?.role as 'admin' | 'user') || this.currentUserRole;
    if (user) {
      this.accountInfo = {
        username: user.username || remoteState.username || this.state.username,
        displayName: user.displayName || remoteState.displayName || this.state.displayName,
        email: user.email || this.accountInfo?.email || '',
        role: (user.role as 'admin' | 'user') || 'user',
        createdAt: user.createdAt || this.accountInfo?.createdAt || '',
      };
    }
    this.cacheRemoteSession();
    this.syncDOM();
    window.dispatchEvent(new CustomEvent('rpg:update', { detail: this.state }));
    window.dispatchEvent(new CustomEvent('rpg:checkin-updated'));
    window.dispatchEvent(new CustomEvent('rpg:features-updated'));
    window.dispatchEvent(new CustomEvent('rpg:likes-updated'));
  }

  private cacheRemoteSession(): void {
    if (typeof window === 'undefined' || !this.isLoggedIn()) return;
    try {
      window.localStorage.setItem(CURRENT_USER_KEY, this.state.username);
      const users = this.ensureSeedUsers();
      const idx = users.findIndex((u) => u.username === this.state.username);
      if (idx !== -1) {
        users[idx]!.save = { ...this.state };
        users[idx]!.displayName = this.state.displayName;
      } else {
        users.push({
          username: this.state.username,
          displayName: this.state.displayName,
          email: `${this.state.username}@backend.local`,
          password: '',
          role: this.currentUserRole,
          status: 'active',
          createdAt: formatLocalYMD(),
          save: { ...this.state },
        });
      }
      window.localStorage.setItem(USERS_KEY, JSON.stringify(users));
    } catch {
      /* 缓存失败不影响后端数据 */
    }
  }

  private clearSessionState(): void {
    if (typeof window === 'undefined') return;
    window.localStorage.removeItem(CURRENT_USER_KEY);
    const keepTheme = this.state.theme;
    this.currentUserRole = 'user';
    this.state = {
      ...GUEST_VIEW_STATE,
      theme: keepTheme,
      inventory: [],
      equipped: { weapon: '', armor: '', relic: '', pet: '' },
      openedChests: [],
      completedQuests: [],
      defeatedBosses: [],
      checkinDates: [],
      checkedProjects: [],
      unlockedFeatures: [],
      unlockedCosmetics: [],
      activeCosmetics: { theme: '', weather: '', cursor: '', frame: '' },
      goldHistory: [],
      likedProjects: [],
      customTitle: '',
      achievements: [],
    };
    this.syncDOM();
    window.dispatchEvent(new CustomEvent('rpg:update', { detail: this.state }));
  }

  getCurrentStorySlug(): string {
    if (typeof document === 'undefined') return '';
    const article = document.getElementById('story-article') as HTMLElement | null;
    return article?.dataset.slug || '';
  }

  /** 拉取并缓存某篇项目/文章的评论列表 */
  async loadComments(slug: string, { silent = false } = {}): Promise<ProjectComment[]> {
    if (!this.isRemote || !slug) return this.remoteComments.get(slug) || [];
    const res = await apiClient.posts.listComments(slug);
    if (res?.code === 0 && Array.isArray(res.data)) {
      this.remoteComments.set(slug, res.data);
      if (!silent) window.dispatchEvent(new CustomEvent('rpg:comments-updated', { detail: slug }));
      return res.data;
    }
    return this.remoteComments.get(slug) || [];
  }

  /** 远程模式下刷新当前账号状态（用于断线重连或异常兜底） */
  async refreshRemoteState(): Promise<void> {
    if (!this.isRemote || !apiClient.getToken()) return;
    const me = await apiClient.auth.me();
    if (me?.code === 0 && me.data) this.applyRemoteState(me.data.state, me.data.user);
  }

  /** 远程接口统一错误提示 */
  private remoteError(res: { code: number; message: string } | null, fallback = '操作失败'): void {
    if (!res) {
      this.toast('⚠️ 无法连接服务器，操作未保存，请稍后重试。', 'warn');
      return;
    }
    if (res.code === 40101) {
      this.clearSessionState();
      this.openAuthGuardModal('当前操作');
      return;
    }
    this.toast(`⚠️ ${res.message || fallback}`, 'warn');
  }

  // ---------------------------------------------------------------------------
  // 后台 CMS 数据加载
  // ---------------------------------------------------------------------------
  async loadAdminData(): Promise<void> {
    if (!this.isRemote) return;
    const [dash, users, comments, posts] = await Promise.all([
      apiClient.admin.dashboard(),
      apiClient.admin.users(),
      apiClient.admin.comments(),
      apiClient.admin.posts(),
    ]);
    if (dash?.code === 0) this.adminDashboard = dash.data;
    if (users?.code === 0) this.adminUsers = users.data;
    if (comments?.code === 0) this.adminComments = comments.data;
    if (posts?.code === 0) {
      this.adminPosts = posts.data;
      this.remotePosts = posts.data;
    }
    window.dispatchEvent(new CustomEvent('rpg:admin-data-updated'));
  }

  /** 后台管理操作：统一调用后端 PATCH /admin/users/:username 并刷新缓存 */
  async adminUpdateUser(username: string, body: Record<string, unknown>): Promise<{
    ok: boolean;
    message: string;
  }> {
    if (!this.isRemote) return { ok: false, message: '当前为本地模式' };
    const res = await apiClient.admin.updateUser(username, body);
    if (!res) return { ok: false, message: '无法连接服务器' };
    if (res.code !== 0) return { ok: false, message: res.message };
    await this.loadAdminData();
    if (res.data?.state && this.state.username === username) {
      this.applyRemoteState(res.data.state, res.data.user);
    }
    return { ok: true, message: res.message };
  }

  /**
   * 读取本地账号缓存（仅用于首屏加速）。
   * 项目已改为纯后端账号体系：前端不再预置任何演示账号 / 体验账号，
   * 玩家只能通过 /login/ 自行注册，作者账号只存在于服务端数据库中。
   */
  private ensureSeedUsers(): UserAccount[] {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(USERS_KEY);
      if (!raw) return [];
      const list = JSON.parse(raw) as UserAccount[];
      if (!Array.isArray(list)) return [];
      // 清理历史版本遗留在浏览器里的演示账号（reader01 与旧作者号的明文口令）
      const cleaned = list.filter(
        (u) =>
          u &&
          typeof u.username === 'string' &&
          u.username !== 'reader01' &&
          u.password !== 'utmotc123'
      );
      if (cleaned.length !== list.length) {
        window.localStorage.setItem(USERS_KEY, JSON.stringify(cleaned));
      }
      return cleaned;
    } catch {
      return [];
    }
  }
  getAllUsers(): UserAccount[] {
    if (this.isRemote) {
      return this.adminUsers.map((u) => ({
        username: u.username,
        displayName: u.displayName,
        email: u.email,
        password: '',
        role: u.role === 'admin' ? 'admin' : 'user',
        status: u.status === 'banned' ? 'banned' : 'active',
        createdAt: u.createdAt,
        save: {
          ...DEFAULT_STATE,
          username: u.username,
          displayName: u.displayName,
          level: u.level,
          exp: u.exp,
          gold: u.gold,
          checkinDates: u.checkinDates || [],
          checkedProjects: u.checkedProjects || [],
          unlockedFeatures: u.unlockedFeatures || [],
          unlockedCosmetics: u.unlockedCosmetics || [],
          customTitle: u.customTitle || '',
          completedQuests: u.checkedProjects || [],
        },
      }));
    }
    return this.ensureSeedUsers();
  }

  saveAllUsers(users: UserAccount[]) {
    if (this.isRemote) {
      console.warn('[rpg] 远程模式下账号数据由后端维护，saveAllUsers 已忽略');
      void users;
      return;
    }
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(USERS_KEY, JSON.stringify(users));
    } catch {}
  }

  /** 后台评论管理：远程模式返回全站评论（含已删除） */
  getAllCommentsForAdmin(): ProjectComment[] {
    if (this.isRemote && this.adminComments.length) return this.adminComments;
    return this.getProjectComments();
  }

  getSiteConfig(): SiteConfigData {
    const fallback: SiteConfigData = {
      name: site.name,
      subtitle: site.subtitle,
      author: site.author,
      role: site.role,
      location: site.location,
      github: site.github,
      tagline: site.tagline,
      description: site.description,
      bio: '我是 UTMOTC，一个喜欢把想法做成工具的人。白天写 TypeScript / React，偶尔用 Rust / Tauri 做桌面端，也会用 Java 写点自动化。GitHub 上的三个公开仓库——ANR-Studio、dsh-balance-card、LoginCCITNet——是我近几年的试验田。希望这些工具都能做到：打开就能用，关掉不打扰。',
      now: site.now.map((n) => ({ ...n })),
    };
    if (typeof window === 'undefined') return fallback;
    if (this.remoteSiteConfig) {
      return {
        ...fallback,
        ...this.remoteSiteConfig,
        now:
          Array.isArray(this.remoteSiteConfig.now) && this.remoteSiteConfig.now.length
            ? this.remoteSiteConfig.now
            : fallback.now,
      };
    }
    try {
      const raw = window.localStorage.getItem(SITE_CONFIG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return {
            ...fallback,
            ...parsed,
            now: Array.isArray(parsed.now) && parsed.now.length ? parsed.now : fallback.now,
          };
        }
      }
    } catch {}
    return fallback;
  }

  saveSiteConfig(partial: Partial<SiteConfigData>): SiteConfigData {
    const next: SiteConfigData = {
      ...this.getSiteConfig(),
      ...partial,
    };
    this.remoteSiteConfig = next;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(SITE_CONFIG_KEY, JSON.stringify(next));
      } catch {}
    }
    if (this.isRemote) {
      void apiClient.siteConfig.update(next).then((res) => {
        if (!res || res.code !== 0) {
          this.remoteError(res, '站点配置保存失败');
        }
      });
    }
    this.syncDOM();
    window.dispatchEvent(new CustomEvent('rpg:site-config-updated', { detail: next }));
    return next;
  }

  private getDeletedProjectSlugs(): string[] {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(DELETED_PROJECTS_KEY);
      if (raw) {
        const list = JSON.parse(raw);
        if (Array.isArray(list)) return list;
      }
    } catch {}
    return [];
  }

  deleteProjectBySlug(slug: string) {
    if (typeof window === 'undefined') return;
    if (this.isRemote) {
      void apiClient.admin.deletePost(slug).then(async (res) => {
        if (!res || res.code !== 0) {
          this.remoteError(res, '删除内容失败');
          return;
        }
        await this.loadAdminData();
        const postsRes = await apiClient.posts.list();
        if (postsRes?.code === 0) {
          this.remotePosts = postsRes.data;
          window.dispatchEvent(new CustomEvent('rpg:projects-updated'));
        }
        this.syncDOM();
      });
      return;
    }
    const custom = this.getCustomProjects().filter((p) => p.slug !== slug);
    try {
      window.localStorage.setItem(CUSTOM_PROJECTS_KEY, JSON.stringify(custom));
      const deleted = new Set(this.getDeletedProjectSlugs());
      deleted.add(slug);
      window.localStorage.setItem(DELETED_PROJECTS_KEY, JSON.stringify(Array.from(deleted)));
    } catch {}
    window.dispatchEvent(new CustomEvent('rpg:projects-updated'));
    this.syncDOM();
  }

  getCustomProjects(): ProjectMeta[] {
    if (typeof window === 'undefined') return [];
    if (this.isRemote && this.remotePosts) {
      const defaults = new Set(((site.defaultProjects || []) as ProjectMeta[]).map((p) => p.slug));
      return this.remotePosts
        .filter((p) => !defaults.has(p.slug))
        .map((p) => ({ ...p, isCustom: true }));
    }
    try {
      const raw = window.localStorage.getItem(CUSTOM_PROJECTS_KEY);
      if (raw) {
        const list = JSON.parse(raw);
        if (Array.isArray(list)) return list;
      }
    } catch {}
    return [];
  }

  saveCustomProjects(projects: ProjectMeta[]) {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(CUSTOM_PROJECTS_KEY, JSON.stringify(projects));
      // Un-mark any saved project slug from deleted list
      const savedSlugs = new Set(projects.map((p) => p.slug));
      const remainingDeleted = this.getDeletedProjectSlugs().filter((s) => !savedSlugs.has(s));
      window.localStorage.setItem(DELETED_PROJECTS_KEY, JSON.stringify(remainingDeleted));
    } catch {}
    window.dispatchEvent(new CustomEvent('rpg:projects-updated'));
    this.syncDOM();
  }

  getAllProjects(): ProjectMeta[] {
    if (this.isRemote && this.remotePosts && this.remotePosts.length) {
      return this.remotePosts.map((p) => ({ ...p }));
    }
    const defaults = (site.defaultProjects || []) as ProjectMeta[];
    const custom = this.getCustomProjects();
    const deleted = new Set(this.getDeletedProjectSlugs());
    // Custom projects with same slug override default, new slugs are appended
    const map = new Map<string, ProjectMeta>();
    defaults.forEach((p) => {
      if (!deleted.has(p.slug)) map.set(p.slug, { ...p });
    });
    custom.forEach((p) => {
      if (!deleted.has(p.slug)) map.set(p.slug, { ...p, isCustom: true });
    });
    return Array.from(map.values());
  }

  resolveProjectByBossOrSlug(target: string): ProjectMeta | undefined {
    const all = this.getAllProjects();
    return all.find((p) => p.slug === target || p.bossId === target || p.questId === target);
  }

  /**
   * 后端新增、但静态构建时尚未存在的项目/文章。
   * 前台仓库大厅会用它们动态生成卡片（静态页面渲染的是构建时的 Markdown 内容）。
   */
  getServerOnlyProjects(): ProjectMeta[] {
    if (!this.isRemote || !this.remotePosts) return [];
    const staticSlugs = new Set(((site.defaultProjects || []) as ProjectMeta[]).map((p) => p.slug));
    return this.remotePosts
      .filter((p) => !staticSlugs.has(p.slug))
      .map((p) => ({ ...p, isCustom: true }));
  }

  load() {
    if (typeof window === 'undefined') return;
    // Remove any legacy anonymous local save data — all progress lives strictly in user accounts!
    try {
      window.localStorage.removeItem(LEGACY_SAVE_KEY);
    } catch {}

    const savedTheme =
      window.localStorage.getItem(THEME_PREF_KEY) === 'dark' ? 'dark' : 'light';
    const users = this.ensureSeedUsers();
    const currentUsername = window.localStorage.getItem(CURRENT_USER_KEY) || '';
    const matchedUser = users.find((u) => u.username === currentUsername && u.status === 'active');

    if (matchedUser) {
      this.state = {
        ...DEFAULT_STATE,
        ...matchedUser.save,
        username: matchedUser.username,
        displayName: matchedUser.displayName,
        theme: matchedUser.save.theme || savedTheme,
        equipped: {
          ...DEFAULT_STATE.equipped,
          ...(matchedUser.save.equipped || {}),
        },
        checkinDates: Array.isArray(matchedUser.save.checkinDates) ? matchedUser.save.checkinDates : [],
        checkedProjects: Array.isArray(matchedUser.save.checkedProjects) ? matchedUser.save.checkedProjects : [],
        unlockedFeatures: Array.isArray(matchedUser.save.unlockedFeatures)
          ? matchedUser.save.unlockedFeatures
          : [],
        unlockedCosmetics: Array.isArray(matchedUser.save.unlockedCosmetics)
          ? matchedUser.save.unlockedCosmetics
          : [],
        activeCosmetics: {
          ...DEFAULT_STATE.activeCosmetics,
          ...(matchedUser.save.activeCosmetics || {}),
        },
        goldHistory: Array.isArray(matchedUser.save.goldHistory)
          ? matchedUser.save.goldHistory
          : [
              {
                id: 'gh-init',
                amount: matchedUser.save.gold || 100,
                reason: '账号现有金币余额',
                time: matchedUser.createdAt || formatLocalYMD(),
              },
            ],
        likedProjects: Array.isArray(matchedUser.save.likedProjects)
          ? matchedUser.save.likedProjects
          : [],
        customTitle: matchedUser.save.customTitle || '',
      };
      return;
    }

    // Not logged in -> clean read-only Guest View State (zero local save data!)
    this.state = {
      ...GUEST_VIEW_STATE,
      theme: savedTheme,
      inventory: [],
      equipped: { weapon: '', armor: '', relic: '', pet: '' },
      openedChests: [],
      completedQuests: [],
      defeatedBosses: [],
      checkinDates: [],
      checkedProjects: [],
      unlockedFeatures: [],
      unlockedCosmetics: [],
      activeCosmetics: { theme: '', weather: '', cursor: '', frame: '' },
      goldHistory: [],
      likedProjects: [],
      customTitle: '',
      achievements: [],
    };
  }

  save() {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(THEME_PREF_KEY, this.state.theme);
      if (this.isLoggedIn()) {
        if (this.isRemote) {
          this.cacheRemoteSession();
        } else {
          const users = this.ensureSeedUsers();
          const idx = users.findIndex((u) => u.username === this.state.username);
          if (idx !== -1) {
            users[idx]!.save = { ...this.state };
            window.localStorage.setItem(USERS_KEY, JSON.stringify(users));
          }
        }
      }
    } catch {}
    this.syncDOM();
    window.dispatchEvent(new CustomEvent('rpg:update', { detail: this.state }));
  }

  // ============================================================================
  // USER AUTHENTICATION & PIXEL LOGIN PROMPT GUARD
  // ============================================================================
  isLoggedIn(): boolean {
    return Boolean(this.state.username && this.state.username !== 'guest');
  }

  /**
   * Checks whether a user account is logged in.
   * When not logged in, pops up the 16-bit Pixel Login Guard Modal keeping the user on the current page.
   */
  requireAuth(actionLabel = '此功能'): boolean {
    if (this.isLoggedIn()) return true;
    sfx.cancel();
    this.openAuthGuardModal(actionLabel);
    return false;
  }

  openAuthGuardModal(actionLabel = '此操作') {
    if (typeof document === 'undefined') return;
    let modal = document.getElementById('auth-guard-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'auth-guard-modal';
      modal.className = 'auth-guard-modal';
      modal.innerHTML = `
        <div class="auth-guard-window auth-guard-window--compact panel">
          <div class="battle-header">
            <span class="battle-badge">🔒 请先登录账号</span>
            <button type="button" class="battle-close js-auth-guard-close" aria-label="关闭提示">✕</button>
          </div>
          <p class="auth-guard-simple-text" id="auth-guard-action-tag">
            该功能需登录账号后使用，所有数据均保存在你的个人账号中。
          </p>
          <div class="auth-guard-foot">
            <button type="button" class="btn btn-small js-auth-guard-close">继续浏览</button>
            <a href="/login/" class="btn btn-small btn--gold" id="auth-guard-login-link">🔑 去登录 / 注册 →</a>
          </div>
        </div>
      `;
      document.body.appendChild(modal);

      modal.querySelectorAll('.js-auth-guard-close').forEach((btn) => {
        btn.addEventListener('click', () => {
          sfx.cancel();
          modal!.hidden = true;
        });
      });
      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
          sfx.cancel();
          modal!.hidden = true;
        }
      });
    }

    const actionTag = modal.querySelector('#auth-guard-action-tag');
    if (actionTag) {
      actionTag.textContent = `「${actionLabel}」需登录账号后使用，所有进度与功能权限均保存在你的个人账号中。`;
    }

    const loginLink = modal.querySelector<HTMLAnchorElement>('#auth-guard-login-link');
    if (loginLink && typeof window !== 'undefined') {
      const currentPath = window.location.pathname + window.location.search;
      loginLink.href = `/login/?redirect=${encodeURIComponent(currentPath)}`;
    }

    modal.hidden = false;
  }

  async login(usernameInput: string, passwordInput: string): Promise<{ ok: boolean; msg: string }> {
    if (this.isRemote) {
      const username = usernameInput.trim().toLowerCase();
      if (!username || !passwordInput) {
        return { ok: false, msg: '请输入账号与密码！' };
      }
      const res = await apiClient.auth.login(username, passwordInput);
      if (!res) {
        return { ok: false, msg: '无法连接服务器，请稍后重试！' };
      }
      if (res.code !== 0) {
        sfx.cancel();
        return { ok: false, msg: res.message || '登录失败，请检查账号与密码' };
      }
      apiClient.setToken(res.data.token);
      this.applyRemoteState(res.data.state, res.data.user);
      sfx.levelUp();
      this.toast(`🎉 欢迎回来，${res.data.user.displayName}！云端存档与功能权限已同步。`, 'ach');
      return { ok: true, msg: '登录成功！' };
    }

    const username = usernameInput.trim().toLowerCase();
    const users = this.ensureSeedUsers();
    const user = users.find(
      (u) => u.username.toLowerCase() === username || u.email.toLowerCase() === username
    );
    if (!user) {
      return { ok: false, msg: '账号不存在，请检查用户名或先注册新账号！' };
    }
    if (user.status === 'banned') {
      return { ok: false, msg: '该账号已被管理员冻结，请联系站点管理员。' };
    }
    if (user.password !== passwordInput) {
      return { ok: false, msg: '密码不正确，请重新输入！' };
    }

    window.localStorage.setItem(CURRENT_USER_KEY, user.username);
    this.currentUserRole = user.role === 'admin' ? 'admin' : 'user';
    this.accountInfo = {
      username: user.username,
      displayName: user.displayName,
      email: user.email,
      role: this.currentUserRole,
      createdAt: user.createdAt,
    };
    this.state = {
      ...DEFAULT_STATE,
      ...user.save,
      username: user.username,
      displayName: user.displayName,
      unlockedFeatures: Array.isArray(user.save.unlockedFeatures) ? user.save.unlockedFeatures : [],
      unlockedCosmetics: Array.isArray(user.save.unlockedCosmetics) ? user.save.unlockedCosmetics : [],
      activeCosmetics: {
        ...DEFAULT_STATE.activeCosmetics,
        ...(user.save.activeCosmetics || {}),
      },
      goldHistory: Array.isArray(user.save.goldHistory)
        ? user.save.goldHistory
        : [{ id: 'gh-init', amount: user.save.gold || 100, reason: '账号初始金币', time: user.createdAt }],
      likedProjects: Array.isArray(user.save.likedProjects) ? user.save.likedProjects : [],
      customTitle: user.save.customTitle || '',
    };
    this.save();
    sfx.levelUp();
    this.toast(`🎉 欢迎回来，${user.displayName}！你的账号存档与功能权限已同步。`, 'ach');
    return { ok: true, msg: '登录成功！' };
  }

  /**
   * 后台管理终端专用登录：只接受管理员账号。
   * 远程模式下先校验角色再持久化 Token，普通账号登录失败时不会踢掉当前前台的正常会话。
   */
  async loginAdmin(
    usernameInput: string,
    passwordInput: string
  ): Promise<{ ok: boolean; msg: string }> {
    const username = usernameInput.trim().toLowerCase();
    if (!username || !passwordInput) {
      return { ok: false, msg: '请输入管理员账号与密码！' };
    }

    if (this.isRemote) {
      const res = await apiClient.auth.login(username, passwordInput);
      if (!res) return { ok: false, msg: '无法连接服务器，请稍后重试！' };
      if (res.code !== 0) return { ok: false, msg: res.message || '登录失败，请检查账号与密码' };
      if (res.data.user.role !== 'admin') {
        return { ok: false, msg: '该账号不是管理员，请使用管理员账号登录后台。' };
      }
      apiClient.setToken(res.data.token);
      this.applyRemoteState(res.data.state, res.data.user);
      sfx.levelUp();
      return { ok: true, msg: '管理员身份验证通过！' };
    }

    const res = await this.login(username, passwordInput);
    if (!res.ok) return res;
    if (this.currentUserRole !== 'admin') {
      this.logout();
      return { ok: false, msg: '该账号不是管理员，请使用管理员账号登录后台。' };
    }
    return res;
  }

  /** 个人资料页：修改登录密码（校验原密码，成功后刷新 Token） */
  async changePassword(
    oldPassword: string,
    newPassword: string
  ): Promise<{ ok: boolean; msg: string }> {
    if (!this.isLoggedIn()) return { ok: false, msg: '请先登录账号' };
    if (!oldPassword) return { ok: false, msg: '请输入原密码' };
    if (newPassword.length < 6) return { ok: false, msg: '新密码长度至少需要 6 位' };
    if (newPassword === oldPassword) return { ok: false, msg: '新密码不能与原密码相同' };

    if (!this.isRemote) {
      return { ok: false, msg: '当前为本地预览模式，修改密码需要在已连接后端的账号下进行' };
    }

    const res = await apiClient.account.changePassword(oldPassword, newPassword);
    if (!res) return { ok: false, msg: '无法连接服务器，请稍后重试' };
    if (res.code !== 0) return { ok: false, msg: res.message || '密码修改失败' };
    if (res.data?.token) apiClient.setToken(res.data.token);
    return { ok: true, msg: res.message || '密码修改成功' };
  }

  async register(
    usernameInput: string,
    displayNameInput: string,
    emailInput: string,
    passwordInput: string
  ): Promise<{ ok: boolean; msg: string }> {
    const username = usernameInput.trim().toLowerCase();
    const displayName = (displayNameInput || usernameInput).trim();
    const email = emailInput.trim();
    if (!/^[a-z0-9_-]{3,20}$/.test(username)) {
      return { ok: false, msg: '用户名需为 3~20 位字母、数字或下划线！' };
    }
    if (passwordInput.length < 6) {
      return { ok: false, msg: '密码长度至少需要 6 位！' };
    }
    if (this.isRemote) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        return { ok: false, msg: '请输入正确的邮箱地址！' };
      }
      const res = await apiClient.auth.register({ username, displayName, email, password: passwordInput });
      if (!res) return { ok: false, msg: '无法连接服务器，请稍后重试！' };
      if (res.code !== 0) {
        sfx.cancel();
        return { ok: false, msg: res.message || '注册失败' };
      }
      apiClient.setToken(res.data.token);
      this.applyRemoteState(res.data.state, res.data.user);
      sfx.levelUp();
      this.toast(
        `✨ 注册成功！欢迎加入开源谷，${displayName}（获赠 ${res.data.state.gold} 初始金币）！`,
        'ach'
      );
      return { ok: true, msg: '注册并登录成功！' };
    }

    return this.registerLocal(username, displayName, email, passwordInput);
  }

  private registerLocal(
    username: string,
    displayName: string,
    email: string,
    passwordInput: string
  ): { ok: boolean; msg: string } {
    if (typeof window === 'undefined') {
      return { ok: false, msg: '当前环境不支持注册' };
    }
    const users = this.ensureSeedUsers();
    if (users.some((u) => u.username.toLowerCase() === username)) {
      return { ok: false, msg: '该用户名已被注册，请换一个！' };
    }

    const newSave: SaveState = {
      ...DEFAULT_STATE,
      username,
      displayName,
      theme: this.state.theme,
      gold: 100,
      unlockedFeatures: [],
      unlockedCosmetics: [],
      activeCosmetics: { theme: '', weather: '', cursor: '', frame: '' },
      goldHistory: [
        {
          id: `gh-${Date.now()}`,
          amount: 100,
          reason: '注册新通行证获赠初始金币',
          time: formatLocalYMD(),
        },
      ],
      likedProjects: [],
      customTitle: '',
    };

    const newUser: UserAccount = {
      username,
      displayName,
      email: email || `${username}@pixel.local`,
      password: passwordInput,
      role: 'user',
      status: 'active',
      createdAt: formatLocalYMD(),
      save: newSave,
    };

    users.push(newUser);
    this.saveAllUsers(users);
    window.localStorage.setItem(CURRENT_USER_KEY, newUser.username);
    this.state = { ...newSave };
    this.save();
    sfx.levelUp();
    this.toast(`✨ 注册成功！欢迎加入开源谷，${displayName}（获赠 100 初始金币，可解锁网站功能）！`, 'ach');
    return { ok: true, msg: '注册并登录成功！' };
  }

  logout() {
    if (typeof window === 'undefined') return;
    if (this.isRemote) {
      apiClient.setToken('');
      this.clearSessionState();
      sfx.cancel();
      this.toast('已退出账号（云端存档保留在服务器），当前为未登录浏览模式。', 'warn');
      return;
    }
    window.localStorage.removeItem(CURRENT_USER_KEY);
    window.localStorage.removeItem(LEGACY_SAVE_KEY);
    const keepTheme = this.state.theme;
    this.state = {
      ...GUEST_VIEW_STATE,
      theme: keepTheme,
      inventory: [],
      equipped: { weapon: '', armor: '', relic: '', pet: '' },
      openedChests: [],
      completedQuests: [],
      defeatedBosses: [],
      checkinDates: [],
      checkedProjects: [],
      unlockedFeatures: [],
      likedProjects: [],
      customTitle: '',
      achievements: [],
    };
    this.syncDOM();
    window.dispatchEvent(new CustomEvent('rpg:update', { detail: this.state }));
    sfx.cancel();
    this.toast('已退出账号，当前为未登录浏览模式（所有操作需登录账号）。', 'warn');
  }

  // ============================================================================
  // GOLD WEBSITE FEATURE UNLOCK SYSTEM (阶梯权限树：点赞 / 评论 / 补签 / 炫彩头衔)
  // ============================================================================
  hasFeature(featureId: SiteFeatureDef['id']): boolean {
    if (!this.isLoggedIn()) return false;
    return Array.isArray(this.state.unlockedFeatures) && this.state.unlockedFeatures.includes(featureId);
  }

  async unlockFeature(featureId: SiteFeatureDef['id']): Promise<boolean> {
    const feat = SITE_FEATURES.find((f) => f.id === featureId);
    if (!feat) return false;
    if (!this.requireAuth(`解锁网站功能：${feat.name}`)) return false;

    if (this.hasFeature(featureId)) {
      sfx.blip();
      this.toast(`✓ 你已永久解锁【${feat.name}】！`, 'ach');
      return true;
    }

    if (this.state.gold < feat.price) {
      sfx.cancel();
      this.toast(
        `🪙 金币不足！解锁【${feat.name}】需 ${feat.price} 金币（当前持有 ${this.state.gold} 金币）。快去每日签到、项目打卡或开宝箱赚金币吧！`,
        'warn'
      );
      return false;
    }

    if (this.isRemote) {
      const res = await apiClient.shop.unlockFeature(featureId);
      if (!res || res.code !== 0) {
        this.remoteError(res, '解锁功能失败');
        sfx.cancel();
        return false;
      }
      this.applyRemoteState(res.data.state);
      sfx.levelUp();
      this.toast(`🔓 解锁成功！消耗 ${feat.price} 金币永久开启【${feat.name}】！`, 'ach');
      return true;
    }

    this.state.gold -= feat.price;
    this.recordGoldLog(-feat.price, `解锁网站功能：${feat.name}`);
    if (!Array.isArray(this.state.unlockedFeatures)) {
      this.state.unlockedFeatures = [];
    }
    this.state.unlockedFeatures.push(featureId);

    if (featureId === 'title-badge' && !this.state.customTitle) {
      this.state.customTitle = '💎 开源赞助人';
    }

    sfx.levelUp();
    this.gainExp(25, `解锁网站功能【${feat.name}】`);
    this.save();
    this.toast(`🔓 解锁成功！消耗 ${feat.price} 金币永久开启【${feat.name}】！`, 'ach');
    window.dispatchEvent(new CustomEvent('rpg:features-updated', { detail: featureId }));
    window.dispatchEvent(new CustomEvent('rpg:checkin-updated'));
    return true;
  }

  // ============================================================================
  // UI & THEME COSMETIC PROPS UNLOCK & TOGGLE (商铺右侧：主题配色 / 背景粒子 / 鼠标皮肤 / 皇冠头像框)
  // ============================================================================
  hasCosmetic(propId: string): boolean {
    if (!this.isLoggedIn()) return false;
    return Array.isArray(this.state.unlockedCosmetics) && this.state.unlockedCosmetics.includes(propId);
  }

  isCosmeticActive(propId: string): boolean {
    if (!this.isLoggedIn() || !this.state.activeCosmetics) return false;
    const prop = UI_THEME_PROPS.find((p) => p.id === propId);
    if (!prop) return false;
    return this.state.activeCosmetics[prop.category] === propId;
  }

  async unlockOrToggleCosmetic(propId: string): Promise<boolean> {
    const prop = UI_THEME_PROPS.find((p) => p.id === propId);
    if (!prop) return false;
    if (!this.requireAuth(`解锁或启用主题道具：${prop.name}`)) return false;

    if (!Array.isArray(this.state.unlockedCosmetics)) {
      this.state.unlockedCosmetics = [];
    }
    if (!this.state.activeCosmetics) {
      this.state.activeCosmetics = { theme: '', weather: '', cursor: '', frame: '' };
    }

    if (this.isRemote) {
      if (!this.hasCosmetic(propId) && this.state.gold < prop.price) {
        sfx.cancel();
        this.toast(
          `🪙 金币不足！解锁【${prop.name}】需 ${prop.price} 金币（当前持有 ${this.state.gold} 金币）。`,
          'warn'
        );
        return false;
      }
      const res = await apiClient.shop.toggleCosmetic(propId);
      if (!res || res.code !== 0) {
        this.remoteError(res, '主题道具操作失败');
        sfx.cancel();
        return false;
      }
      this.applyRemoteState(res.data.state);
      if (res.data.unlocked) {
        sfx.levelUp();
        this.toast(`🎨 解锁并启用成功！【${prop.name}】已生效！`, 'ach');
      } else if (res.data.active) {
        sfx.confirm();
        this.toast(`✨ 已启用【${prop.name}】效果！`, 'ach');
      } else {
        sfx.blip();
        this.toast(`已关闭【${prop.name}】效果`, 'warn');
      }
      window.dispatchEvent(new CustomEvent('rpg:features-updated', { detail: propId }));
      return true;
    }

    // 1. If already unlocked -> Toggle ON / OFF directly in place!
    if (this.hasCosmetic(propId)) {
      const currentlyOn = this.state.activeCosmetics[prop.category] === propId;
      this.state.activeCosmetics[prop.category] = currentlyOn ? '' : propId;
      sfx.confirm();
      this.save();
      this.toast(
        currentlyOn
          ? `已关闭【${prop.name}】效果`
          : `✨ 已启用【${prop.name}】效果！`,
        currentlyOn ? 'warn' : 'ach'
      );
      window.dispatchEvent(new CustomEvent('rpg:features-updated', { detail: propId }));
      return true;
    }

    // 2. Not unlocked yet -> Purchase with Gold & Immediately Activate!
    if (this.state.gold < prop.price) {
      sfx.cancel();
      this.toast(
        `🪙 金币不足！解锁【${prop.name}】需 ${prop.price} 金币（当前持有 ${this.state.gold} 金币）。`,
        'warn'
      );
      return false;
    }

    this.state.gold -= prop.price;
    this.recordGoldLog(-prop.price, `解锁主题道具：${prop.name}`);
    this.state.unlockedCosmetics.push(propId);
    this.state.activeCosmetics[prop.category] = propId;

    sfx.levelUp();
    this.gainExp(20, `解锁主题道具【${prop.name}】`);
    this.save();
    this.toast(`🎨 解锁并启用成功！【${prop.name}】已生效！`, 'ach');
    window.dispatchEvent(new CustomEvent('rpg:features-updated', { detail: propId }));
    return true;
  }

  recordGoldLog(amount: number, reason: string) {
    if (!Array.isArray(this.state.goldHistory)) {
      this.state.goldHistory = [];
    }
    const now = new Date();
    const timeStr = `${formatLocalYMD(now)} ${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;
    this.state.goldHistory.unshift({
      id: `gh-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      amount,
      reason: reason || (amount >= 0 ? '获得金币' : '消耗金币'),
      time: timeStr,
    });
    if (this.state.goldHistory.length > 20) {
      this.state.goldHistory = this.state.goldHistory.slice(0, 20);
    }
  }

  async selectTitle(titleStr: string): Promise<boolean> {
    if (!this.requireAuth('佩戴账号专属炫彩头衔')) return false;
    if (!this.hasFeature('title-badge')) {
      sfx.cancel();
      this.toast('🔒 请先消耗 60 金币解锁【🎨 账号专属炫彩头衔铭牌】权限！', 'warn');
      return false;
    }

    if (this.isRemote) {
      const res = await apiClient.shop.selectTitle(titleStr);
      if (!res || res.code !== 0) {
        this.remoteError(res, '头衔佩戴失败');
        sfx.cancel();
        return false;
      }
      this.state.customTitle = res.data.customTitle || '';
      this.save();
      sfx.confirm();
      this.toast(
        titleStr ? `🎨 已佩戴专属头衔：【${titleStr}】！` : '已隐藏专属头衔展示',
        'ach'
      );
      window.dispatchEvent(new CustomEvent('rpg:features-updated'));
      return true;
    }

    this.state.customTitle = titleStr;
    this.save();
    sfx.confirm();
    this.toast(
      titleStr ? `🎨 已佩戴专属头衔：【${titleStr}】！` : '已隐藏专属头衔展示',
      'ach'
    );
    window.dispatchEvent(new CustomEvent('rpg:features-updated'));
    return true;
  }

  // ============================================================================
  // PROJECT LIKES & POPULARITY LEADERBOARD (需解锁 like-feature)
  // ============================================================================
  private ensureProjectLikesMap(): Record<string, number> {
    if (typeof window === 'undefined') {
      return { 'anr-studio': 42, 'dsh-balance-card': 29, loginccitnet: 35 };
    }
    try {
      const raw = window.localStorage.getItem(PROJECT_LIKES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {}
    const seeded: Record<string, number> = {
      'anr-studio': 42,
      'dsh-balance-card': 29,
      loginccitnet: 35,
    };
    try {
      window.localStorage.setItem(PROJECT_LIKES_KEY, JSON.stringify(seeded));
    } catch {}
    return seeded;
  }

  getProjectLikes(slug: string): number {
    if (this.isRemote && this.remoteLikes) {
      return this.remoteLikes[slug] ?? 0;
    }
    const map = this.ensureProjectLikesMap();
    return map[slug] ?? 18;
  }

  hasLikedProject(slug: string): boolean {
    if (!this.isLoggedIn()) return false;
    return Array.isArray(this.state.likedProjects) && this.state.likedProjects.includes(slug);
  }

  async likeProject(slug: string): Promise<boolean> {
    if (!this.requireAuth('为开源仓库项目点赞')) return false;
    if (!this.hasFeature('like-feature')) {
      sfx.cancel();
      this.toast('🔒 项目点赞功能尚未解锁！请先消耗 30 金币永久解锁【👍 项目点赞权限】。', 'warn');
      return false;
    }

    if (this.isRemote) {
      const res = await apiClient.posts.like(slug);
      if (!res || res.code !== 0) {
        this.remoteError(res, '点赞失败');
        sfx.cancel();
        return false;
      }
      const { liked, count } = res.data;
      if (this.remoteLikes) this.remoteLikes[slug] = count;
      this.state.likedProjects = Array.isArray(this.state.likedProjects)
        ? this.state.likedProjects.filter((s) => s !== slug)
        : [];
      if (liked) this.state.likedProjects.push(slug);
      if (liked) {
        sfx.coin();
        void this.refreshRemoteState();
        this.toast(`❤️ 点赞成功！该项目热度升至 ${count}，获得 +15 经验！`, 'ach');
      } else {
        sfx.blip();
        this.toast(`已取消点赞，该项目热度回到 ${count}。`, 'warn');
      }
      this.syncDOM();
      window.dispatchEvent(new CustomEvent('rpg:likes-updated', { detail: slug }));
      return true;
    }

    if (!Array.isArray(this.state.likedProjects)) {
      this.state.likedProjects = [];
    }
    if (this.state.likedProjects.includes(slug)) {
      sfx.blip();
      this.toast('❤️ 你已经为该开源仓库点过赞啦！感谢你的支持！', 'ach');
      return false;
    }

    this.state.likedProjects.push(slug);
    const map = this.ensureProjectLikesMap();
    map[slug] = (map[slug] ?? 18) + 1;
    try {
      window.localStorage.setItem(PROJECT_LIKES_KEY, JSON.stringify(map));
    } catch {}

    sfx.coin();
    this.gainExp(15, '为开源项目点赞助威');
    this.save();
    this.toast(`❤️ 点赞成功！该项目热度升至 ${map[slug]}，获得 +15 经验！`, 'ach');
    window.dispatchEvent(new CustomEvent('rpg:likes-updated', { detail: slug }));
    return true;
  }

  // ============================================================================
  // PROJECT PIXEL COMMENTS / MESSAGE BOARD (需解锁 comment-feature)
  // ============================================================================
  private ensureProjectComments(): ProjectComment[] {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(PROJECT_COMMENTS_KEY);
      if (raw) {
        const list = JSON.parse(raw);
        if (Array.isArray(list)) return list;
      }
    } catch {}

    const seeded: ProjectComment[] = [
      {
        id: 'cmt-1',
        projectSlug: 'anr-studio',
        username: 'Utmotc',
        displayName: 'Utmotc',
        userTitle: '🧙‍♂️ 代码炼金术师',
        moodTag: '🔥 硬核实用',
        content: '把命令行安装器重做成 Tauri 2 + React 状态表后，排查画质预设和替换文件一目了然。欢迎大家体验反馈！',
        createdAt: '2026-11-20 21:15',
      },

      {
        id: 'cmt-3',
        projectSlug: 'loginccitnet',
        username: 'Utmotc',
        displayName: 'Utmotc',
        userTitle: '🧙‍♂️ 代码炼金术师',
        moodTag: '💡 思路清奇',
        content: '开机静默自动登录校园网的小工具，省去每天弹网页输账号的烦恼。',
        createdAt: '2026-11-23 09:40',
      },
    ];
    try {
      window.localStorage.setItem(PROJECT_COMMENTS_KEY, JSON.stringify(seeded));
    } catch {}
    return seeded;
  }

  getProjectComments(projectSlug?: string): ProjectComment[] {
    if (this.isRemote) {
      if (!projectSlug) {
        if (this.adminComments.length) return this.adminComments;
        return Array.from(this.remoteComments.values()).flat();
      }
      return this.remoteComments.get(projectSlug) || [];
    }
    const all = this.ensureProjectComments();
    if (!projectSlug) return all;
    return all.filter((c) => c.projectSlug === projectSlug);
  }

  async addProjectComment(
    projectSlug: string,
    contentInput: string,
    moodTag = '🔥 硬核实用'
  ): Promise<{ ok: boolean; msg: string }> {
    if (!this.requireAuth('在仓库章节发表像素评论')) {
      return { ok: false, msg: '请先登录账号后再发表评论！' };
    }
    if (!this.hasFeature('comment-feature')) {
      sfx.cancel();
      this.toast('🔒 请先消耗 50 金币永久解锁【💬 项目评论与像素留言板权限】！', 'warn');
      return { ok: false, msg: '尚未解锁项目评论权限' };
    }
    const content = contentInput.trim();
    if (!content) {
      return { ok: false, msg: '请输入评论内容！' };
    }
    if (content.length > 300) {
      return { ok: false, msg: '评论内容请控制在 300 字以内！' };
    }

    if (this.isRemote) {
      const res = await apiClient.posts.addComment(projectSlug, content, moodTag);
      if (!res || res.code !== 0) {
        this.remoteError(res, '评论发表失败');
        sfx.cancel();
        return { ok: false, msg: res?.message || '评论发表失败' };
      }
      const list = this.remoteComments.get(projectSlug) || [];
      this.remoteComments.set(projectSlug, [res.data, ...list]);
      sfx.confirm();
      this.toast('💬 像素评论发表成功！获得 +20 经验！', 'ach');
      window.dispatchEvent(new CustomEvent('rpg:comments-updated', { detail: projectSlug }));
      void this.refreshRemoteState();
      return { ok: true, msg: '评论发表成功！' };
    }

    const now = new Date();
    const timeStr = `${formatLocalYMD(now)} ${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;
    const newComment: ProjectComment = {
      id: `cmt-${Date.now()}`,
      projectSlug,
      username: this.state.username,
      displayName: this.state.displayName,
      userTitle:
        this.state.customTitle || `等级 ${String(this.state.level).padStart(2, '0')} 探索者`,
      moodTag,
      content,
      createdAt: timeStr,
    };

    const all = this.ensureProjectComments();
    all.unshift(newComment);
    try {
      window.localStorage.setItem(PROJECT_COMMENTS_KEY, JSON.stringify(all));
    } catch {}

    sfx.confirm();
    this.gainExp(20, '发表项目技术评论');
    this.save();
    this.toast('💬 像素评论发表成功！获得 +20 经验！', 'ach');
    window.dispatchEvent(new CustomEvent('rpg:comments-updated', { detail: projectSlug }));
    return { ok: true, msg: '评论发表成功！' };
  }

  async deleteProjectComment(commentId: string): Promise<boolean> {
    if (this.isRemote) {
      const res = await apiClient.posts.deleteComment(commentId);
      if (!res || res.code !== 0) {
        this.remoteError(res, '删除评论失败');
        return false;
      }
      for (const [slug, list] of this.remoteComments) {
        this.remoteComments.set(
          slug,
          list.filter((c) => c.id !== commentId)
        );
      }
      sfx.cancel();
      this.toast('🗑️ 已删除该条评论', 'warn');
      window.dispatchEvent(new CustomEvent('rpg:comments-updated'));
      return true;
    }
    const all = this.ensureProjectComments();
    const idx = all.findIndex((c) => c.id === commentId);
    if (idx === -1) return false;
    all.splice(idx, 1);
    try {
      window.localStorage.setItem(PROJECT_COMMENTS_KEY, JSON.stringify(all));
    } catch {}
    sfx.cancel();
    this.toast('🗑️ 已删除该条评论', 'warn');
    window.dispatchEvent(new CustomEvent('rpg:comments-updated'));
    return true;
  }

  // ============================================================================
  // DAILY CHECK-IN (每日签到 - 每天限 1 次) & MAKEUP CHECK-IN (漏签补签) & PROJECT CHECK-IN
  // ============================================================================
  getTodayStr(): string {
    return formatLocalYMD();
  }

  hasCheckedInToday(): boolean {
    if (!this.isLoggedIn()) return false;
    return this.state.checkinDates.includes(this.getTodayStr());
  }

  getCheckInStreak(): number {
    if (!this.isLoggedIn()) return 0;
    const dates = new Set(this.state.checkinDates);
    if (dates.size === 0) return 0;
    let streak = 0;
    const cursor = new Date();
    if (!dates.has(formatLocalYMD(cursor))) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (dates.has(formatLocalYMD(cursor))) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  }

  async completeDailyCheckIn(source = '每日签到'): Promise<boolean> {
    if (!this.requireAuth('每日签到打卡')) return false;
    const today = this.getTodayStr();
    if (this.state.checkinDates.includes(today)) {
      sfx.blip();
      this.toast('📅 今日已完成每日签到（每天仅限 1 次）！明天再来打卡吧～', 'warn');
      return false;
    }

    if (this.isRemote) {
      const res = await apiClient.checkins.dailyCheckIn(source);
      if (!res || res.code !== 0) {
        this.remoteError(res, '签到失败');
        sfx.cancel();
        return false;
      }
      this.applyRemoteState(res.data.state);
      sfx.coin();
      sfx.levelUp();
      this.toast(
        `📅 今日签到成功！+${res.data.expEarned} 经验 / +${res.data.goldEarned} 金币（连续 ${res.data.streak} 天）`,
        'gold'
      );
      window.dispatchEvent(new CustomEvent('rpg:checkin-updated'));
      return true;
    }

    this.state.checkinDates.push(today);
    const streak = this.getCheckInStreak();
    const bonusGold = Math.min(30, streak * 5);
    this.gainGold(30 + bonusGold, `${source}（连续 ${streak} 天）`);
    this.gainExp(60, `${source}打卡成功`);
    this.save();
    window.dispatchEvent(new CustomEvent('rpg:checkin-updated'));
    return true;
  }

  async makeupCheckIn(ymd: string): Promise<boolean> {
    if (!this.requireAuth('签到日历漏签补签')) return false;
    if (!this.hasFeature('makeup-checkin')) {
      sfx.cancel();
      this.toast('🔒 请先消耗 40 金币永久解锁【📅 签到日历漏签补签特权】！', 'warn');
      return false;
    }
    if (this.state.checkinDates.includes(ymd)) {
      this.toast(`${ymd} 已经签过到啦！`, 'warn');
      return false;
    }

    if (this.isRemote) {
      const cost = 15;
      if (this.state.gold < cost) {
        sfx.cancel();
        this.toast(`🪙 补签需要消耗 ${cost} 金币（当前持有 ${this.state.gold} 金币）！`, 'warn');
        return false;
      }
      const res = await apiClient.checkins.makeupCheckIn(ymd);
      if (!res || res.code !== 0) {
        this.remoteError(res, '补签失败');
        sfx.cancel();
        return false;
      }
      this.applyRemoteState(res.data.state);
      sfx.coin();
      this.toast(`📅 补签成功！已补齐 ${ymd} 的签到记录（-15 金币 / +40 经验）！`, 'ach');
      window.dispatchEvent(new CustomEvent('rpg:checkin-updated'));
      return true;
    }

    const cost = 15;
    if (this.state.gold < cost) {
      sfx.cancel();
      this.toast(`🪙 补签需要消耗 ${cost} 金币（当前持有 ${this.state.gold} 金币）！`, 'warn');
      return false;
    }
    this.state.gold -= cost;
    this.recordGoldLog(-cost, `补签日历：${ymd}`);
    this.state.checkinDates.push(ymd);
    this.state.checkinDates.sort();
    sfx.coin();
    this.gainExp(40, `补签 ${ymd} 打卡`);
    this.save();
    this.toast(`📅 补签成功！已补齐 ${ymd} 的签到记录（-15 金币 / +40 经验）！`, 'ach');
    window.dispatchEvent(new CustomEvent('rpg:checkin-updated'));
    return true;
  }

  hasCheckedProject(slugOrBossId: string): boolean {
    if (!this.isLoggedIn()) return false;
    const proj = this.resolveProjectByBossOrSlug(slugOrBossId);
    const key = proj ? proj.slug : slugOrBossId;
    return this.state.checkedProjects.includes(key);
  }

  async completeProjectCheckIn(
    slugOrBossId: string,
    mode: 'direct' | 'boss_battle' = 'direct'
  ): Promise<boolean> {
    if (!this.requireAuth('开源仓库项目打卡')) return false;
    const proj = this.resolveProjectByBossOrSlug(slugOrBossId);
    const key = proj ? proj.slug : slugOrBossId;
    if (this.state.checkedProjects.includes(key)) {
      sfx.blip();
      this.toast('✓ 该仓库项目你已完成永久打卡（每账号限 1 次）！等作者发布新项目再来打卡吧～', 'warn');
      return false;
    }

    if (this.isRemote) {
      const res = await apiClient.checkins.projectCheckIn(key, mode);
      if (!res || res.code !== 0) {
        this.remoteError(res, '项目打卡失败');
        sfx.cancel();
        return false;
      }
      this.applyRemoteState(res.data.state);
      sfx.chest();
      sfx.levelUp();
      this.toast(
        `🎉 项目永久打卡完成！+${res.data.expEarned} 经验 / +${res.data.goldEarned} 金币 / 信物【${res.data.dropItemName}】`,
        'ach'
      );
      window.dispatchEvent(new CustomEvent('rpg:checkin-updated'));
      window.dispatchEvent(new CustomEvent('rpg:boss-defeated', { detail: key }));
      return true;
    }

    this.state.checkedProjects.push(key);
    if (!this.state.completedQuests.includes(key)) {
      this.state.completedQuests.push(key);
    }
    if (proj) {
      if (!this.state.defeatedBosses.includes(proj.bossId)) {
        this.state.defeatedBosses.push(proj.bossId);
      }
      if (proj.dropItem) this.addItem(proj.dropItem);
      this.gainGold(proj.goldReward, `项目打卡：${proj.title.split('：')[0]}`);
      this.gainExp(proj.expReward, `项目打卡：${proj.title.split('：')[0]}`);
    } else {
      this.gainGold(50, '完成仓库项目打卡');
      this.gainExp(120, '完成仓库项目打卡');
    }
    this.save();
    window.dispatchEvent(new CustomEvent('rpg:checkin-updated'));
    return true;
  }

  openCheckInModal(toggle = false) {
    if (typeof document === 'undefined') return;
    const modal = document.getElementById('checkin-modal');
    if (!modal) return;
    if (toggle && !modal.hidden) {
      this.closeCheckInModal();
      return;
    }
    if (!this.requireAuth('每日签到与项目打卡面板')) return;
    this.closeShopModal(false);
    this.closeGoldLogPopover(false);
    sfx.confirm();
    modal.hidden = false;
    const btn = document.getElementById('hud-btn-checkin');
    if (btn) {
      btn.classList.add('is-expanded');
      btn.setAttribute('aria-expanded', 'true');
    }
    window.dispatchEvent(new CustomEvent('rpg:checkin-open'));
  }

  closeCheckInModal(playSound = true) {
    if (typeof document === 'undefined') return;
    const modal = document.getElementById('checkin-modal');
    if (modal && !modal.hidden) {
      if (playSound) sfx.cancel();
      modal.hidden = true;
    }
    const btn = document.getElementById('hud-btn-checkin');
    if (btn) {
      btn.classList.remove('is-expanded');
      btn.setAttribute('aria-expanded', 'false');
    }
  }

  openShopModal(toggle = false) {
    if (typeof document === 'undefined') return;
    const modal = document.getElementById('shop-modal');
    if (!modal) return;
    if (toggle && !modal.hidden) {
      this.closeShopModal();
      return;
    }
    if (!this.requireAuth('金币商铺与功能解锁')) return;
    this.closeCheckInModal(false);
    this.closeGoldLogPopover(false);
    sfx.confirm();
    modal.hidden = false;
    const btn = document.getElementById('hud-btn-shop');
    if (btn) {
      btn.classList.add('is-expanded');
      btn.setAttribute('aria-expanded', 'true');
    }
    window.dispatchEvent(new CustomEvent('rpg:shop-open'));
  }

  closeShopModal(playSound = true) {
    if (typeof document === 'undefined') return;
    const modal = document.getElementById('shop-modal');
    if (modal && !modal.hidden) {
      if (playSound) sfx.cancel();
      modal.hidden = true;
    }
    const btn = document.getElementById('hud-btn-shop');
    if (btn) {
      btn.classList.remove('is-expanded');
      btn.setAttribute('aria-expanded', 'false');
    }
  }

  toggleGoldLogPopover() {
    if (typeof document === 'undefined') return;
    const pop = document.getElementById('gold-log-popover');
    if (!pop) return;
    if (!pop.hidden) {
      this.closeGoldLogPopover();
      return;
    }
    if (!this.requireAuth('查看账号最近金币收支记录')) return;
    this.closeCheckInModal(false);
    this.closeShopModal(false);
    sfx.blip();
    this.renderGoldLogList();
    pop.hidden = false;
    const btn = document.getElementById('hud-btn-gold-log');
    if (btn) {
      btn.classList.add('is-expanded');
      btn.setAttribute('aria-expanded', 'true');
    }
  }

  closeGoldLogPopover(playSound = true) {
    if (typeof document === 'undefined') return;
    const pop = document.getElementById('gold-log-popover');
    if (pop && !pop.hidden) {
      if (playSound) sfx.cancel();
      pop.hidden = true;
    }
    const btn = document.getElementById('hud-btn-gold-log');
    if (btn) {
      btn.classList.remove('is-expanded');
      btn.setAttribute('aria-expanded', 'false');
    }
  }

  renderGoldLogList() {
    if (typeof document === 'undefined') return;
    const listEl = document.getElementById('gold-log-list');
    if (!listEl) return;
    const logs = Array.isArray(this.state.goldHistory) ? this.state.goldHistory : [];
    if (logs.length === 0) {
      listEl.innerHTML = `<div class="glp-empty">暂无金币变动记录，快去签到或打卡吧！</div>`;
      return;
    }
    listEl.innerHTML = logs
      .slice(0, 8)
      .map(
        (entry) => `
          <div class="glp-item">
            <div class="glp-item-main">
              <strong>${entry.reason}</strong>
              <small>${entry.time}</small>
            </div>
            <b class="glp-amount ${entry.amount >= 0 ? 'is-plus' : 'is-minus'}">
              ${entry.amount >= 0 ? `+${entry.amount}` : entry.amount} 金币
            </b>
          </div>
        `
      )
      .join('');
  }

  expForNextLevel(lv = this.state.level): number {
    return 100 + lv * 50;
  }

  getComputedStats() {
    let atk = 10 + this.state.level * 3;
    let int = 10 + this.state.level * 3;
    let luck = 8 + this.state.level * 2;

    const eqIds = Object.values(this.state.equipped).filter(Boolean);
    eqIds.forEach((id) => {
      const item = site.items.find((i) => i.id === id);
      if (item) {
        atk += item.atk || 0;
        int += item.int || 0;
        luck += item.luck || 0;
      }
    });

    return { atk, int, luck };
  }

  toast(text: string, tone: 'gold' | 'exp' | 'heal' | 'warn' | 'ach' = 'gold') {
    if (typeof document === 'undefined') return;
    let container = document.getElementById('rpg-toasts');
    if (!container) {
      container = document.createElement('div');
      container.id = 'rpg-toasts';
      container.className = 'rpg-toasts';
      document.body.appendChild(container);
    }
    const el = document.createElement('div');
    el.className = `rpg-toast rpg-toast--${tone}`;
    el.innerHTML = `<span class="rpg-toast-dot">◆</span><span>${text}</span>`;
    container.appendChild(el);
    setTimeout(() => {
      el.classList.add('is-leaving');
      setTimeout(() => el.remove(), 260);
    }, 2800);
  }

  gainExp(amount: number, reason = '') {
    if (this.isRemote) {
      console.warn(`[rpg] 远程模式下经验由服务端结算，忽略本地增益 +${amount}（${reason}）`);
      return;
    }
    this.state.exp += amount;
    let leveledUp = false;
    while (this.state.exp >= this.expForNextLevel(this.state.level)) {
      this.state.exp -= this.expForNextLevel(this.state.level);
      this.state.level += 1;
      this.state.maxHp += 20;
      this.state.hp = this.state.maxHp;
      this.state.maxMp += 10;
      this.state.mp = this.state.maxMp;
      leveledUp = true;
    }

    this.save();
    this.toast(`+${amount} 经验 ${reason ? `· ${reason}` : ''}`, 'exp');

    if (leveledUp) {
      sfx.levelUp();
      this.toast(`🎉 升级！晋升至等级 ${String(this.state.level).padStart(2, '0')}！生命/法力全满！`, 'ach');
      this.showLevelUpBanner();
    }
  }

  gainGold(amount: number, reason = '') {
    if (this.isRemote) {
      console.warn(`[rpg] 远程模式下金币由服务端结算，忽略本地变更 ${amount}（${reason}）`);
      return;
    }
    this.state.gold = Math.max(0, this.state.gold + amount);
    this.recordGoldLog(amount, reason || (amount >= 0 ? '获得金币奖励' : '消耗金币'));
    this.save();
    sfx.coin();
    this.toast(`${amount >= 0 ? `+${amount}` : amount} 金币 ${reason ? `· ${reason}` : ''}`, 'gold');
  }

  addItem(itemId: string): boolean {
    if (this.isRemote) {
      console.warn(`[rpg] 远程模式下背包由服务端维护，忽略本地道具授予 ${itemId}`);
      return false;
    }
    const item = site.items.find((i) => i.id === itemId);
    if (!item) return false;
    if (!this.state.inventory.includes(itemId)) {
      this.state.inventory.push(itemId);
      this.save();
      this.toast(`获得战利品：【${item.name}】`, 'ach');
      return true;
    }
    return false;
  }

  unlockAchievement(achId: string) {
    if (this.state.achievements.includes(achId)) return;
    const ach = site.achievements.find((a) => a.id === achId);
    if (!ach) return;
    this.state.achievements.push(achId);
    if (this.isRemote) {
      void this.syncRpgState({ achievements: this.state.achievements });
    } else {
      this.save();
    }
    sfx.chest();
    this.toast(`🏆 解锁成就：【${ach.title}】`, 'ach');
  }

  healFull(reason = '篝火休息') {
    if (!this.requireAuth(`恢复状态（${reason}）`)) return;
    this.state.hp = this.state.maxHp;
    this.state.mp = this.state.maxMp;
    if (this.isRemote) {
      void this.syncRpgState({ hp: this.state.hp, mp: this.state.mp });
    } else {
      this.save();
    }
    sfx.heal();
    this.toast(`生命 / 法力已完全恢复（${reason}）`, 'heal');
  }

  async useOrEquipItem(itemId: string) {
    if (!this.requireAuth('穿戴或使用背包工具')) return;
    const item = site.items.find((i) => i.id === itemId);
    if (!item || !this.state.inventory.includes(itemId)) return;

    if (this.isRemote) {
      const res = await apiClient.game.equipItem(itemId);
      if (!res || res.code !== 0) {
        this.remoteError(res, '穿戴道具失败');
        return;
      }
      this.applyRemoteState(res.data.state);
      if (res.data.action === 'drink') {
        sfx.heal();
        this.toast(`饮用【${item.name}】：生命 +50 / 法力 +30！`, 'heal');
      } else if (res.data.action === 'info') {
        sfx.confirm();
        this.toast(`【${item.name}】正在发光！现可前往仓库大厅开启【隐藏项目卷轴】！`, 'ach');
      } else if (res.data.action === 'unequip') {
        sfx.cancel();
        this.toast(`已卸下【${item.name}】`, 'warn');
      } else {
        sfx.confirm();
        this.toast(`已装备【${item.name}】`, 'ach');
      }
      return;
    }

    if (item.type === 'POTION') {
      this.state.hp = Math.min(this.state.maxHp, this.state.hp + 50);
      this.state.mp = Math.min(this.state.maxMp, this.state.mp + 30);
      this.save();
      sfx.heal();
      this.toast(`饮用【${item.name}】：生命 +50 / 法力 +30！`, 'heal');
      return;
    }

    if (item.type === 'KEY') {
      sfx.confirm();
      this.toast(`【${item.name}】正在发光！现可前往仓库大厅开启【隐藏项目卷轴】！`, 'ach');
      return;
    }

    const slotMap: Record<string, keyof SaveState['equipped']> = {
      WEAPON: 'weapon',
      ARMOR: 'armor',
      RELIC: 'relic',
      PET: 'pet',
    };
    const slot = slotMap[item.type];
    if (slot) {
      if (this.state.equipped[slot] === itemId) {
        this.state.equipped[slot] = '';
        sfx.cancel();
        this.toast(`已卸下【${item.name}】`, 'warn');
      } else {
        this.state.equipped[slot] = itemId;
        sfx.confirm();
        this.toast(`已装备【${item.name}】（${item.stats}）`, 'ach');
      }
      this.save();
    }
  }

  async buyItem(itemId: string) {
    if (!this.requireAuth('在积分商店兑换道具')) return;
    const item = site.items.find((i) => i.id === itemId);
    if (!item) return;
    if (this.state.inventory.includes(itemId) && item.type !== 'POTION') {
      sfx.cancel();
      this.toast(`你已经拥有【${item.name}】了！`, 'warn');
      return;
    }
    if (this.state.gold < item.price) {
      sfx.cancel();
      this.toast(`金币不足！需要 ${item.price} 金币（当前 ${this.state.gold} 金币）`, 'warn');
      return;
    }

    if (this.isRemote) {
      const res = await apiClient.game.buyItem(itemId);
      if (!res || res.code !== 0) {
        this.remoteError(res, '兑换道具失败');
        sfx.cancel();
        return;
      }
      this.applyRemoteState(res.data.state);
      if (item.type === 'POTION') {
        sfx.heal();
        this.toast(`购买并饮用【${item.name}】，生命/法力恢复！`, 'heal');
      } else {
        sfx.chest();
        this.toast(`购买成功！获得【${item.name}】`, 'ach');
      }
      return;
    }

    this.state.gold -= item.price;
    if (item.type === 'POTION') {
      if (!this.state.inventory.includes(itemId)) {
        this.state.inventory.push(itemId);
      }
      this.state.hp = Math.min(this.state.maxHp, this.state.hp + 50);
      this.state.mp = Math.min(this.state.maxMp, this.state.mp + 30);
      sfx.heal();
      this.toast(`购买并饮用【${item.name}】，生命/法力恢复！`, 'heal');
    } else {
      this.state.inventory.push(itemId);
      sfx.chest();
      this.toast(`购买成功！获得【${item.name}】`, 'ach');
    }
    this.save();
  }

  // ---------------------------------------------------------------------------
  // 世界地图小游戏：宝箱 / 提交猫 / 隐藏内容 / 状态同步（远程模式由后端裁决）
  // ---------------------------------------------------------------------------
  async openChest(
    chestId: string,
    chest: { name: string; gold?: number; exp?: number; item?: string }
  ): Promise<boolean> {
    if (!this.requireAuth(`开启地图宝箱【${chest.name}】`)) return false;
    if (this.state.openedChests.includes(chestId)) {
      sfx.blip();
      this.toast('该宝箱已经开启过了，战利品已收入背包。', 'warn');
      return false;
    }

    if (this.isRemote) {
      const res = await apiClient.game.openChest(chestId);
      if (!res || res.code !== 0) {
        this.remoteError(res, '开启宝箱失败');
        return false;
      }
      this.applyRemoteState(res.data.state);
      sfx.chest();
      this.toast(res.message || `开启【${chest.name}】成功！`, 'ach');
      return true;
    }

    this.state.openedChests.push(chestId);
    if (chest.item) this.addItem(chest.item);
    if (chest.gold) this.gainGold(chest.gold, `开启${chest.name}`);
    if (chest.exp) this.gainExp(chest.exp, `开启${chest.name}`);
    return true;
  }

  async petCat(): Promise<boolean> {
    if (!this.requireAuth('与提交猫互动')) return false;
    if (this.isRemote) {
      const res = await apiClient.game.interactCat();
      if (!res || res.code !== 0) {
        if (res?.code === 40901) {
          this.toast(res.message, 'warn');
          sfx.blip();
          return false;
        }
        this.remoteError(res, '互动失败');
        return false;
      }
      this.applyRemoteState(res.data.state);
      sfx.meow();
      this.toast(res.message, 'ach');
      return true;
    }
    this.unlockAchievement('cat-lover');
    this.gainExp(20, '撸猫使魔提交猫');
    this.gainGold(15, '提交猫叼来的幸运币');
    sfx.meow();
    return true;
  }

  async unlockSecretContent(): Promise<boolean> {
    if (!this.requireAuth('消耗金币解锁隐藏内容')) return false;
    if (this.state.inventory.includes('mithril-key')) {
      sfx.blip();
      this.toast('你已经拥有【GitHub 密钥】，隐藏内容现已解锁！', 'ach');
      return true;
    }
    if (this.state.gold < 40) {
      this.toast('金币不足 40 金币！也可以回首页打开地图最上方的秘银宝箱免费拿钥匙哦！', 'warn');
      return false;
    }
    if (this.isRemote) {
      const res = await apiClient.game.unlockSecret();
      if (!res || res.code !== 0) {
        this.remoteError(res, '解锁隐藏内容失败');
        return false;
      }
      this.applyRemoteState(res.data.state);
      sfx.levelUp();
      this.toast('🗝️ 已消耗 40 金币解锁隐藏内容，并获得【GitHub 密钥】！', 'ach');
      return true;
    }
    this.gainGold(-40, '解锁隐藏内容');
    this.addItem('mithril-key');
    return true;
  }

  /** 后台保存/更新项目与文章（远程模式调用后端 CMS 接口） */
  async adminSavePost(post: ProjectMeta): Promise<{ ok: boolean; message: string }> {
    if (!this.isRemote) {
      const list = this.getCustomProjects();
      const idx = list.findIndex((p) => p.slug === post.slug);
      if (idx === -1) list.push(post);
      else list[idx] = post;
      this.saveCustomProjects(list);
      return { ok: true, message: '已保存到本地存储' };
    }
    const res = await apiClient.admin.savePost(post);
    if (!res || res.code !== 0) {
      return { ok: false, message: res?.message || '保存失败' };
    }
    await this.loadAdminData();
    const postsRes = await apiClient.posts.list();
    if (postsRes?.code === 0) {
      this.remotePosts = postsRes.data;
      window.dispatchEvent(new CustomEvent('rpg:projects-updated'));
    }
    this.syncDOM();
    return { ok: true, message: res.message };
  }

  /** 穿戴 / 使用道具（远程模式由后端校验背包与装备槽） */
  private async syncRpgState(payload: Record<string, unknown>): Promise<void> {
    if (!this.isRemote) return;
    const res = await apiClient.game.syncState(payload);
    if (res?.code === 0 && res.data?.state) {
      this.applyRemoteState(res.data.state);
    }
  }

  // Light / Dark Theme Toggle (replaces 3-way Morning/Dusk/Night)
  toggleTheme() {
    this.state.theme = this.state.theme === 'dark' ? 'light' : 'dark';
    this.save();
    sfx.blip();
    this.toast(
      this.state.theme === 'light' ? '☀️ 已切换为：浅色主题' : '🌙 已切换为：深色主题',
      'exp'
    );
  }

  cycleTimeOfDay() {
    this.toggleTheme();
  }

  toggleSound() {
    this.state.soundOn = !this.state.soundOn;
    if (!this.state.soundOn && this.state.bgmOn) {
      this.state.bgmOn = false;
      sfx.stopBGM();
    }
    this.save();
    if (this.state.soundOn) sfx.confirm();
    this.toast(this.state.soundOn ? '🔊 8-Bit 芯片音效：已开启' : '🔇 8-Bit 芯片音效：已静音', 'gold');
  }

  toggleBGM() {
    this.state.bgmOn = !this.state.bgmOn;
    if (this.state.bgmOn) {
      this.state.soundOn = true;
      sfx.startBGM();
      this.toast('🎵 16-Bit 开源谷芯片乐：演奏中', 'exp');
    } else {
      sfx.stopBGM();
      this.toast('🎵 芯片背景音乐：已停止', 'warn');
    }
    this.save();
  }

  toggleCRT() {
    this.state.crtOn = !this.state.crtOn;
    this.save();
    sfx.blip();
    this.toast(this.state.crtOn ? '📺 CRT 扫描线滤镜：已开启' : '📺 CRT 扫描线滤镜：已关闭', 'gold');
  }

  resetSave() {
    if (!this.requireAuth('重置当前账号进度')) return;
    if (this.isRemote) {
      this.toast('☁️ 云端存档模式下不支持自助重置，请联系站点管理员在后台为你重置打卡与金币。', 'warn');
      return;
    }
    const keepUser = this.state.username;
    const keepName = this.state.displayName;
    const keepTheme = this.state.theme;
    this.state = {
      ...DEFAULT_STATE,
      username: keepUser,
      displayName: keepName,
      theme: keepTheme,
      gold: 100,
      inventory: [...DEFAULT_STATE.inventory],
      equipped: { ...DEFAULT_STATE.equipped },
      openedChests: [],
      completedQuests: [],
      defeatedBosses: [],
      checkinDates: [],
      checkedProjects: [],
      unlockedFeatures: [],
      likedProjects: [],
      customTitle: '',
      achievements: [],
    };
    sfx.stopBGM();
    this.save();
    sfx.cancel();
    this.toast('当前账号的打卡与权限数据已重置回初始状态（等级 01 / 100 初始金币）', 'warn');
  }

  showLevelUpBanner() {
    if (typeof document === 'undefined') return;
    const banner = document.createElement('div');
    banner.className = 'levelup-banner';
    banner.innerHTML = `
      <div class="levelup-card">
        <span class="levelup-kicker">★ 升级！★</span>
        <strong>等级 ${String(this.state.level).padStart(2, '0')} 达成！</strong>
        <p>生命上限 +20 · 法力上限 +10 · 全属性提升！</p>
      </div>
    `;
    document.body.appendChild(banner);
    setTimeout(() => banner.remove(), 2600);
  }

  syncWeatherLayer(weatherId: string) {
    if (typeof document === 'undefined') return;
    let layer = document.getElementById('rpg-weather-layer');
    if (!weatherId) {
      if (layer) {
        layer.hidden = true;
        layer.dataset.mode = '';
      }
      return;
    }
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'rpg-weather-layer';
      layer.className = 'rpg-weather-layer';
      layer.setAttribute('aria-hidden', 'true');
      document.body.appendChild(layer);
    }
    if (layer.dataset.mode === weatherId && !layer.hidden) return;
    layer.dataset.mode = weatherId;
    layer.hidden = false;

    const count = 24;
    let html = '';
    for (let i = 0; i < count; i += 1) {
      const left = ((i * 37) % 98) + 1;
      const delay = ((i * 1.3) % 9).toFixed(2);
      const dur = (7 + ((i * 2.1) % 6)).toFixed(2);
      const size = i % 3 === 0 ? 8 : 6;
      html += `<i class="wx-particle wx-${weatherId}" style="left:${left}%;animation-delay:-${delay}s;animation-duration:${dur}s;width:${size}px;height:${size}px;"></i>`;
    }
    layer.innerHTML = html;
  }

  syncDOM() {
    if (typeof document === 'undefined') return;
    const s = this.state;
    const loggedIn = this.isLoggedIn();
    const nextExp = this.expForNextLevel(s.level);
    const expPct = loggedIn ? Math.min(100, Math.round((s.exp / nextExp) * 100)) : 0;
    const hpPct = loggedIn ? Math.min(100, Math.round((s.hp / s.maxHp) * 100)) : 100;
    const mpPct = loggedIn ? Math.min(100, Math.round((s.mp / s.maxMp) * 100)) : 100;
    const stats = this.getComputedStats();
    const checkedToday = this.hasCheckedInToday();
    const streak = this.getCheckInStreak();
    const allProjects = this.getAllProjects();

    document.documentElement.dataset.theme = s.theme;
    document.documentElement.dataset.time = s.theme === 'dark' ? 'night' : 'day';
    document.documentElement.classList.toggle('crt-on', s.crtOn);

    // Apply Active UI & Theme Cosmetics (Special Color Theme, Weather Particles, Cursor Skin, Crown Avatar Frame)
    const activeCos =
      loggedIn && s.activeCosmetics
        ? s.activeCosmetics
        : { theme: '', weather: '', cursor: '', frame: '' };
    document.documentElement.dataset.specialTheme = activeCos.theme || '';
    document.documentElement.dataset.cursorSkin = activeCos.cursor || '';
    this.syncWeatherLayer(activeCos.weather || '');
    document
      .querySelectorAll<HTMLElement>('[data-avatar-frame], .hud-avatar-wrap, .char-portrait-wrap')
      .forEach((el) => {
        el.classList.toggle('has-crown-frame', activeCos.frame === 'frame-crown');
      });
    this.renderGoldLogList();

    document.querySelectorAll<HTMLElement>('[data-rpg-lv]').forEach((el) => {
      el.textContent = loggedIn ? String(s.level).padStart(2, '0') : '--';
    });
    document.querySelectorAll<HTMLElement>('[data-rpg-gold]').forEach((el) => {
      el.textContent = loggedIn ? String(s.gold).padStart(3, '0') : '---';
    });
    document.querySelectorAll<HTMLElement>('[data-rpg-exp-text]').forEach((el) => {
      el.textContent = loggedIn ? `${s.exp} / ${nextExp}` : '请登录账号';
    });
    document.querySelectorAll<HTMLElement>('[data-rpg-exp-bar]').forEach((el) => {
      el.style.width = `${expPct}%`;
    });
    document.querySelectorAll<HTMLElement>('[data-rpg-hp-text]').forEach((el) => {
      el.textContent = loggedIn ? `${s.hp}/${s.maxHp}` : '100/100';
    });
    document.querySelectorAll<HTMLElement>('[data-rpg-hp-bar]').forEach((el) => {
      el.style.width = `${hpPct}%`;
    });
    document.querySelectorAll<HTMLElement>('[data-rpg-mp-text]').forEach((el) => {
      el.textContent = loggedIn ? `${s.mp}/${s.maxMp}` : '60/60';
    });
    document.querySelectorAll<HTMLElement>('[data-rpg-mp-bar]').forEach((el) => {
      el.style.width = `${mpPct}%`;
    });
    document.querySelectorAll<HTMLElement>('[data-rpg-atk]').forEach((el) => {
      el.textContent = String(stats.atk);
    });
    document.querySelectorAll<HTMLElement>('[data-rpg-int]').forEach((el) => {
      el.textContent = String(stats.int);
    });
    document.querySelectorAll<HTMLElement>('[data-rpg-luck]').forEach((el) => {
      el.textContent = String(stats.luck);
    });
    document.querySelectorAll<HTMLElement>('[data-rpg-quests-done]').forEach((el) => {
      el.textContent = `${s.checkedProjects.length}`;
    });
    document.querySelectorAll<HTMLElement>('[data-rpg-bosses-done]').forEach((el) => {
      el.textContent = `${s.checkedProjects.length}/${allProjects.length}`;
    });
    document.querySelectorAll<HTMLElement>('[data-rpg-chests-done]').forEach((el) => {
      el.textContent = `${s.openedChests.length}/3`;
    });
    document.querySelectorAll<HTMLElement>('[data-rpg-streak]').forEach((el) => {
      el.textContent = `${streak}`;
    });
    document.querySelectorAll<HTMLElement>('[data-rpg-checkin-total]').forEach((el) => {
      el.textContent = `${s.checkinDates.length}`;
    });
    document.querySelectorAll<HTMLElement>('[data-rpg-checkin-days]').forEach((el) => {
      el.textContent = `${s.checkinDates.length}天`;
    });
    document.querySelectorAll<HTMLElement>('[data-rpg-user]').forEach((el) => {
      el.textContent = loggedIn ? s.displayName : '未登录 (点击登录)';
    });
    document.querySelectorAll<HTMLElement>('[data-rpg-username]').forEach((el) => {
      el.textContent = loggedIn ? s.username : 'guest';
    });
    document.querySelectorAll<HTMLElement>('[data-rpg-title-badge]').forEach((el) => {
      if (!loggedIn) {
        el.textContent = '🔒 访客浏览模式';
        el.className = 'user-title-pill is-guest';
      } else if (this.hasFeature('title-badge') && s.customTitle) {
        el.textContent = s.customTitle;
        el.className = 'user-title-pill is-unlocked';
      } else {
        el.textContent = `Lv.${String(s.level).padStart(2, '0')} 开源探索者`;
        el.className = 'user-title-pill';
      }
    });
    document.querySelectorAll<HTMLElement>('[data-rpg-features-count]').forEach((el) => {
      const count = Array.isArray(s.unlockedFeatures) ? s.unlockedFeatures.length : 0;
      el.textContent = `${count}/${SITE_FEATURES.length}`;
    });

    // Live-bind Dynamic Site Configuration & Author Info across all pages
    const cfg = this.getSiteConfig();
    document.querySelectorAll<HTMLElement>('[data-site-name]').forEach((el) => {
      el.textContent = cfg.name;
    });
    document.querySelectorAll<HTMLElement>('[data-site-author]').forEach((el) => {
      el.textContent = cfg.author;
    });
    document.querySelectorAll<HTMLElement>('[data-site-role]').forEach((el) => {
      el.textContent = cfg.role;
    });
    document.querySelectorAll<HTMLElement>('[data-site-location]').forEach((el) => {
      el.textContent = cfg.location;
    });
    document.querySelectorAll<HTMLElement>('[data-site-tagline]').forEach((el) => {
      el.textContent = cfg.tagline;
    });
    document.querySelectorAll<HTMLElement>('[data-site-desc]').forEach((el) => {
      el.textContent = cfg.description;
    });
    document.querySelectorAll<HTMLElement>('[data-site-bio]').forEach((el) => {
      el.textContent = cfg.bio;
    });
    document.querySelectorAll<HTMLAnchorElement>('a[data-site-github]').forEach((el) => {
      el.href = cfg.github;
    });
    document.querySelectorAll<HTMLElement>('[data-site-now-list]').forEach((container) => {
      const limit = Number(container.dataset.siteNowLimit || cfg.now.length);
      container.innerHTML = cfg.now
        .slice(0, limit)
        .map(
          (item) => `
          <div class="f-now-row">
            <span>${item.key}</span>
            <b>${item.value}</b>
          </div>
        `
        )
        .join('');
    });

    // Sync project detail reader with global Light / Dark theme
    const storyArticle = document.getElementById('story-article');
    if (storyArticle) {
      storyArticle.classList.toggle('reader-dark', s.theme === 'dark');
    }
    document.querySelectorAll<HTMLElement>('#btn-reader-theme, [data-reader-theme-btn]').forEach((el) => {
      el.textContent = s.theme === 'dark' ? '📜 切换：浅色羊皮卷' : '🌙 切换：深色暗夜终端';
    });

    // Daily Check-in button state
    document.querySelectorAll<HTMLElement>('[data-daily-checkin-status]').forEach((el) => {
      el.textContent = checkedToday ? '✓ 今日已签' : '📅 每日签到';
      el.classList.toggle('is-done', checkedToday);
    });

    // Project Check-in buttons state across all pages
    document.querySelectorAll<HTMLElement>('[data-project-checkin-btn]').forEach((btn) => {
      const slug = btn.dataset.projectCheckinBtn || '';
      if (!slug) return;
      const done = this.hasCheckedProject(slug);
      btn.textContent = done ? '✓ 已完成打卡' : '✅ 项目打卡';
      btn.classList.toggle('is-claimed', done);
    });

    // Project Like buttons & counts state across all pages
    const likeUnlocked = this.hasFeature('like-feature');
    document.querySelectorAll<HTMLElement>('[data-project-like-count]').forEach((el) => {
      const slug = el.dataset.projectLikeCount || '';
      if (slug) el.textContent = String(this.getProjectLikes(slug));
    });
    document.querySelectorAll<HTMLElement>('[data-project-like-btn]').forEach((btn) => {
      const slug = btn.dataset.projectLikeBtn || '';
      if (!slug) return;
      const count = this.getProjectLikes(slug);
      const liked = this.hasLikedProject(slug);
      if (!loggedIn) {
        btn.innerHTML = `👍 点赞 (${count})`;
        btn.classList.remove('is-liked');
      } else if (!likeUnlocked) {
        btn.innerHTML = `🔒 解锁点赞 (${count})`;
        btn.classList.remove('is-liked');
      } else if (liked) {
        btn.innerHTML = `❤️ 已赞 (${count})`;
        btn.classList.add('is-liked');
      } else {
        btn.innerHTML = `👍 点赞 (${count})`;
        btn.classList.remove('is-liked');
      }
    });

    // Theme / Sound / BGM / CRT toggle button states
    document.querySelectorAll<HTMLElement>('[data-rpg-time-btn]').forEach((el) => {
      el.textContent = s.theme === 'dark' ? '🌙 深色' : '☀️ 浅色';
    });
    document.querySelectorAll<HTMLElement>('[data-rpg-sfx-btn]').forEach((el) => {
      el.textContent = s.soundOn ? '🔊 音效' : '🔇 静音';
      el.classList.toggle('is-off', !s.soundOn);
    });
    document.querySelectorAll<HTMLElement>('[data-rpg-bgm-btn]').forEach((el) => {
      el.textContent = s.bgmOn ? '🎵 音乐：开' : '🎵 音乐';
      el.classList.toggle('is-active', s.bgmOn);
    });
    document.querySelectorAll<HTMLElement>('[data-rpg-crt-btn]').forEach((el) => {
      el.textContent = s.crtOn ? '📺 CRT：开' : '📺 CRT：关';
    });
  }
}

export const rpg = new RPGEngine();

// ============================================================================
// INTERACTIVE CHECK-IN ENCOUNTER ENGINE (每日史莱姆签到 & 仓库项目一次性打卡)
// ============================================================================
export class BattleSystem {
  private modal: HTMLElement | null = null;
  private monster: RPGMonster | null = null;
  private currentProjectSlug: string | null = null;
  private isDailySlime = false;
  private monsterHp = 100;
  private monsterMaxHp = 100;
  private analyzed = false;
  private busy = false;

  init() {
    this.modal = document.getElementById('battle-modal');
    if (!this.modal) return;

    this.modal.querySelectorAll<HTMLElement>('[data-battle-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.battleAct;
        if (act) this.handleAction(act);
      });
    });

    this.modal.querySelectorAll<HTMLElement>('.js-battle-close').forEach((btn) => {
      btn.addEventListener('click', () => this.close());
    });

    const openCalBtn = this.modal.querySelector<HTMLElement>('#btn-victory-open-calendar');
    if (openCalBtn) {
      openCalBtn.addEventListener('click', () => {
        this.close();
        rpg.openCheckInModal();
      });
    }

    document.addEventListener('click', (e) => {
      const trigger = (e.target as HTMLElement).closest<HTMLElement>('[data-fight-boss]');
      if (trigger) {
        e.preventDefault();
        const bossOrSlug = trigger.dataset.fightBoss || 'wild-slime';
        const projectSlug = trigger.dataset.projectSlug || '';
        this.startBattle(bossOrSlug, projectSlug);
      }
    });
  }

  startBattle(monsterOrSlug: string, explicitProjectSlug = '') {
    // 0. Require logged-in user account before any check-in encounter!
    const isSlime = monsterOrSlug === 'wild-slime' || monsterOrSlug === 'daily-checkin';
    if (!rpg.requireAuth(isSlime ? '每日签到挑战' : '开源仓库项目打卡')) {
      return;
    }

    // 1. Is this Daily Check-in (`wild-slime` / `daily-checkin`)?
    if (isSlime) {
      if (rpg.hasCheckedInToday()) {
        sfx.blip();
        rpg.toast('📅 今日已完成每日签到（每天仅限 1 次）！已为你打开签到日历面板查看打卡详情。', 'warn');
        rpg.openCheckInModal();
        return;
      }
      this.isDailySlime = true;
      this.currentProjectSlug = null;
    } else {
      // 2. Repository Project Check-in (permanent once per account per project!)
      const proj = rpg.resolveProjectByBossOrSlug(explicitProjectSlug || monsterOrSlug);
      const projKey = proj ? proj.slug : explicitProjectSlug || monsterOrSlug;
      if (rpg.hasCheckedProject(projKey)) {
        sfx.blip();
        rpg.toast(
          `✓ 【${proj ? proj.title.split('：')[0] : projKey}】你已完成永久项目打卡（每账号限 1 次）！等作者更新新项目再来打卡吧～`,
          'warn'
        );
        rpg.openCheckInModal();
        return;
      }
      this.isDailySlime = false;
      this.currentProjectSlug = projKey;
    }

    if (!this.modal) this.modal = document.getElementById('battle-modal');
    if (!this.modal) return;

    const proj = this.currentProjectSlug ? rpg.resolveProjectByBossOrSlug(this.currentProjectSlug) : undefined;
    const bossKey = proj ? proj.bossId : monsterOrSlug;
    const template = site.monsters[bossKey] || site.monsters['wild-slime']!;
    this.monster = {
      ...template,
      name: this.isDailySlime
        ? '今日签到史莱姆'
        : proj
        ? `${proj.title.split('：')[0]} · 守护灵`
        : template.name,
      title: this.isDailySlime
        ? `📅 每日签到挑战 (${rpg.getTodayStr()})`
        : proj
        ? `📦 仓库项目永久打卡 (${proj.questId})`
        : template.title,
      exp: proj ? proj.expReward : 60,
      gold: proj ? proj.goldReward : 30,
      dropId: proj ? proj.dropItem : 'coffee-elixir',
    };
    this.monsterHp = template.hp;
    this.monsterMaxHp = template.hp;
    this.analyzed = false;
    this.busy = false;

    this.modal.hidden = false;
    this.modal.dataset.monsterId = this.monster.id;
    document.body.style.overflow = 'hidden';
    sfx.confirm();

    // Ensure Active Battle View is shown and Victory Panel is hidden on start
    const activeView = this.modal.querySelector<HTMLElement>('#battle-active-view');
    const victoryPanel = this.modal.querySelector<HTMLElement>('#battle-victory-panel');
    const footEl = this.modal.querySelector<HTMLElement>('#battle-foot');
    const headerBadge = this.modal.querySelector<HTMLElement>('#battle-header-badge');
    if (activeView) activeView.hidden = false;
    if (victoryPanel) victoryPanel.hidden = true;
    if (footEl) footEl.hidden = false;
    if (headerBadge) {
      headerBadge.textContent = '⚡ 16-BIT 互动打卡挑战 // 每日签到 & 仓库项目打卡';
    }

    this.renderMonster();
    const intro = this.isDailySlime
      ? `📅 开始【今日签到打卡】互动！击败签到史莱姆或点击「一键快速打卡」即可完成今日签到（每天限 1 次）。`
      : `📦 开始仓库项目【${this.monster.name}】永久打卡！每个账号每个项目仅限打卡 1 次，完成后解锁专属奖励。`;
    this.setLog(intro);
    this.setControlsEnabled(true);
  }

  close() {
    if (!this.modal) return;
    this.modal.hidden = true;
    document.body.style.overflow = '';
    sfx.cancel();
  }

  private renderMonster() {
    if (!this.modal || !this.monster) return;
    const nameEl = this.modal.querySelector('#battle-monster-name');
    const titleEl = this.modal.querySelector('#battle-monster-title');
    const hpTextEl = this.modal.querySelector('#battle-monster-hp-text');
    const hpBarEl = this.modal.querySelector<HTMLElement>('#battle-monster-hp-bar');
    const spriteEl = this.modal.querySelector<HTMLElement>('#battle-monster-sprite');

    if (nameEl) nameEl.textContent = this.monster.name;
    if (titleEl) titleEl.textContent = this.monster.title;
    if (hpTextEl) hpTextEl.textContent = `${Math.max(0, this.monsterHp)} / ${this.monsterMaxHp}`;
    if (hpBarEl) {
      const pct = Math.max(0, Math.round((this.monsterHp / this.monsterMaxHp) * 100));
      hpBarEl.style.width = `${pct}%`;
    }
    if (spriteEl) {
      spriteEl.dataset.boss = this.monster.id;
    }
    rpg.syncDOM();
  }

  private setLog(text: string) {
    if (!this.modal) return;
    const logEl = this.modal.querySelector('#battle-log');
    if (logEl) logEl.textContent = text;
  }

  private setControlsEnabled(enabled: boolean) {
    if (!this.modal) return;
    this.modal.querySelectorAll<HTMLButtonElement>('[data-battle-act]').forEach((btn) => {
      btn.disabled = !enabled;
    });
  }

  private shakeSprite(targetSelector: string) {
    if (!this.modal) return;
    const el = this.modal.querySelector<HTMLElement>(targetSelector);
    if (!el) return;
    el.classList.remove('is-hit');
    void el.offsetWidth;
    el.classList.add('is-hit');
  }

  private handleAction(action: string) {
    if (this.busy || !this.monster) return;
    const stats = rpg.getComputedStats();

    if (action === 'flee') {
      this.close();
      return;
    }

    if (action === 'instant') {
      // Quick one-click check-in completion!
      this.busy = true;
      this.setControlsEnabled(false);
      sfx.magic();
      this.monsterHp = 0;
      this.shakeSprite('#battle-monster-sprite');
      this.renderMonster();
      this.onVictory();
      return;
    }

    this.busy = true;
    this.setControlsEnabled(false);

    if (action === 'slash') {
      sfx.slash();
      const mult = this.analyzed ? 1.85 : 1;
      const isCrit = Math.random() * 100 < 20 + stats.luck;
      const raw = Math.round((stats.atk * 1.65 + (Math.random() * 10 - 3)) * mult * (isCrit ? 1.5 : 1));
      this.monsterHp = Math.max(0, this.monsterHp - raw);
      this.analyzed = false;
      this.shakeSprite('#battle-monster-sprite');
      this.renderMonster();
      this.setLog(
        `⚔️ 提交代码斩击！${isCrit ? '⚡会心一击！' : ''}\n对 ${this.monster.name} 推进了 ${raw} 点打卡进度！`
      );
    } else if (action === 'magic') {
      if (rpg.state.mp < 15) {
        sfx.cancel();
        this.setLog(`💧 法力不足（需要 15 法力）！快使用【手冲咖啡】补充法力！`);
        this.busy = false;
        this.setControlsEnabled(true);
        return;
      }
      rpg.state.mp -= 15;
      rpg.save();
      sfx.magic();
      const mult = this.analyzed ? 2.0 : 1.35;
      const raw = Math.round((stats.int * 1.95 + 16) * mult);
      this.monsterHp = Math.max(0, this.monsterHp - raw);
      this.analyzed = false;
      this.shakeSprite('#battle-monster-sprite');
      this.renderMonster();
      this.setLog(
        `✨ 释放【断点调试 Breakpoint】！\n精准定位核心逻辑，对 ${this.monster.name} 推进 ${raw} 点暴击进度！`
      );
    } else if (action === 'potion') {
      rpg.state.hp = Math.min(rpg.state.maxHp, rpg.state.hp + 55);
      rpg.state.mp = Math.min(rpg.state.maxMp, rpg.state.mp + 35);
      rpg.save();
      sfx.heal();
      this.renderMonster();
      this.setLog(`🧪 饮用了一杯温热的【手冲咖啡】！\n恢复了 55 生命与 35 法力，精神百倍！`);
    } else if (action === 'inspect') {
      sfx.confirm();
      this.analyzed = true;
      this.setLog(
        `📖 查阅 README 文档分析【${this.monster.name}】要点：\n「${this.monster.weakness}」\n⚡ 下一次操作效率提升至 185%！`
      );
    }

    if (this.monsterHp <= 0) {
      setTimeout(() => this.onVictory(), 550);
      return;
    }

    setTimeout(() => {
      if (!this.monster) return;
      sfx.hit();
      const dmg = Math.max(4, Math.round(this.monster.atk + (Math.random() * 6 - 3)));
      rpg.state.hp = Math.max(1, rpg.state.hp - dmg);
      rpg.save();
      this.shakeSprite('.battle-hero-card');
      this.renderMonster();
      this.setLog(
        `👾 【${this.monster.name}】抛出了一道技术考题！\n${this.monster.taunt}\n消耗了 ${dmg} 点精力！（当前生命: ${rpg.state.hp}/${rpg.state.maxHp}）`
      );
      this.busy = false;
      this.setControlsEnabled(true);
    }, 850);
  }

  private onVictory() {
    if (!this.monster || !this.modal) return;
    const m = this.monster;
    sfx.levelUp();

    let victoryTitle = '🎉 打卡成功！';
    let victoryDesc = '本次打卡已永久记录到你的当前账号存档中。';
    let victoryIcon = '🏆';
    let expVal = `+${m.exp} EXP`;
    let goldVal = `+${m.gold} 金币`;
    let itemVal = '✓ 打卡达成';

    if (this.isDailySlime) {
      void rpg.completeDailyCheckIn('每日史莱姆互动签到');
      const streak = rpg.getCheckInStreak();
      const bonusGold = Math.min(30, streak * 5);
      victoryIcon = '📅';
      victoryTitle = '🎉 今日签到打卡成功！';
      victoryDesc = `已完成 ${rpg.getTodayStr()} 每日签到（每天限 1 次），明天可继续来签到领取连续奖励！`;
      expVal = '+60 EXP';
      goldVal = `+${30 + bonusGold} 金币`;
      itemVal = `🔥 连续签到 ${streak} 天`;
      this.setLog(
        `🎉 今日签到打卡成功！（日期：${rpg.getTodayStr()}）\n已记录到你的每日签到日历，明天可以继续来签到！`
      );
    } else {
      const slugToComplete = this.currentProjectSlug || m.id;
      const proj = rpg.resolveProjectByBossOrSlug(slugToComplete);
      void rpg.completeProjectCheckIn(slugToComplete, 'boss_battle');
      const dropItem = site.items.find((i) => i.id === m.dropId);
      const projShortName = proj ? proj.title.split('：')[0] : m.name;
      victoryIcon = '🏆';
      victoryTitle = `🏆 【${projShortName}】打卡成功！`;
      victoryDesc = `该开源仓库已完成永久打卡（每账号限 1 次），专属战利品已存入你的作者背包！`;
      expVal = `+${m.exp} EXP`;
      goldVal = `+${m.gold} 金币`;
      itemVal = dropItem ? `【${dropItem.name}】` : '✓ 永久打卡徽章';
      this.setLog(
        `🏆 仓库项目永久打卡达成！【${projShortName}】已标记为已打卡！\n获得 +${m.exp} 经验 · +${m.gold} 金币${
          dropItem ? ` · 解锁【${dropItem.name}】` : ''
        }！`
      );
    }

    // Switch modal from Battle View to Check-in Victory Settlement Screen!
    const activeView = this.modal.querySelector<HTMLElement>('#battle-active-view');
    const victoryPanel = this.modal.querySelector<HTMLElement>('#battle-victory-panel');
    const footEl = this.modal.querySelector<HTMLElement>('#battle-foot');
    const headerBadge = this.modal.querySelector<HTMLElement>('#battle-header-badge');

    const dateLabel = this.modal.querySelector<HTMLElement>('#victory-date-label');
    const iconBadge = this.modal.querySelector<HTMLElement>('#victory-icon-badge');
    const mainTitle = this.modal.querySelector<HTMLElement>('#victory-main-title');
    const subDesc = this.modal.querySelector<HTMLElement>('#victory-sub-desc');
    const expEl = this.modal.querySelector<HTMLElement>('#victory-exp-val');
    const goldEl = this.modal.querySelector<HTMLElement>('#victory-gold-val');
    const itemEl = this.modal.querySelector<HTMLElement>('#victory-item-val');

    if (dateLabel) dateLabel.textContent = `打卡日期：${rpg.getTodayStr()}`;
    if (iconBadge) iconBadge.textContent = victoryIcon;
    if (mainTitle) mainTitle.textContent = victoryTitle;
    if (subDesc) subDesc.textContent = victoryDesc;
    if (expEl) expEl.textContent = expVal;
    if (goldEl) goldEl.textContent = goldVal;
    if (itemEl) itemEl.textContent = itemVal;
    if (headerBadge) {
      headerBadge.textContent = '🎉 打卡成功 // 奖励已发放至当前账号';
    }

    if (activeView) activeView.hidden = true;
    if (footEl) footEl.hidden = true;
    if (victoryPanel) victoryPanel.hidden = false;

    this.busy = false;
    rpg.syncDOM();
    window.dispatchEvent(new CustomEvent('rpg:boss-defeated', { detail: m.id }));
    window.dispatchEvent(new CustomEvent('rpg:checkin-updated'));
  }
}

export const battle = new BattleSystem();
