import { useEffect, useState } from 'react';

/**
 * 读取根 CSS 变量 --chart-fs（图表字号随三档字号联动），
 * 字号档位切换时通过监听 <html data-font-scale> 变化刷新。
 */
export function useChartFs(): number {
  const [fs, setFs] = useState(13);

  useEffect(() => {
    const read = () => {
      const raw = getComputedStyle(document.documentElement)
        .getPropertyValue('--chart-fs')
        .trim();
      const n = parseFloat(raw);
      setFs(Number.isFinite(n) ? n : 13);
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-font-scale'],
    });
    return () => observer.disconnect();
  }, []);

  return fs;
}
