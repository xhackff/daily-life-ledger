import type { ISODateTime, Transaction, TxType } from '@/types';

/* ─────────────────────────────────────────────────────────────
   本地疑似重复记账检测（只提醒，不硬拦截）
   - 纯函数，便于测试；不依赖 React / Context
   - 仅比对 transactions；不做云端比对、不做账号关联
   - 金额相同绝不能单独触发重复判定，必须叠加下列任一指纹
   ───────────────────────────────────────────────────────────── */

/** 创建时间相差 ≤ 30 分钟视为时间相近（毫秒；常量抽出便于以后调整） */
export const DUPLICATE_WINDOW_MS = 30 * 60 * 1000;

/** 弹窗最多展示的候选条数 */
export const MAX_DUPLICATE_CANDIDATES = 3;

/** 命中规则分类 */
export type DuplicateMatchKind = 'image' | 'barcode' | 'similarity';

export interface DuplicateCandidate {
  /** 已有记录 */
  tx: Transaction;
  /** 命中的规则 */
  matched: DuplicateMatchKind[];
  /** 给用户看的命中原因（中文） */
  reasons: string[];
}

/** 待保存记录的判定输入（草稿即可，无需先 upsert） */
export interface DuplicateDraft {
  /** 编辑时传入自身 id，比对时排除；新建留空 */
  id?: string | null;
  type: TxType;
  category: string;
  merchant: string;
  amount: number;
  occurredAt: ISODateTime;
  barcode?: string;
  receiptImage?: string | null;
  /** 新建记录的创建时间缺省取当前时间；编辑时可传已有 createdAt */
  createdAt?: ISODateTime;
}

function roundMoney(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
}

/** 本地日期 YYYY-MM-DD（按设备本地时区）；无法解析返回空串 */
function localDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (x: number) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** 商家名归一化：小写、去空白与常见标点括号，便于宽松比对 */
function normalizeMerchant(name: string): string {
  return (name ?? '')
    .toLowerCase()
    .replace(/[\s()（）\[\]【】{}「」，,。.、:：;；'"“”!?！?~～/_\-]+/g, '');
}

/**
 * 计算凭证图片的 SHA-256 指纹（hex）。
 * 仅对完全相同的图片字节生效；相似图（重拍 / 裁剪 / 调光）本版不做感知哈希(pHash)。
 * 任何失败（无 crypto.subtle、图片损坏、解码异常）返回 null，该规则静默跳过。
 */
export async function imageFingerprint(dataUrl: string | null | undefined): Promise<string | null> {
  if (!dataUrl) return null;
  try {
    const comma = dataUrl.indexOf(',');
    const base64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
    if (!base64) return null;
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    if (typeof crypto === 'undefined' || !crypto.subtle) return null;
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    return null;
  }
}

/**
 * 在已有 transactions 中找出疑似重复候选。
 * 规则（满足任一即候选；金额相同不单独触发）：
 *  1. 图片完全相同：dataURL 字节 SHA-256 一致；
 *  2. 条码 / 二维码原文相同（去空格后非空且一致）；
 *  3. 订单号相同：Transaction 类型当前未定义订单号字段，按契约跳过，不硬造字段；
 *  4. 高度相似：同收支方向、同本地日期、归一化商家相同、金额到分相等、分类相同，
 *     且两条记录创建时间相差 ≤ DUPLICATE_WINDOW_MS。
 *
 * 检测过程中任何异常都由调用方降级为直接保存；本函数内部对单条记录失败做隔离。
 */
export async function findDuplicateCandidates(
  draft: DuplicateDraft,
  list: Transaction[],
): Promise<DuplicateCandidate[]> {
  const ownId = draft.id ?? null;
  const draftHash = await imageFingerprint(draft.receiptImage);
  const draftBarcode = (draft.barcode ?? '').trim();
  const draftDay = localDate(draft.occurredAt);
  const draftMerchant = normalizeMerchant(draft.merchant);
  const draftAmount = roundMoney(draft.amount);
  const draftCreated = draft.createdAt ? new Date(draft.createdAt).getTime() : Date.now();

  const results: DuplicateCandidate[] = [];

  for (const ex of list) {
    if (ownId && ex.id === ownId) continue;
    const matched: DuplicateMatchKind[] = [];
    const reasons: string[] = [];

    // 规则 1：完全相同图片指纹
    if (draftHash && ex.receiptImage) {
      try {
        const exHash = await imageFingerprint(ex.receiptImage);
        if (exHash && exHash === draftHash) {
          matched.push('image');
          reasons.push('照片完全相同（SHA-256 指纹一致）');
        }
      } catch {
        // 单条图片指纹失败不影响其他规则
      }
    }

    // 规则 2：条码 / 二维码原文相同
    if (draftBarcode && ex.barcode?.trim() && ex.barcode.trim() === draftBarcode) {
      matched.push('barcode');
      reasons.push('条码 / 二维码相同');
    }

    // 规则 3：订单号 —— Transaction 无 orderNo 字段，跳过

    // 规则 4：高度相似（时间窗口内）
    const sameType = ex.type === draft.type;
    const sameDay = draftDay !== '' && localDate(ex.occurredAt) === draftDay;
    const sameMerchant = draftMerchant !== '' && normalizeMerchant(ex.merchant) === draftMerchant;
    const sameAmount = roundMoney(ex.amount) === draftAmount;
    const sameCategory = ex.category === draft.category;
    if (sameType && sameDay && sameMerchant && sameAmount && sameCategory) {
      const exTime = new Date(ex.createdAt).getTime();
      if (Number.isFinite(exTime) && Math.abs(draftCreated - exTime) <= DUPLICATE_WINDOW_MS) {
        matched.push('similarity');
        reasons.push('同日、同商家、同金额、同分类，且创建时间相隔 ≤30 分钟');
      }
    }

    if (matched.length > 0) results.push({ tx: ex, matched, reasons });
  }

  results.sort((a, b) => b.tx.createdAt.localeCompare(a.tx.createdAt));
  return results.slice(0, MAX_DUPLICATE_CANDIDATES);
}
