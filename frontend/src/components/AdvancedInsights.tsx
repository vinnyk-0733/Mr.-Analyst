import { useMemo } from 'react';
import { motion } from 'framer-motion';
import ReactECharts from 'echarts-for-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Lightbulb, TrendingUp, BarChart3 } from 'lucide-react';
import type { ColumnInfo } from '@/lib/csv-utils';
import { computeStats, computeCorrelationMatrix } from '@/lib/aggregation';

interface AdvancedInsightsProps {
  data: Record<string, any>[];
  columns: ColumnInfo[];
}

export default function AdvancedInsights({ data, columns }: AdvancedInsightsProps) {
  const numericCols = useMemo(() => columns.filter(c => c.type === 'numeric'), [columns]);
  const dateCols = useMemo(() => columns.filter(c => c.type === 'date'), [columns]);
  const catCols = useMemo(() => columns.filter(c => c.type === 'categorical'), [columns]);

  const stats = useMemo(() => {
    return numericCols.map(col => ({
      name: col.name,
      ...computeStats(data.map(r => Number(r[col.name]))),
    }));
  }, [data, numericCols]);

  const correlation = useMemo(() => {
    if (numericCols.length < 2) return null;
    return computeCorrelationMatrix(data, numericCols.map(c => c.name));
  }, [data, numericCols]);

  const suggestions = useMemo(() => {
    const s: string[] = [];
    if (dateCols.length > 0) s.push('📈 Time series detected → Try "Show MRR trend over time"');
    if (catCols.some(c => c.uniqueCount > 20)) s.push('📊 High cardinality category → Try histogram distribution');
    if (numericCols.length >= 2) s.push('🔵 Two numeric columns → Try scatter plot for correlation');
    if (catCols.length > 0 && numericCols.length > 0) s.push('🥧 Categorical + numeric → Try pie chart breakdown');
    if (dateCols.length > 0 && catCols.length > 0) s.push('📦 Time + category → Try stacked bar comparison');
    return s;
  }, [dateCols, catCols, numericCols]);

  const heatmapOption = useMemo(() => {
    if (!correlation) return {};
    const { columns: cols, matrix } = correlation;
    const heatData: [number, number, number][] = [];
    cols.forEach((_, i) => cols.forEach((_, j) => heatData.push([i, j, matrix[i][j]])));

    return {
      tooltip: { position: 'top', formatter: (p: any) => `${cols[p.data[0]]} × ${cols[p.data[1]]}: ${p.data[2]}` },
      xAxis: { type: 'category', data: cols, axisLabel: { rotate: 45, fontSize: 10 } },
      yAxis: { type: 'category', data: cols, axisLabel: { fontSize: 10 } },
      visualMap: { min: -1, max: 1, calculable: true, orient: 'horizontal', left: 'center', bottom: 0, inRange: { color: ['#ff6b6b', '#fff', '#7c5cfc'] } },
      series: [{ type: 'heatmap', data: heatData, label: { show: true, fontSize: 10 } }],
      grid: { containLabel: true, left: 10, right: 10, bottom: 60, top: 10 },
    };
  }, [correlation]);

  return (
    <section id="insights" className="py-16">
      <div className="container mx-auto px-4">
        <motion.h2
          className="font-display text-3xl font-bold mb-8"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: false, amount: 0.3 }}
        >
          Advanced Insights
        </motion.h2>

        <Tabs defaultValue="stats" className="w-full">
          <TabsList className="glass-card mb-6">
            <TabsTrigger value="stats">📊 Statistics</TabsTrigger>
            <TabsTrigger value="correlation">🔗 Correlation</TabsTrigger>
            <TabsTrigger value="suggestions">💡 Smart Suggestions</TabsTrigger>
          </TabsList>

          <TabsContent value="stats">
            <motion.div className="glass-card rounded-xl overflow-hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Column</TableHead>
                    <TableHead>Mean</TableHead>
                    <TableHead>Median</TableHead>
                    <TableHead>Std Dev</TableHead>
                    <TableHead>Min</TableHead>
                    <TableHead>Max</TableHead>
                    <TableHead>Count</TableHead>
                    <TableHead>Nulls</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stats.map(s => (
                    <TableRow key={s.name}>
                      <TableCell className="font-medium">{s.name}</TableCell>
                      <TableCell>{s.mean.toLocaleString()}</TableCell>
                      <TableCell>{s.median.toLocaleString()}</TableCell>
                      <TableCell>{s.stdDev.toLocaleString()}</TableCell>
                      <TableCell>{s.min.toLocaleString()}</TableCell>
                      <TableCell>{s.max.toLocaleString()}</TableCell>
                      <TableCell>{s.count}</TableCell>
                      <TableCell>{s.nullCount}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </motion.div>
          </TabsContent>

          <TabsContent value="correlation">
            {correlation ? (
              <motion.div className="glass-card rounded-xl p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <ReactECharts option={heatmapOption} style={{ height: 400 }} />
              </motion.div>
            ) : (
              <div className="glass-card rounded-xl p-8 text-center text-muted-foreground">
                Need at least 2 numeric columns for correlation matrix.
              </div>
            )}
          </TabsContent>

          <TabsContent value="suggestions">
            <motion.div className="glass-card rounded-xl p-6 space-y-3" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              {suggestions.length > 0 ? suggestions.map((s, i) => (
                <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-secondary/30">
                  <Lightbulb className="h-5 w-5 text-chart-5 mt-0.5 shrink-0" />
                  <span className="text-sm">{s}</span>
                </div>
              )) : (
                <p className="text-muted-foreground text-center">Upload data to see smart suggestions.</p>
              )}
            </motion.div>
          </TabsContent>
        </Tabs>
      </div>
    </section>
  );
}
