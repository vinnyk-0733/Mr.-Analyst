import { useMemo, lazy, Suspense } from 'react';
import { motion } from 'framer-motion';
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  ScatterChart, Scatter, AreaChart, Area,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { ChartInstruction } from '@/lib/mock-llm';
import { aggregateData, pivotForGroupBy } from '@/lib/aggregation';

const COLORS = [
  'hsl(250, 80%, 60%)', 'hsl(190, 80%, 50%)', 'hsl(340, 75%, 55%)',
  'hsl(160, 60%, 45%)', 'hsl(30, 90%, 55%)', 'hsl(280, 70%, 55%)',
  'hsl(210, 85%, 55%)', 'hsl(120, 55%, 45%)', 'hsl(10, 80%, 58%)',
  'hsl(45, 90%, 50%)',
];

interface ChartRendererProps {
  data: Record<string, any>[];
  instruction: ChartInstruction;
  chartId?: string;
}

export default function ChartRenderer({ data, instruction, chartId }: ChartRendererProps) {
  const { chart, x, y, group_by, aggregation } = instruction;

  const yKey = y || x;

  const aggregated = useMemo(
    () => aggregateData(data, { ...instruction, y: yKey }),
    [data, instruction, yKey]
  );

  const pieData = useMemo(() => {
    if (chart !== 'pie') return [];
    const base = group_by
      ? aggregateData(data, { ...instruction, y: yKey, group_by: undefined })
      : aggregated;
    return base.filter(r => Number(r[yKey]) > 0);
  }, [chart, group_by, data, instruction, yKey, aggregated]);

  const pivoted = useMemo(() => {
    if (group_by && ['line', 'bar', 'stacked_bar', 'area'].includes(chart)) {
      return pivotForGroupBy(aggregated, x, yKey, group_by);
    }
    return aggregated;
  }, [aggregated, x, yKey, group_by, chart]);

  const groups = useMemo(() => {
    if (!group_by) return [];
    return Array.from(new Set(aggregated.map(r => String(r[group_by]))));
  }, [aggregated, group_by]);

  const renderChart = () => {
    switch (chart) {
      case 'line':
        return (
          <ResponsiveContainer width="100%" height={350}>
            <LineChart data={pivoted}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey={x} tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
              <YAxis tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
              <Tooltip contentStyle={{ background: 'hsl(var(--card))', color: 'hsl(var(--card-foreground))', border: '1px solid hsl(var(--border))', borderRadius: 8 }} />
              <Legend />
              {groups.length > 0 ? groups.map((g, i) => (
                <Line key={g} type="monotone" dataKey={g} stroke={COLORS[i % COLORS.length]} strokeWidth={2} dot={{ r: 3 }} connectNulls />
              )) : (
                <Line type="monotone" dataKey={yKey} stroke={COLORS[0]} strokeWidth={2} dot={{ r: 3 }} />
              )}
            </LineChart>
          </ResponsiveContainer>
        );

      case 'bar':
      case 'stacked_bar':
        return (
          <ResponsiveContainer width="100%" height={350}>
            <BarChart data={pivoted}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey={x} tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
              <YAxis tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
              <Tooltip contentStyle={{ background: 'hsl(var(--card))', color: 'hsl(var(--card-foreground))', border: '1px solid hsl(var(--border))', borderRadius: 8 }} />
              <Legend />
              {groups.length > 0 ? groups.map((g, i) => (
                <Bar key={g} dataKey={g} fill={COLORS[i % COLORS.length]} stackId={chart === 'stacked_bar' ? 'stack' : undefined} />
              )) : (
                <Bar dataKey={yKey} fill={COLORS[0]} />
              )}
            </BarChart>
          </ResponsiveContainer>
        );

      case 'area':
        return (
          <ResponsiveContainer width="100%" height={350}>
            <AreaChart data={pivoted}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey={x} tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
              <YAxis tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
              <Tooltip contentStyle={{ background: 'hsl(var(--card))', color: 'hsl(var(--card-foreground))', border: '1px solid hsl(var(--border))', borderRadius: 8 }} />
              <Legend />
              {groups.length > 0 ? groups.map((g, i) => (
                <Area key={g} type="monotone" dataKey={g} stroke={COLORS[i % COLORS.length]} fill={COLORS[i % COLORS.length]} fillOpacity={0.2} connectNulls />
              )) : (
                <Area type="monotone" dataKey={yKey} stroke={COLORS[0]} fill={COLORS[0]} fillOpacity={0.2} />
              )}
            </AreaChart>
          </ResponsiveContainer>
        );

      case 'pie':
        return (
          <ResponsiveContainer width="100%" height={350}>
            <PieChart>
              <Pie
                data={pieData}
                dataKey={yKey}
                nameKey={x}
                cx="50%"
                cy="50%"
                outerRadius={120}
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
              >
                {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip contentStyle={{ background: 'hsl(var(--card))', color: 'hsl(var(--card-foreground))', border: '1px solid hsl(var(--border))', borderRadius: 8 }} />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        );

      case 'scatter': {
        const yKey = y || x;
        const validPoints = aggregated.filter(
          r => r[x] !== null && r[x] !== undefined && r[x] !== '' && !isNaN(Number(r[yKey]))
        );
        const isNumericX =
          validPoints.length > 0 && validPoints.every(r => !isNaN(Number(r[x])));

        const categories = isNumericX
          ? []
          : Array.from(new Set(validPoints.map(r => String(r[x]))));

        const scatterData = validPoints.map(r => ({
          ...r,
          [x]: isNumericX ? Number(r[x]) : String(r[x]),
          [yKey]: Number(r[yKey]),
          ...(isNumericX ? {} : { __xIndex: categories.indexOf(String(r[x])) }),
        }));

        return (
          <ResponsiveContainer width="100%" height={350}>
            <ScatterChart>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              {isNumericX ? (
                <XAxis
                  type="number"
                  dataKey={x}
                  name={x}
                  domain={['auto', 'auto']}
                  padding={{ left: 16, right: 16 }}
                  tick={{ fontSize: 12 }}
                  stroke="hsl(var(--muted-foreground))"
                />
              ) : (
                <XAxis
                  type="number"
                  dataKey="__xIndex"
                  name={x}
                  domain={[-0.5, Math.max(categories.length - 0.5, 0.5)]}
                  ticks={categories.map((_, idx) => idx)}
                  tickFormatter={(idx) => categories[idx] ?? ''}
                  tick={{ fontSize: 12 }}
                  stroke="hsl(var(--muted-foreground))"
                />
              )}
              <YAxis
                type="number"
                dataKey={yKey}
                name={yKey}
                domain={['auto', 'auto']}
                padding={{ top: 16, bottom: 16 }}
                tick={{ fontSize: 12 }}
                stroke="hsl(var(--muted-foreground))"
              />
              <Tooltip
                cursor={{ strokeDasharray: '3 3' }}
                formatter={(value: any, name: any, item: any) => {
                  if (!isNumericX && name === x && item?.payload) {
                    return [item.payload[x], name];
                  }
                  return [value, name];
                }}
                contentStyle={{ background: 'hsl(var(--card))', color: 'hsl(var(--card-foreground))', border: '1px solid hsl(var(--border))', borderRadius: 8 }}
              />
              <Legend />
              {groups.length > 0 ? groups.map((g, i) => (
                <Scatter
                  key={g}
                  name={g}
                  data={scatterData.filter(r => String(r[group_by!]) === g)}
                  fill={COLORS[i % COLORS.length]}
                />
              )) : (
                <Scatter name={yKey} data={scatterData} fill={COLORS[0]} />
              )}
            </ScatterChart>
          </ResponsiveContainer>
        );
      }

      case 'table':
      default:
        if (aggregated.length === 0) {
          return (
            <div className="flex h-[200px] items-center justify-center text-sm text-muted-foreground">
              No matching records found for the current filters.
            </div>
          );
        }
        return (
          <div className="max-h-[400px] overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  {Object.keys(aggregated[0] || {}).map(k => <TableHead key={k}>{k}</TableHead>)}
                </TableRow>
              </TableHeader>
              <TableBody>
                {aggregated.slice(0, 100).map((row, i) => (
                  <TableRow key={i}>
                    {Object.values(row).map((v, j) => <TableCell key={j}>{String(v)}</TableCell>)}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        );
    }
  };

  return (
    <motion.div
      id={chartId}
      className="glass-card rounded-xl p-6"
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5 }}
    >
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-display font-semibold capitalize">{chart} Chart</h3>
        <span className="text-xs text-muted-foreground">
          {x} vs {y} {group_by ? `grouped by ${group_by}` : ''} ({aggregation})
        </span>
      </div>
      {renderChart()}
    </motion.div>
  );
}
