import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Card, CardTitle } from '@/components/ui/card';
import { AppButton } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useApp } from '@/store/AppContext';
import { exportBackup } from '@/lib/services';
import { parseImportJSON, formatBytes } from '@/lib/db';
import type { AppState } from '@/types';

export function BackupCard() {
  const { state, importState, storageEstimate } = useApp();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<AppState | null>(null);
  const navigate = useNavigate();

  const handleExport = async () => {
    try {
      const res = await exportBackup(state);
      toast.success(`备份已导出：${res.fileName}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '导出备份失败');
    }
  };

  const handleFile = async (file: File) => {
    try {
      const next = parseImportJSON(await file.text());
      setPending(next);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '备份文件无法识别');
    }
  };

  const confirmImport = () => {
    if (!pending) return;
    importState(pending);
    setPending(null);
    toast.success('备份数据已恢复');
  };

  return (
    <Card>
      <CardTitle>本机数据备份</CardTitle>
      <p className="mb-[var(--gap)] text-[var(--fs-sm)] text-[var(--muted-foreground)]">
        所有数据仅保存在本机，卸载 App 会丢失；请定期导出 JSON 备份留存。当前占用：
        {formatBytes(storageEstimate)}。字号档位等更多设置可前往设置页调整。
      </p>
      <div className="flex flex-wrap gap-[var(--gap)]">
        <AppButton variant="primary" onClick={handleExport}>
          导出备份（JSON）
        </AppButton>
        <AppButton variant="outline" onClick={() => fileRef.current?.click()}>
          从备份恢复
        </AppButton>
        <AppButton variant="ghost" onClick={() => navigate('/settings')}>
          前往设置页
        </AppButton>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFile(file);
          e.target.value = '';
        }}
      />
      <ConfirmDialog
        open={pending !== null}
        title="恢复备份"
        description="导入将整体覆盖本机当前全部记录，确定继续恢复吗？"
        confirmText="恢复"
        onConfirm={confirmImport}
        onCancel={() => setPending(null)}
      />
    </Card>
  );
}
