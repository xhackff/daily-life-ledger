import type { PriceUnit, WeightUnit } from '@/types';

/* ─────────────────────────────────────────────────────────────
   端侧识别辅助（纯本地，不上传云端）
   - zxing：解码条码 / 二维码，只取编码，不推断价格
   - tesseract.js：尽力提取数字与文本，失败静默降级为手动填写
   - 所有识别结果均可人工修改；金额以用户最终确认为准，禁止编造
   ───────────────────────────────────────────────────────────── */

export interface WeighLabelGuess {
  weight: number | null;
  weightUnit: WeightUnit;
  unitPrice: number | null;
  priceUnit: PriceUnit;
  quantity: number | null;
  total: number | null;
}

/** 把 dataUrl 载入 HTMLImageElement */
function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('图片加载失败'));
    img.src = dataUrl;
  });
}

/** 解码条码 / 二维码；失败返回 null，不抛未捕获异常 */
export async function decodeBarcode(dataUrl: string): Promise<string | null> {
  try {
    const { BrowserMultiFormatReader } = await import('@zxing/library');
    const reader = new BrowserMultiFormatReader();
    const img = await loadImage(dataUrl);
    const result = await reader.decodeFromImageElement(img);
    return result?.getText() ?? null;
  } catch {
    return null;
  }
}

/** 端侧 OCR：返回识别原文；任何失败都返回空字符串，不阻塞保存 */
export async function recognizeText(dataUrl: string): Promise<string> {
  try {
    const { createWorker } = await import('tesseract.js');
    const worker = await createWorker('chi_sim+eng');
    const { data } = await worker.recognize(dataUrl);
    await worker.terminate();
    return (data.text ?? '').trim();
  } catch {
    return '';
  }
}

/**
 * 生成一张仅用于识别的增强副本（对比度 / 亮度提升）。
 * 不覆盖原图；保存到记录里的仍是压缩后的原始照片。
 */
export function enhanceForRecognition(
  dataUrl: string,
  contrast = 1.35,
  brightness = 1.08,
): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve(dataUrl);
      ctx.filter = `contrast(${contrast}) brightness(${brightness})`;
      ctx.drawImage(img, 0, 0);
      resolve(canvas.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

function firstNumber(re: RegExp, text: string): number | null {
  const m = text.match(re);
  if (!m) return null;
  const n = Number.parseFloat(m[1].replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
}

/** 从 OCR 原文粗解析称重标签字段；解析不到留空，不硬猜 */
export function parseWeighLabel(text: string): WeighLabelGuess {
  const clean = text.replace(/\s+/g, ' ');

  // 重量：如 0.850 kg / 850 g / 净重 1.234
  let weight: number | null = null;
  let weightUnit: WeightUnit = 'kg';
  const gMatch = clean.match(/(\d+(?:\.\d+)?)\s*g\b/i);
  const kgMatch = clean.match(/(\d+(?:\.\d+)?)\s*kg\b/i);
  if (gMatch) {
    weight = Number.parseFloat(gMatch[1]);
    weightUnit = 'g';
  } else if (kgMatch) {
    weight = Number.parseFloat(kgMatch[1]);
    weightUnit = 'kg';
  } else {
    weight = firstNumber(/净重\s*(\d+(?:\.\d+)?)/, clean);
  }

  // 单价：如 12.80/kg、单价 12.80、¥12.80/kg
  let unitPrice: number | null = null;
  let priceUnit: PriceUnit = 'kg';
  const perKg = clean.match(/(\d+(?:\.\d+)?)\s*\/\s*kg/i);
  const perG = clean.match(/(\d+(?:\.\d+)?)\s*\/\s*g\b/i);
  const priceOnly = clean.match(/单价\s*(\d+(?:\.\d+)?)/);
  if (perKg) {
    unitPrice = Number.parseFloat(perKg[1]);
    priceUnit = 'kg';
  } else if (perG) {
    unitPrice = Number.parseFloat(perG[1]);
    priceUnit = 'g';
  } else if (priceOnly) {
    unitPrice = Number.parseFloat(priceOnly[1]);
    priceUnit = 'kg';
  }

  // 数量：件数（与重量分开记录）
  const quantity = firstNumber(/数量\s*(\d+(?:\.\d+)?)/, clean);

  // 总价：合计 / 金额 / 总价 后的数字
  const total = firstNumber(/(?:合计|金额|总价|应付)\s*¥?\s*(\d+(?:\.\d+)?)/, clean);

  return { weight, weightUnit, unitPrice, priceUnit, quantity, total };
}

/** 称重计价：重量 + 单价 → 总价；kg 直接乘，g 先换算为 kg */
export function computeWeighTotal(
  weight: number | null,
  weightUnit: WeightUnit,
  unitPrice: number | null,
  priceUnit: PriceUnit,
): number | null {
  if (weight === null || unitPrice === null) return null;
  const weightKg = weightUnit === 'g' ? weight / 1000 : weight;
  const pricePerKg = priceUnit === 'g' ? unitPrice * 1000 : unitPrice;
  const total = weightKg * pricePerKg;
  return Number.isFinite(total) ? Math.round(total * 100) / 100 : null;
}

/** 生成给用户看的计价公式文案 */
export function weighFormulaText(
  weight: number | null,
  weightUnit: WeightUnit,
  unitPrice: number | null,
  priceUnit: PriceUnit,
  total: number | null,
): string {
  if (weight === null || unitPrice === null || total === null) return '';
  const w = `${weight.toFixed(weightUnit === 'g' ? 0 : 3)}${weightUnit}`;
  const p = `${unitPrice.toFixed(2)}元/${priceUnit}`;
  return `${w} × ${p} = ${total.toFixed(2)}元`;
}
