import { useMemo } from 'react';
import { motion } from 'framer-motion';
import ReactECharts from 'echarts-for-react';
import type { ChartInstruction } from '@/lib/mock-llm';
import { aggregateValues, applyFilters } from '@/lib/aggregation';

interface EChartsRendererProps {
  data: Record<string, any>[];
  instruction: ChartInstruction;
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

function sortCategories(cats: string[], sortOrder?: 'asc' | 'desc' | 'none' | null): string[] {
  const copy = [...cats];
  const allNumeric = copy.length > 0 && copy.every(c => c !== '' && !isNaN(Number(c)));
  if (sortOrder === 'desc') {
    return copy.sort((a, b) => (allNumeric ? Number(b) - Number(a) : b.localeCompare(a)));
  }
  if (sortOrder === 'asc' || allNumeric) {
    return copy.sort((a, b) => (allNumeric ? Number(a) - Number(b) : a.localeCompare(b)));
  }
  return copy;
}

function formatEdge(v: number, binWidth: number): string {
  if (binWidth >= 5) return String(Math.round(v));
  if (binWidth >= 0.5) return v.toFixed(1);
  return v.toFixed(2);
}

export default function EChartsRenderer({ data, instruction }: EChartsRendererProps) {
  const { chart, x, y, group_by, aggregation, filters, sort } = instruction;

  const filteredData = useMemo(() => applyFilters(data, filters), [data, filters]);

  const getOption = () => {
    const textColor = 'hsl(var(--foreground))';

    switch (chart) {
      case 'histogram': {
        const numericValues = filteredData.map(r => Number(r[x])).filter(v => !isNaN(v));

        // If user switched a categorical x-axis to histogram, show category frequency counts
        if (numericValues.length === 0) {
          const counts = new Map<string, number>();
          filteredData.forEach(r => {
            const label = String(r[x] ?? 'Unknown');
            counts.set(label, (counts.get(label) ?? 0) + 1);
          });
          const labels = Array.from(counts.keys());
          const histData = labels.map(l => counts.get(l) ?? 0);

          return {
            tooltip: { trigger: 'axis', backgroundColor: 'hsl(var(--card))', textStyle: { color: 'hsl(var(--card-foreground))' }, borderColor: 'hsl(var(--border))' },
            xAxis: { type: 'category', data: labels, axisLabel: { color: textColor, rotate: 30 } },
            yAxis: { type: 'value', axisLabel: { color: textColor } },
            series: [{ type: 'bar', data: histData, itemStyle: { color: 'hsl(250, 80%, 60%)' } }],
            grid: { containLabel: true, left: 20, right: 20, bottom: 20 },
          };
        }

        const min = Math.min(...numericValues);
        const max = Math.max(...numericValues);

        if (min === max) {
          return {
            tooltip: { trigger: 'axis', backgroundColor: 'hsl(var(--card))', textStyle: { color: 'hsl(var(--card-foreground))' }, borderColor: 'hsl(var(--border))' },
            xAxis: { type: 'category', data: [String(min)], axisLabel: { color: textColor } },
            yAxis: { type: 'value', axisLabel: { color: textColor } },
            series: [{ type: 'bar', data: [numericValues.length], itemStyle: { color: 'hsl(250, 80%, 60%)' } }],
            grid: { containLabel: true, left: 20, right: 20, bottom: 20 },
          };
        }

        const bins = Math.max(1, Math.min(instruction.bins || 10, numericValues.length));
        const binWidth = (max - min) / bins;
        const histData: number[] = new Array(bins).fill(0);
        numericValues.forEach(v => {
          const idx = Math.min(Math.floor((v - min) / binWidth), bins - 1);
          histData[idx]++;
        });
        const labels = histData.map(
          (_, i) => `${formatEdge(min + i * binWidth, binWidth)}-${formatEdge(min + (i + 1) * binWidth, binWidth)}`
        );

        return {
          tooltip: { trigger: 'axis', backgroundColor: 'hsl(var(--card))', textStyle: { color: 'hsl(var(--card-foreground))' }, borderColor: 'hsl(var(--border))' },
          xAxis: { type: 'category', data: labels, axisLabel: { color: textColor, rotate: 30 } },
          yAxis: { type: 'value', axisLabel: { color: textColor } },
          series: [{ type: 'bar', data: histData, itemStyle: { color: 'hsl(250, 80%, 60%)' } }],
          grid: { containLabel: true, left: 20, right: 20, bottom: 20 },
        };
      }

      case 'box': {
        const yKey = y || x;
        const rawGroups = Array.from(new Set(filteredData.map(r => String(r[x] ?? 'Unknown'))));
        const groups = sortCategories(rawGroups, sort);
        const boxData = groups.map(g => {
          const vals = filteredData
            .filter(r => String(r[x] ?? 'Unknown') === g)
            .map(r => Number(r[yKey]))
            .filter(v => !isNaN(v))
            .sort((a, b) => a - b);
          if (vals.length === 0) return [0, 0, 0, 0, 0];
          const q1 = Math.round(quantile(vals, 0.25) * 100) / 100;
          const q2 = Math.round(quantile(vals, 0.5) * 100) / 100;
          const q3 = Math.round(quantile(vals, 0.75) * 100) / 100;
          return [vals[0], q1, q2, q3, vals[vals.length - 1]];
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
        const yDim = group_by || y || x;
        const yMeasure = y || x;
        const xCategories = sortCategories(
          Array.from(new Set(filteredData.map(r => String(r[x] ?? 'Unknown')))),
          sort
        );
        const yCategories = sortCategories(
          Array.from(new Set(filteredData.map(r => String(r[yDim] ?? 'Unknown')))),
          'asc'
        );
        const heatData: [number, number, number][] = [];

        xCategories.forEach((xCat, xi) => {
          yCategories.forEach((yCat, yi) => {
            const vals = filteredData
              .filter(r => String(r[x] ?? 'Unknown') === xCat && String(r[yDim] ?? 'Unknown') === yCat)
              .map(r => Number(r[yMeasure]))
              .filter(v => !isNaN(v));
            const rawVal = vals.length > 0 ? aggregateValues(vals, aggregation === 'none' ? 'sum' : aggregation) : 0;
            heatData.push([xi, yi, Math.round(rawVal * 100) / 100]);
          });
        });

        const cellValues = heatData.map(d => d[2]);
        const minVal = cellValues.length > 0 ? Math.min(...cellValues) : 0;
        const maxVal = cellValues.length > 0 ? Math.max(...cellValues, minVal + 1) : 1;

        return {
          tooltip: {
            position: 'top',
            backgroundColor: 'hsl(var(--card))',
            textStyle: { color: 'hsl(var(--card-foreground))' },
            borderColor: 'hsl(var(--border))',
            formatter: (p: any) => `${xCategories[p.data[0]]} × ${yCategories[p.data[1]]}: ${p.data[2]}`,
          },
          xAxis: { type: 'category', data: xCategories, axisLabel: { color: textColor, rotate: 30 } },
          yAxis: { type: 'category', data: yCategories, axisLabel: { color: textColor } },
          visualMap: {
            min: minVal,
            max: maxVal,
            calculable: true,
            orient: 'horizontal',
            left: 'center',
            bottom: 0,
            inRange: { color: ['#f0f0ff', '#7c5cfc'] },
          },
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
          {x} {y ? `vs ${y}` : ''} {group_by ? `by ${group_by}` : ''} ({aggregation})
        </span>
      </div>
      <ReactECharts option={getOption()} style={{ height: 350 }} />
    </motion.div>
  );
}
