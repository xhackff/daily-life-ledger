import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardTitle } from '@/components/ui/card';
import { AppButton } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useApp } from '@/store/AppContext';
import { exportBackup } from '@/lib/services';
import { parseImportJSON, formatBytes } from '@/lib/db';
import type { FontScale } from '@/types';
import { cn } from '@/lib/utils';

const FONT_OPTIONS: { value: FontScale; label: string; desc: string }[] = [
  { value: 'standard', label: '标准', desc: '16px 基准，界面紧凑' },
  { value: 'large', label: '大', desc: '17px 基准，默认推荐' },
  { value: 'xlarge', label: '特大', desc: '18px 基准，弱视力场景' },
];

export function SettingsPage() {
  const navigate = useNavigate();
  const { state, setFontScale, importState, resetAll, storageEstimate } = useApp();
  const fileRef = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const scale = state.settings.fontScale;

  const handleExport = async () => {
    try {
      const res = await exportBackup(state);
      toast.success(`备份已导出：${res.fileName}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '导出备份失败');
    }
  };

  const handleImportFile = async (file: File) => {
    try {
      const text = await file.text();
      const next = parseImportJSON(text);
      importState(next);
      toast.success('备份已恢复');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '备份文件无法识别');
    }
  };

  const handleReset = async () => {
    await resetAll();
    setConfirmReset(false);
    toast.success('本地数据已清空并重置');
  };

  return (
    <div className="flex flex-col gap-[var(--gap)]">
      {/* 字号档位 */}
      <Card>
        <CardTitle>字号大小</CardTitle>
        <p className="mb-[var(--gap)] text-[var(--fs-sm)] text-[var(--muted-foreground)]">
          切换后全局即时生效，并自动保存；重启 App 后保持当前档位。默认「大」档。
        </p>
        <div className="grid grid-cols-3 gap-[var(--gap)]">
          {FONT_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setFontScale(opt.value)}
              className={cn(
                'lf-control flex flex-col items-center justify-center rounded-[var(--radius)] border px-2 py-3',
                scale === opt.value
                  ? 'border-[var(--primary)] bg-[var(--primary)] text-white'
                  : 'border-[var(--border)] bg-white text-[var(--foreground)]',
              )}
            >
              <span className="text-[var(--fs-md)] font-semibold">{opt.label}</span>
              <span
                className={cn(
                  'text-[var(--fs-xs)]',
                  scale === opt.value ? 'text-white/80' : 'text-[var(--muted-foreground)]',
                )}
              >
                {opt.desc}
              </span>
            </button>
          ))}
        </div>
      </Card>

      {/* 数据备份与恢复 */}
      <Card>
        <CardTitle>数据备份与恢复</CardTitle>
        <p className="mb-[var(--gap)] text-[var(--fs-sm)] text-[var(--muted-foreground)]">
          所有数据仅保存在本机；导出 JSON 备份可转移到其他设备或留存。当前占用：
          {formatBytes(storageEstimate)}。
        </p>
        <div className="flex flex-wrap gap-[var(--gap)]">
          <AppButton variant="primary" onClick={handleExport}>
            导出备份（JSON）
          </AppButton>
          <AppButton variant="outline" onClick={() => fileRef.current?.click()}>
            从备份恢复
          </AppButton>
          <AppButton variant="danger" onClick={() => setConfirmReset(true)}>
            清空全部数据
          </AppButton>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleImportFile(file);
            e.target.value = '';
          }}
        />
      </Card>

      {/* 关于 */}
      <Card>
        <CardTitle>关于</CardTitle>
        <dl className="flex flex-col gap-2 text-[var(--fs-base)]">
          <div className="flex justify-between">
            <dt className="text-[var(--muted-foreground)]">应用名称</dt>
            <dd>雨中客日常台账</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-[var(--muted-foreground)]">版本</dt>
            <dd className="tabular-nums">0.2.1（versionCode 3）</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-[var(--muted-foreground)]">包名</dt>
            <dd className="tabular-nums">com.daily.ledger</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-[var(--muted-foreground)]">数据存储</dt>
            <dd>本机 IndexedDB，无账号、无云端同步</dd>
          </div>
        </dl>
        <p className="mt-[var(--gap)] text-[var(--fs-sm)] text-[var(--muted-foreground)]">
          本应用记录的血压、用药等内容仅作个人备忘，不构成医疗诊断；如有明显不适请咨询医生。
        </p>
      </Card>

      <ConfirmDialog
        open={confirmReset}
        title="清空全部数据"
        description="将删除本机全部日结打卡、收支记录与小票凭证、网购订单与取件码，以及血压、用药、喝水等健康记录，且无法恢复。确定继续吗？"
        confirmText="确认清空"
        danger
        onConfirm={handleReset}
        onCancel={() => setConfirmReset(false)}
      />

      <AppButton
        size="lg"
        onClick={() => navigate('/today')}
        className="sticky bottom-4 mt-[var(--gap)] w-full min-h-12"
      >
        <ArrowLeft size={22} />
        返回首页
      </AppButton>
    </div>
  );
}
