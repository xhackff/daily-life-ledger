import type { AppState, FontScale } from '@/types';
import { nowISO, todayDate } from '@/lib/format';

/* ─────────────────────────────────────────────────────────────
   本地持久化：IndexedDB 单文档存储（key: daily-ledger-state-v1）
   Web / 安卓 WebView 均可使用；图片以压缩 dataURL 内嵌于状态文档。
   ───────────────────────────────────────────────────────────── */

const DB_NAME = 'daily-ledger-db';
const STORE = 'state';
const STATE_KEY = 'daily-ledger-state-v1';
const SCHEMA_VERSION = 1;

export function defaultSettings(): AppState['settings'] {
  return {
    fontScale: 'large' satisfies FontScale,
    waterGoalMl: 1500,
    medicationReminder: { enabled: false, times: ['08:00'] },
    waterReminder: { enabled: false, times: ['10:00', '15:00', '20:00'] },
    greeting: '',
  };
}

export function createEmptyState(): AppState {
  const now = nowISO();
  return {
    workCheckins: [],
    transactions: [],
    orders: [],
    healthBP: [],
    medications: [],
    medLogs: [],
    waterLogs: [],
    settings: defaultSettings(),
    meta: { version: SCHEMA_VERSION, createdAt: now, updatedAt: now },
  };
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, SCHEMA_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function getTxStore(mode: IDBTransactionMode) {
  return openDb().then((db) => db.transaction(STORE, mode).objectStore(STORE));
}

/** 读取状态；库内为空时返回默认空状态（不自动写库，由 Context 持久化） */
export async function loadState(): Promise<AppState> {
  const store = await getTxStore('readonly');
  return new Promise((resolve, reject) => {
    const req = store.get(STATE_KEY);
    req.onsuccess = () => {
      const value = req.result as AppState | undefined;
      resolve(value ?? createEmptyState());
    };
    req.onerror = () => reject(req.error);
  });
}

let pendingSave: AppState | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

/** 防抖持久化：连续写入合并为一次落盘（300ms） */
export async function saveState(state: AppState): Promise<void> {
  pendingSave = state;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => flushSave(), 300);
  return flushSaveImmediate();
}

function flushSave(): void {
  if (pendingSave) void flushSaveImmediate();
}

function flushSaveImmediate(): Promise<void> {
  const state = pendingSave;
  if (!state) return Promise.resolve();
  state.meta.updatedAt = nowISO();
  return getTxStore('readwrite').then(
    (store) =>
      new Promise<void>((resolve, reject) => {
        const req = store.put(state, STATE_KEY);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      }),
  );
}

/** 导出 JSON 字符串（带版本与导出时间），供备份文件保存 */
export function exportJSON(state: AppState): string {
  const payload = {
    app: 'daily-life-ledger',
    exportedAt: nowISO(),
    schemaVersion: SCHEMA_VERSION,
    state,
  };
  return JSON.stringify(payload, null, 2);
}

/** 校验并解析导入的 JSON；结构不合规抛 Error 说明原因 */
export function parseImportJSON(raw: string): AppState {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('备份文件不是有效 JSON，无法导入。');
  }
  const root = (parsed as { state?: AppState })?.state
    ? (parsed as { state: AppState }).state
    : (parsed as AppState);
  if (!root || typeof root !== 'object') {
    throw new Error('备份文件缺少数据主体。');
  }
  const state = root as AppState;
  const arrays: (keyof Pick<
    AppState,
    'workCheckins' | 'transactions' | 'orders' | 'healthBP' | 'medications' | 'medLogs' | 'waterLogs'
  >)[] = ['workCheckins', 'transactions', 'orders', 'healthBP', 'medications', 'medLogs', 'waterLogs'];
  for (const key of arrays) {
    if (!Array.isArray(state[key])) throw new Error(`备份中「${key}」不是列表。`);
  }
  if (!state.settings || typeof state.settings !== 'object') {
    throw new Error('备份中缺少设置信息。');
  }
  const validScales: FontScale[] = ['standard', 'large', 'xlarge'];
  if (!validScales.includes(state.settings.fontScale)) {
    state.settings.fontScale = 'large';
  }
  state.meta = state.meta ?? { version: SCHEMA_VERSION, createdAt: nowISO(), updatedAt: nowISO() };
  state.meta.updatedAt = nowISO();
  return state;
}

/** 清空全部本地数据（不可恢复，调用方需二次确认） */
export async function clearAll(): Promise<void> {
  const store = await getTxStore('readwrite');
  return new Promise<void>((resolve, reject) => {
    const req = store.delete(STATE_KEY);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

/** 估算当前状态占用大小（字节）；图片 dataURL 是主要体积来源 */
export function estimateSize(state: AppState): number {
  const json = JSON.stringify(state);
  return new Blob([json]).size;
}

/** 字节 → 可读字符串 */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export { todayDate };
