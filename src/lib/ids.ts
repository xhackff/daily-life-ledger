import type { Id } from '@/types';

/** 生成本地唯一 id：时间戳（36 进制）+ 随机串 */
export function genId(): Id {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 10);
  return `${ts}${rand}`;
}
