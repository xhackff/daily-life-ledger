import { Capacitor } from '@capacitor/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { AppState } from '@/types';
import { exportJSON, formatBytes } from '@/lib/db';

/* ─────────────────────────────────────────────────────────────
   原生能力封装（Capacitor 6，插件版本 ^6 兼容）
   说明：除特别标注外，以下能力在浏览器（Web）环境以安全 no-op /
   降级方式运行；系统通知、系统分享、文件选择等行为仅在安卓真机
   上真实生效，未在 vivo / iQOO 真机完成验证（见 CONTRACT 限制清单）。
   ───────────────────────────────────────────────────────────── */

const isNative = Capacitor.isNativePlatform();

const MAX_WIDTH = 1280;
const JPEG_QUALITY = 0.8;

/** 压缩图片为 JPEG dataURL：按最大宽度等比缩放，长边不超过 1280 */
export async function compressImage(dataUrl: string): Promise<string> {
  if (!dataUrl.startsWith('data:image')) return dataUrl;
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('图片加载失败'));
    el.src = dataUrl;
  });
  let { width, height } = img;
  if (width > MAX_WIDTH) {
    const ratio = MAX_WIDTH / width;
    width = MAX_WIDTH;
    height = Math.round(height * ratio);
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', JPEG_QUALITY);
}

export interface PickImageResult {
  dataUrl: string;
  sizeBytes: number;
}

/** 拍照或从相册选择；返回压缩后的 JPEG dataURL */
export async function pickImage(source: CameraSource = CameraSource.Prompt): Promise<PickImageResult> {
  if (!isNative) {
    // Web 降级：走原生 <input type=file>，由页面组件实现兜底选择
    throw new Error('当前为浏览器环境，请使用页面内文件选择入口。');
  }
  const photo = await Camera.getPhoto({
    source,
    resultType: CameraResultType.DataUrl,
    quality: 90,
    width: MAX_WIDTH,
    correctOrientation: true,
  });
  const raw = photo.dataUrl ?? '';
  const compressed = await compressImage(raw);
  return { dataUrl: compressed, sizeBytes: new Blob([compressed]).size };
}

export interface SharePayload {
  title?: string;
  text?: string;
  /** JPEG dataURL（与 text 二选一或同时提供；优先系统分享兜底） */
  image?: string;
}

/** 系统分享图片或文本；不保证能直接打开豆包对话页，失败时返回 false */
export async function sharePayload(payload: SharePayload): Promise<boolean> {
  try {
    if (!isNative) {
      if (payload.text) await navigator.clipboard?.writeText(payload.text);
      return false;
    }
    await Share.share({
      title: payload.title,
      text: payload.text,
      url: payload.image,
    });
    return true;
  } catch {
    // 用户取消分享或系统不支持，均视为未成功
    return false;
  }
}

/* ───────────────────────── 备份文件导出 / 导入 ───────────────────────── */

/** 导出备份：安卓写入文档目录并触发分享；Web 生成下载链接 */
export async function exportBackup(state: AppState): Promise<{ fileName: string; sizeBytes: number }> {
  const json = exportJSON(state);
  const sizeBytes = new Blob([json]).size;
  const fileName = `雨中客日常台账备份-${new Date().toISOString().slice(0, 10)}.json`;

  if (isNative) {
    await Filesystem.writeFile({
      path: fileName,
      directory: Directory.Documents,
      data: json,
      encoding: Encoding.UTF8,
    });
    await Share.share({ title: '导出雨中客日常台账备份', text: json.slice(0, 200), url: undefined });
  } else {
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }
  return { fileName, sizeBytes };
}

export { formatBytes };

/* ───────────────────────── 本地通知（安卓真机生效，Web no-op） ───────────────────────── */

export interface NotifyPermissionResult {
  granted: boolean;
  note: string;
}

/** 请求通知权限；Web 环境直接返回未授权占位 */
export async function requestNotificationPermission(): Promise<NotifyPermissionResult> {
  if (!isNative) return { granted: false, note: '浏览器环境不支持系统通知（安卓真机生效，未验证）' };
  try {
    const r = await LocalNotifications.requestPermissions();
    return { granted: r.display === 'granted', note: '' };
  } catch (e) {
    return { granted: false, note: e instanceof Error ? e.message : '通知权限请求失败' };
  }
}

export interface ScheduleOptions {
  /** 通知 id（同一 id 重复调度会覆盖） */
  notifyId: number;
  title: string;
  body: string;
  /** 触发时间；不传则立即触发占位 */
  at?: Date;
}

/** 调度一条本地通知；Web 环境为空操作 */
export async function scheduleNotification(opts: ScheduleOptions): Promise<void> {
  if (!isNative) return;
  await LocalNotifications.schedule({
    notifications: [
      {
        id: opts.notifyId,
        title: opts.title,
        body: opts.body,
        schedule: opts.at ? { at: opts.at } : undefined,
        smallIcon: 'ic_stat_icon_config_sample',
      },
    ],
  });
}

/** 取消全部本地通知；Web 环境为空操作 */
export async function cancelAllNotifications(): Promise<void> {
  if (!isNative) return;
  await LocalNotifications.cancel(await LocalNotifications.getPending());
}
