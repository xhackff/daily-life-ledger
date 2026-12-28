import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';

interface PlaceholderProps {
  title: string;
  hint?: string;
}

/** 业务页面占位：保证路由与构建通过，具体功能由后续并行任务实现 */
export function Placeholder({ title, hint }: PlaceholderProps) {
  return (
    <Card>
      <EmptyState title={`${title} · 模块建设中`} hint={hint ?? '该页面功能将在后续版本实现。'} />
    </Card>
  );
}
