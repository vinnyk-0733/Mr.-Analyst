import { useMemo } from 'react';
import { motion } from 'framer-motion';
import ReactECharts from 'echarts-for-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { ChartInstruction } from '@/lib/mock-llm';
import { aggregateData } from '@/lib/aggregation';

interface EChartsRendererProps {
  data: Record<string, any>[];
  instruction: ChartInstruction;
}

export default function EChartsRenderer({ data, instruction }: EChartsRendererProps) {
  const { chart, x, y, group_by, aggregation } = instruction;

  const aggregated = useMemo(() => aggregateData(data, instruction), [data, instruction]);

  const getOption = () => {
    const textColor = 'hsl(var(--foreground))';
    const borderColor = 'hsl(var(--border))';

    switch (chart) {
      case 'histogram': {
        const values = data.map(r => Number(r[x])).filter(v => !isNaN(v));
        const bins = instruction.bins || 10;
        const min = Math.min(...values);
        const max = Math.max(...values);
        const binWidth = (max - min) / bins;
        const histData: number[] = new Array(bins).fill(0);
        values.forEach(v => {
          const idx = Math.min(Math.floor((v - min) / binWidth), bins - 1);
          histData[idx]++;
        });
        const labels = histData.map((_, i) => `${Math.round(min + i * binWidth)}-${Math.round(min + (i + 1) * binWidth)}`);

        return {
          tooltip: { trigger: 'axis', backgroundColor: 'hsl(var(--card))', textStyle: { color: 'hsl(var(--card-foreground))' }, borderColor: 'hsl(var(--border))' },
          xAxis: { type: 'category', data: labels, axisLabel: { color: textColor, rotate: 30 } },
          yAxis: { type: 'value', axisLabel: { color: textColor } },
          series: [{ type: 'bar', data: histData, itemStyle: { color: 'hsl(250, 80%, 60%)' } }],
          grid: { containLabel: true, left: 20, right: 20, bottom: 20 },
        };
      }

      case 'box': {
        const groups = Array.from(new Set(aggregated.map(r => String(r[x]))));
        const boxData = groups.map(g => {
          const vals = data.filter(r => String(r[x]) === g).map(r => Number(r[y])).filter(v => !isNaN(v)).sort((a, b) => a - b);
          if (vals.length < 5) return [0, 0, 0, 0, 0];
          const q1 = vals[Math.floor(vals.length * 0.25)];
          const q2 = vals[Math.floor(vals.length * 0.5)];
          const q3 = vals[Math.floor(vals.length * 0.75)];
          return [Math.min(...vals), q1, q2, q3, Math.max(...vals)];
        });

        return {
          tooltip: { trigger: 'item', backgroundColor: 'hsl(var(--card))', textStyle: { color: 'hsl(var(--card-foreground))' }, borderColor: 'hsl(var(--border))' },
          xAxis: { type: 'category', data: groups, axisLabel: { color: textColor } },
          yAxis: { type: 'value', axisLabel: { color: textColor } },
          series: [{ type: 'boxplot', data: boxData, itemStyle: { color: 'hsl(190, 80%, 50%)', borderColor: 'hsl(250, 80%, 60%)' } }],
          grid: { containLabel: true, left: 20, right: 20, bottom: 20 },
        };
      }

      case 'heatmap': {
        const xCategories = Array.from(new Set(data.map(r => String(r[x]))));
        const yCategories = Array.from(new Set(data.map(r => String(r[group_by || y]))));
        const heatData: [number, number, number][] = [];

        xCategories.forEach((xCat, xi) => {
          yCategories.forEach((yCat, yi) => {
            const vals = data
              .filter(r => String(r[x]) === xCat && String(r[group_by || y]) === yCat)
              .map(r => Number(r[y]))
              .filter(v => !isNaN(v));
            const val = vals.length > 0 ? vals.reduce((a, b) => a + b, 0) : 0;
            heatData.push([xi, yi, Math.round(val)]);
          });
        });

        const maxVal = Math.max(...heatData.map(d => d[2]), 1);

        return {
          tooltip: { position: 'top', backgroundColor: 'hsl(var(--card))', textStyle: { color: 'hsl(var(--card-foreground))' }, borderColor: 'hsl(var(--border))' },
          xAxis: { type: 'category', data: xCategories, axisLabel: { color: textColor, rotate: 30 } },
          yAxis: { type: 'category', data: yCategories, axisLabel: { color: textColor } },
          visualMap: { min: 0, max: maxVal, calculable: true, orient: 'horizontal', left: 'center', bottom: 0, inRange: { color: ['#f0f0ff', '#7c5cfc'] } },
          series: [{ type: 'heatmap', data: heatData, label: { show: true, fontSize: 10 } }],
          grid: { containLabel: true, left: 20, right: 20, bottom: 60, top: 20 },
        };
      }

      default:
        return {};
    }
  };

  if (!['histogram', 'box', 'heatmap'].includes(chart)) return null;

  return (
    <motion.div
      className="glass-card rounded-xl p-6"
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5 }}
    >
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-display font-semibold capitalize">{chart} Chart</h3>
        <span className="text-xs text-muted-foreground">
          {x} {group_by ? `by ${group_by}` : ''} ({aggregation})
        </span>
      </div>
      <ReactECharts option={getOption()} style={{ height: 350 }} />
    </motion.div>
  );
}
