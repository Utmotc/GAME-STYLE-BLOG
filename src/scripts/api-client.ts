/**
 * UTMOTC 16-Bit Pixel Blog — Standardized RESTful API Client Adapter
 *
 * 前端与后端分离后，所有账号、金币、签到、打卡、点赞、评论、站点配置与后台 CMS
 * 数据均通过本适配层访问 `/api/v1/*`（默认同源，由 1Panel OpenResty 反向代理）。
 *
 * 远程模式的开关：
 *   1. 构建时环境变量 `PUBLIC_ENABLE_REMOTE_API=true`（推荐，同源部署，Base URL 留空）
 *   2. 构建时环境变量 `PUBLIC_API_BASE_URL=https://api.example.com`（跨域部署）
 *   3. 运行时注入 `window.__UTMOTC_API_BASE__ = 'https://api.example.com'`
 * 三种方式均未启用时，退回单机浏览器本地存储模式（仅供无后端的静态预览）。
 */

import type {
  GoldLogEntry,
  ProjectComment,
  ProjectMeta,
  SaveState,
  SiteFeatureDef,
  UICosmeticDef,
  UserAccount,
} from './rpg-engine';

export interface ApiResponse<T = unknown> {
  code: number;
  message: string;
  data: T;
  timestamp?: string;
}

export interface SiteConfigData {
  name: string;
  subtitle: string;
  author: string;
  role: string;
  location: string;
  github: string;
  tagline: string;
  description: string;
  bio: string;
  now: { key: string; value: string; tag?: string }[];
  updatedAt?: string;
}

export interface AdminUserSummary {
  username: string;
  displayName: string;
  email: string;
  role: string;
  status: string;
  level: number;
  exp: number;
  gold: number;
  checkinStreak: number;
  totalCheckins: number;
  createdAt: string;
  lastLoginAt: string | null;
  checkinDates: string[];
  checkedProjects: string[];
  unlockedFeatures: string[];
  unlockedCosmetics: string[];
  customTitle: string;
}

export interface AdminDashboardTotals {
  users: number;
  active_users: number;
  banned_users: number;
  posts: number;
  comments: number;
  checkins_total: number;
  checkins_today: number;
  post_checkins_total: number;
  likes_total: number;
  gold_earned: number;
  gold_spent: number;
}

export interface AdminDashboardData {
  totals: AdminDashboardTotals;
  sevenDayCheckins: { label: string; ymd: string; count: number }[];
  hotPosts: {
    slug: string;
    title: string;
    contentType: string;
    likesCount: number;
    checkinsCount: number;
    commentsCount: number;
  }[];
  recentComments: ProjectComment[];
}

export interface AuthPayload {
  token: string;
  user: UserAccount;
  state: SaveState;
}

const TOKEN_STORAGE_KEY = 'utmotc_jwt_token_v1';

const normalizeBase = (value: string): string => value.replace(/\/+$/, '');

class ApiClient {
  get baseUrl(): string {
    if (typeof window !== 'undefined') {
      const injected = (window as unknown as { __UTMOTC_API_BASE__?: string }).__UTMOTC_API_BASE__;
      if (typeof injected === 'string') return normalizeBase(injected);
    }
    const envBase = (import.meta.env.PUBLIC_API_BASE_URL as string | undefined) || '';
    return normalizeBase(envBase);
  }

  /** 是否启用远程后端（同源部署时 baseUrl 为空字符串，但仍为远程模式） */
  get isRemoteEnabled(): boolean {
    if (typeof window !== 'undefined' && '__UTMOTC_API_BASE__' in window) {
      return true;
    }
    if (import.meta.env.PUBLIC_ENABLE_REMOTE_API === 'true') return true;
    return Boolean(this.baseUrl);
  }

  getToken(): string {
    if (typeof window === 'undefined') return '';
    return window.localStorage.getItem(TOKEN_STORAGE_KEY) || '';
  }

  setToken(token: string) {
    if (typeof window === 'undefined') return;
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  }

