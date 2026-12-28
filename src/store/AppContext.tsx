import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type {
  AppState,
  CollectionItem,
  CollectionName,
  FontScale,
  Id,
} from '@/types';
import {
  clearAll,
  createEmptyState,
  estimateSize,
  loadState,
  saveState,
} from '@/lib/db';
import { genId } from '@/lib/ids';
import { nowISO } from '@/lib/format';

interface AppContextValue {
  state: AppState;
  /** 整体替换状态（导入备份用） */
  setState: (next: AppState) => void;
  /** 新增或更新某集合中的一条记录（按 id 匹配） */
  upsert: <C extends CollectionName>(collection: C, item: CollectionItem<C>) => void;
  /** 按 id 删除某集合中的一条记录 */
  remove: (collection: CollectionName, id: Id) => void;
  /** 按 id 查询一条记录 */
  getById: <C extends CollectionName>(collection: C, id: Id) => CollectionItem<C> | undefined;
  /** 合并更新设置 */
  updateSettings: (patch: Partial<AppState['settings']>) => void;
  /** 切换字号档位（即时生效并持久化） */
  setFontScale: (scale: FontScale) => void;
  /** 导入备份状态（整体覆盖） */
  importState: (next: AppState) => void;
  /** 清空全部本地数据并重置为空状态 */
  resetAll: () => Promise<void>;
  /** 当前状态估算占用字节数 */
  storageEstimate: number;
  /** 数据是否已从本地库加载完成 */
  loaded: boolean;
}

const AppContext = createContext<AppContextValue | null>(null);

function applyFontScale(scale: FontScale) {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.fontScale = scale;
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setStateInternal] = useState<AppState>(() => createEmptyState());
  const [loaded, setLoaded] = useState(false);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    let cancelled = false;
    loadState()
      .then((loadedState) => {
        if (cancelled) return;
        setStateInternal(loadedState);
        applyFontScale(loadedState.settings.fontScale);
        setLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const persist = useCallback((next: AppState) => {
    setStateInternal(next);
    void saveState(next);
  }, []);

  const setState = useCallback(
    (next: AppState) => persist(next),
    [persist],
  );

  const upsert = useCallback(
    <C extends CollectionName>(collection: C, item: CollectionItem<C>) => {
      const current = stateRef.current;
      const list = current[collection] as CollectionItem<C>[];
      const exists = list.some((entry) => (entry as { id: Id }).id === (item as { id: Id }).id);
      const nextList = exists
        ? list.map((entry) =>
            (entry as { id: Id }).id === (item as { id: Id }).id ? item : entry,
          )
        : [...list, item];
      persist({ ...current, [collection]: nextList });
    },
    [persist],
  );

  const remove = useCallback(
    (collection: CollectionName, id: Id) => {
      const current = stateRef.current;
      const list = current[collection] as { id: Id }[];
      const nextList = list.filter((entry) => entry.id !== id);
      persist({ ...current, [collection]: nextList });
    },
    [persist],
  );

  const getById = useCallback(
    <C extends CollectionName>(collection: C, id: Id): CollectionItem<C> | undefined => {
      const list = stateRef.current[collection] as CollectionItem<C>[];
      return list.find((entry) => (entry as { id: Id }).id === id);
    },
    [],
  );

  const updateSettings = useCallback(
    (patch: Partial<AppState['settings']>) => {
      const current = stateRef.current;
      persist({ ...current, settings: { ...current.settings, ...patch } });
    },
    [persist],
  );

  const setFontScale = useCallback(
    (scale: FontScale) => {
      applyFontScale(scale);
      updateSettings({ fontScale: scale });
    },
    [updateSettings],
  );

  const importState = useCallback(
    (next: AppState) => {
      persist(next);
      applyFontScale(next.settings.fontScale);
    },
    [persist],
  );

  const resetAll = useCallback(async () => {
    await clearAll();
    const empty = createEmptyState();
    persist(empty);
    applyFontScale(empty.settings.fontScale);
  }, [persist]);

  const storageEstimate = useMemo(() => estimateSize(state), [state]);

  const value: AppContextValue = {
    state,
    setState,
    upsert,
    remove,
    getById,
    updateSettings,
    setFontScale,
    importState,
    resetAll,
    storageEstimate,
    loaded,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp 必须在 AppProvider 内使用');
  return ctx;
}

/** 新建记录的时间戳辅助：返回带 createdAt/updatedAt 的当前 ISO */
export function nowStamps() {
  const now = nowISO();
  return { createdAt: now, updatedAt: now };
}

export { genId };
