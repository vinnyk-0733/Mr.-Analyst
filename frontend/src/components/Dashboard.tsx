import { useMemo, useRef, useCallback, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Download, Image, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import html2canvas from 'html2canvas';
import ChartRenderer from './ChartRenderer';
import EChartsRenderer from './EChartsRenderer';
import DataFilters, { type FilterState, getInitialFilters, applyFilters } from './DataFilters';
import type { ChartInstruction } from '@/lib/mock-llm';
import type { ColumnInfo } from '@/lib/csv-utils';
import { aggregateData } from '@/lib/aggregation';
import { useAnimations } from '@/lib/animation-context';

interface DashboardProps {
  data: Record<string, any>[];
  columns: ColumnInfo[];
  instruction: ChartInstruction;
  question: string;
}

const allChartTypes: ChartInstruction['chart'][] = ['line', 'bar', 'stacked_bar', 'pie', 'scatter', 'area', 'histogram', 'box', 'heatmap', 'table'];
const echartsTypes = ['histogram', 'box', 'heatmap'];

export default function Dashboard({ data, columns, instruction, question }: DashboardProps) {
  const [activeChart, setActiveChart] = useState<ChartInstruction['chart']>(instruction.chart);
  const [filters, setFilters] = useState<FilterState>(getInitialFilters);
  const chartRef = useRef<HTMLDivElement>(null);
  const { animationsEnabled: anim } = useAnimations();

  const filteredData = useMemo(() => applyFilters(data, filters), [data, filters]);

  const prevInstructionRef = useRef(instruction);
  if (prevInstructionRef.current !== instruction) {
    prevInstructionRef.current = instruction;
    if (activeChart !== instruction.chart) {
      setActiveChart(instruction.chart);
    }
  }

  const activeInstruction = useMemo<ChartInstruction>(
    () => ({ ...instruction, chart: activeChart }),
    [instruction, activeChart]
  );

  const aggregated = useMemo(() => aggregateData(filteredData, activeInstruction), [filteredData, activeInstruction]);

  const downloadPNG = useCallback(async () => {
    if (!chartRef.current) return;
    const canvas = await html2canvas(chartRef.current, { backgroundColor: null });
    const link = document.createElement('a');
    link.download = 'chart.png';
    link.href = canvas.toDataURL();
    link.click();
  }, []);

  const downloadCSV = useCallback(() => {
    if (aggregated.length === 0) return;
    const headers = Object.keys(aggregated[0]);
    const csv = [headers.join(','), ...aggregated.map(r => headers.map(h => r[h]).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const link = document.createElement('a');
    link.download = 'data.csv';
    link.href = URL.createObjectURL(blob);
    link.click();
  }, [aggregated]);

  const isEChartsType = echartsTypes.includes(activeChart);

  const chartTransition = anim
    ? {
        initial: { opacity: 0, scale: 0.92, y: 20, filter: 'blur(6px)' },
        animate: { opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' },
        exit: { opacity: 0, scale: 0.92, y: -20, filter: 'blur(6px)' },
        transition: { duration: 0.45, ease: [0.4, 0, 0.2, 1] as number[] },
      }
    : {
        initial: false as const,
        animate: { opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' },
        exit: { opacity: 0 },
        transition: { duration: 0 },
      };

  const smallMultiples = useMemo(() => {
    return allChartTypes
      .filter(c => c !== activeChart && c !== 'table')
      .slice(0, 4)
      .map(chartType => ({ ...instruction, chart: chartType }));
  }, [instruction, activeChart]);

  return (
    <section id="dashboard" className="py-8 sm:py-16">
      <div className="container mx-auto px-4">
        <motion.div
          className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-8 gap-4"
          initial={anim ? { opacity: 0, y: 20 } : false}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: false, amount: 0.3 }}
          transition={anim ? { duration: 0.5 } : { duration: 0 }}
        >
          <h2 className="font-display text-2xl sm:text-3xl font-bold">Generated Visualizations</h2>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={downloadPNG}>
              <Image className="h-4 w-4 mr-1" /> PNG
            </Button>
            <Button variant="outline" size="sm" onClick={downloadCSV}>
              <Download className="h-4 w-4 mr-1" /> CSV
            </Button>
          </div>
        </motion.div>

        <DataFilters columns={columns} data={data} filters={filters} onChange={setFilters} />

        <div className="flex flex-wrap gap-1.5 sm:gap-2 mb-4 sm:mb-6 overflow-x-auto pb-1 -mx-1 px-1">
          {allChartTypes.map(ct => (
            <button
              key={ct}
              onClick={() => setActiveChart(ct)}
              className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full text-[11px] sm:text-xs font-semibold capitalize transition-all duration-300 border whitespace-nowrap ${
                ct === activeChart
                  ? 'bg-primary text-primary-foreground border-primary shadow-lg shadow-primary/20'
                  : 'bg-secondary/50 text-muted-foreground border-border hover:border-primary/40 hover:text-foreground'
              }`}
            >
              {ct.replace('_', ' ')}
            </button>
          ))}
        </div>

        <div ref={chartRef} className="relative min-h-[280px] sm:min-h-[420px]">
          <AnimatePresence mode="wait">
            <motion.div key={activeChart} {...chartTransition}>
              {isEChartsType ? (
                <EChartsRenderer data={filteredData} instruction={activeInstruction} />
              ) : (
                <ChartRenderer data={filteredData} instruction={activeInstruction} />
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mt-4 sm:mt-6">
          {smallMultiples.map((alt, i) => (
            <motion.div
              key={alt.chart}
              initial={anim ? { opacity: 0, y: 20 } : false}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: false, amount: 0.3 }}
              transition={anim ? { delay: i * 0.08 } : { duration: 0 }}
              className="cursor-pointer group"
              onClick={() => setActiveChart(alt.chart)}
            >
              <div className="relative overflow-hidden rounded-xl transition-all duration-300 group-hover:ring-2 group-hover:ring-primary/50 group-hover:shadow-lg group-hover:shadow-primary/10">
                {echartsTypes.includes(alt.chart) ? (
                  <EChartsRenderer data={filteredData} instruction={alt as ChartInstruction} />
                ) : (
                  <ChartRenderer data={filteredData} instruction={alt as ChartInstruction} />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-background/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end justify-center pb-4">
                  <Badge className="bg-primary/90 text-primary-foreground">
                    <RefreshCw className="h-3 w-3 mr-1" /> Switch to {alt.chart.replace('_', ' ')}
                  </Badge>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