  async request<T>(path: string, options: RequestInit = {}): Promise<ApiResponse<T> | null> {
    if (!this.isRemoteEnabled) return null;
    const token = this.getToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
    };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    try {
      const res = await fetch(`${this.baseUrl}${path}`, { ...options, headers });
      const text = await res.text();
      if (!text) {
        return {
          code: res.ok ? 0 : res.status,
          message: res.ok ? 'OK' : `HTTP ${res.status}`,
          data: null as T,
        };
      }
      const json = JSON.parse(text) as ApiResponse<T>;
      return json;
    } catch (err) {
      console.warn(`[UTMOTC API] request failed for ${path}:`, err);
      return null;
    }
  }

  private get<T>(path: string) {
    return this.request<T>(path);
  }

  private post<T>(path: string, body?: unknown) {
    return this.request<T>(path, {
      method: 'POST',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  private put<T>(path: string, body?: unknown) {
    return this.request<T>(path, {
      method: 'PUT',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  private patch<T>(path: string, body?: unknown) {
    return this.request<T>(path, {
      method: 'PATCH',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  private del<T>(path: string) {
    return this.request<T>(path, { method: 'DELETE' });
  }

  // 1. 账号认证
  auth = {
    login: (username: string, password: string) =>
      this.post<AuthPayload>('/api/v1/auth/login', { username, password }),
    register: (payload: {
      username: string;
      displayName: string;
      email: string;
      password: string;
    }) => this.post<AuthPayload>('/api/v1/auth/register', payload),
    me: () => this.get<{ user: UserAccount; state: SaveState }>('/api/v1/auth/me'),
  };

  // 1b. 账号安全（个人资料页修改密码）
  account = {
    changePassword: (oldPassword: string, newPassword: string) =>
      this.post<{ changed: boolean; token: string }>('/api/v1/account/change-password', {
        oldPassword,
        newPassword,
      }),
  };

  // 2. 每日签到 / 补签
  checkins = {
    dailyCheckIn: (source: string) =>
      this.post<{
        today: string;
        streak: number;
        goldEarned: number;
        expEarned: number;
        totalCheckins: number;
        gold: number;
        state: SaveState;
      }>('/api/v1/checkins/daily', { source }),
    makeupCheckIn: (date: string) =>
      this.post<{
        date: string;
        goldCost: number;
        expEarned: number;
        streak: number;
        gold: number;
        state: SaveState;
      }>('/api/v1/checkins/makeup', { date }),
    projectCheckIn: (slug: string, mode: 'direct' | 'boss_battle' = 'direct') =>
      this.post<{
        slug: string;
        goldEarned: number;
        expEarned: number;
        dropItemName: string;
        gold: number;
        state: SaveState;
      }>(`/api/v1/posts/${encodeURIComponent(slug)}/checkin`, { mode }),
  };

  // 3. 开源项目与博客文章
  posts = {
    list: (type?: 'project' | 'article') =>
      this.get<ProjectMeta[]>(`/api/v1/posts${type ? `?contentType=${type}` : ''}`),
    get: (slug: string) => this.get<ProjectMeta>(`/api/v1/posts/${encodeURIComponent(slug)}`),
    likes: () => this.get<{ likes: Record<string, number>; liked: string[] }>('/api/v1/posts/likes'),
    save: (post: ProjectMeta) => this.post<ProjectMeta>('/api/v1/admin/posts', post),
    delete: (slug: string) =>
      this.del<{ deleted: boolean }>(`/api/v1/admin/posts/${encodeURIComponent(slug)}`),
    like: (slug: string) =>
      this.post<{ slug: string; liked: boolean; count: number; likesCount: number }>(
        `/api/v1/posts/${encodeURIComponent(slug)}/like`
      ),
    listComments: (slug: string) =>
      this.get<ProjectComment[]>(`/api/v1/posts/${encodeURIComponent(slug)}/comments`),
    addComment: (slug: string, content: string, moodTag: string) =>
      this.post<ProjectComment>(`/api/v1/posts/${encodeURIComponent(slug)}/comments`, {
        content,
        moodTag,
      }),
    deleteComment: (commentId: string) =>
      this.del<{ deleted: boolean }>(`/api/v1/comments/${encodeURIComponent(commentId)}`),
  };

  // 4. 金币商铺
  shop = {
    catalog: () =>
      this.get<{ features: SiteFeatureDef[]; cosmetics: UICosmeticDef[]; titles: string[] }>(
        '/api/v1/shop/catalog'
      ),
    unlockFeature: (featureId: string) =>
      this.post<{ featureId: string; gold: number; state: SaveState }>(
        '/api/v1/shop/features/unlock',
        { featureId }
      ),
    selectTitle: (title: string) =>
      this.put<{ customTitle: string }>('/api/v1/shop/titles/select', { title }),
    toggleCosmetic: (propId: string) =>
      this.post<{
        propId: string;
        unlocked: boolean;
        active: boolean;
        gold: number;
        state: SaveState;
      }>('/api/v1/shop/cosmetics/toggle', { propId }),
    goldHistory: () =>
      this.get<{ currentGold: number; logs: GoldLogEntry[] }>('/api/v1/account/gold-logs'),
  };

  // 5. 站点配置
  siteConfig = {
    get: () => this.get<SiteConfigData>('/api/v1/site/config'),
    update: (config: Partial<SiteConfigData>) =>
      this.put<SiteConfigData>('/api/v1/admin/site/config', config),
  };

  // 6. 后台管理 CMS
  admin = {
    dashboard: () => this.get<AdminDashboardData>('/api/v1/admin/dashboard'),
    users: () => this.get<AdminUserSummary[]>('/api/v1/admin/users'),
    updateUser: (username: string, body: Record<string, unknown>) =>
      this.patch<{ user: UserAccount; state: SaveState }>(
        `/api/v1/admin/users/${encodeURIComponent(username)}`,
        body
      ),
    posts: () => this.get<ProjectMeta[]>('/api/v1/admin/posts'),
    comments: () => this.get<ProjectComment[]>('/api/v1/admin/comments'),
    savePost: (post: ProjectMeta) => this.post<ProjectMeta>('/api/v1/admin/posts', post),
    deletePost: (slug: string) =>
      this.del<{ deleted: boolean }>(`/api/v1/admin/posts/${encodeURIComponent(slug)}`),
    exportData: () => this.get<Record<string, unknown>>('/api/v1/admin/export'),
  };

  // 7. 世界地图小游戏（宝箱 / 道具 / 互动）
  game = {
    openChest: (chestId: string) =>
      this.post<{ chestId: string; gold: number; item: string | null; state: SaveState }>(
        `/api/v1/game/chests/${encodeURIComponent(chestId)}/open`
      ),
    buyItem: (itemId: string) =>
      this.post<{ itemId: string; name: string; gold: number; state: SaveState }>(
        `/api/v1/game/items/${encodeURIComponent(itemId)}/buy`
      ),
    equipItem: (itemId: string) =>
      this.post<{ action: string; itemId: string; state: SaveState }>(
        `/api/v1/game/items/${encodeURIComponent(itemId)}/equip`
      ),
    interactCat: () =>
      this.post<{ gold: number; state: SaveState }>('/api/v1/game/interact', { type: 'cat' }),
    syncState: (payload: Record<string, unknown>) =>
      this.put<{ state: SaveState }>('/api/v1/rpg/state', payload),
    unlockSecret: () =>
      this.post<{ state: SaveState }>('/api/v1/game/secret-unlock'),
  };
}

export const apiClient = new ApiClient();