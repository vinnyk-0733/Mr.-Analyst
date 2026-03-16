import type { ChartInstruction } from './mock-llm';

type Row = Record<string, any>;

function median(arr: number[]): number {
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function aggregate(values: number[], agg: string): number {
  if (values.length === 0) return 0;
  switch (agg) {
    case 'sum': return values.reduce((a, b) => a + b, 0);
    case 'mean': return values.reduce((a, b) => a + b, 0) / values.length;
    case 'count': return values.length;
    case 'median': return median(values);
    case 'max': return Math.max(...values);
    case 'min': return Math.min(...values);
    default: return values.reduce((a, b) => a + b, 0);
  }
}

export function applyFilters(data: Row[], filters: Record<string, any>): Row[] {
  if (!filters || Object.keys(filters).length === 0) return data;
  return data.filter(row => Object.entries(filters).every(([key, val]) => row[key] === val));
}

export function aggregateData(
  data: Row[],
  instruction: ChartInstruction
): Row[] {
  const { x, y, group_by, aggregation, filters, sort } = instruction;
  const filtered = applyFilters(data, filters);

  const groups = new Map<string, number[]>();

  filtered.forEach(row => {
    const xVal = String(row[x] ?? 'Unknown');
    const groupVal = group_by ? String(row[group_by] ?? 'Unknown') : '__all__';
    const key = `${xVal}|||${groupVal}`;
    if (!groups.has(key)) groups.set(key, []);
    const yVal = Number(row[y]);
    if (!isNaN(yVal)) groups.get(key)!.push(yVal);
  });

  const result: Row[] = [];
  groups.forEach((values, key) => {
    const [xVal, groupVal] = key.split('|||');
    const entry: Row = { [x]: xVal, [y]: Math.round(aggregate(values, aggregation) * 100) / 100 };
    if (group_by && groupVal !== '__all__') entry[group_by] = groupVal;
    result.push(entry);
  });

  if (sort === 'asc') result.sort((a, b) => (a[x] > b[x] ? 1 : -1));
  else if (sort === 'desc') result.sort((a, b) => (a[x] < b[x] ? 1 : -1));

  return result;
}

export function pivotForGroupBy(data: Row[], x: string, y: string, groupBy: string): Row[] {
  const pivotMap = new Map<string, Row>();
  const groups = new Set<string>();

  data.forEach(row => {
    const xVal = String(row[x]);
    const group = String(row[groupBy]);
    groups.add(group);
    if (!pivotMap.has(xVal)) pivotMap.set(xVal, { [x]: xVal });
    pivotMap.get(xVal)![group] = row[y];
  });

  return Array.from(pivotMap.values());
}

export function computeStats(values: number[]): {
  mean: number; median: number; stdDev: number; min: number; max: number; count: number; nullCount: number;
} {
  const clean = values.filter(v => !isNaN(v) && v !== null && v !== undefined);
  const nullCount = values.length - clean.length;
  if (clean.length === 0) return { mean: 0, median: 0, stdDev: 0, min: 0, max: 0, count: 0, nullCount };

  const m = clean.reduce((a, b) => a + b, 0) / clean.length;
  const med = median(clean);
  const variance = clean.reduce((sum, v) => sum + (v - m) ** 2, 0) / clean.length;

  return {
    mean: Math.round(m * 100) / 100,
    median: Math.round(med * 100) / 100,
    stdDev: Math.round(Math.sqrt(variance) * 100) / 100,
    min: Math.min(...clean),
    max: Math.max(...clean),
    count: clean.length,
    nullCount,
  };
}

export function computeCorrelationMatrix(data: Row[], numericColumns: string[]): { columns: string[]; matrix: number[][] } {
  const cols = numericColumns;
  const matrix: number[][] = [];

  for (let i = 0; i < cols.length; i++) {
    matrix[i] = [];
    for (let j = 0; j < cols.length; j++) {
      const xVals = data.map(r => Number(r[cols[i]])).filter(v => !isNaN(v));
      const yVals = data.map(r => Number(r[cols[j]])).filter(v => !isNaN(v));
      const len = Math.min(xVals.length, yVals.length);
      if (len < 2) { matrix[i][j] = 0; continue; }

      const xMean = xVals.slice(0, len).reduce((a, b) => a + b, 0) / len;
      const yMean = yVals.slice(0, len).reduce((a, b) => a + b, 0) / len;

      let num = 0, denX = 0, denY = 0;
      for (let k = 0; k < len; k++) {
        const dx = xVals[k] - xMean;
        const dy = yVals[k] - yMean;
        num += dx * dy;
        denX += dx * dx;
        denY += dy * dy;
      }
      const den = Math.sqrt(denX * denY);
      matrix[i][j] = den === 0 ? 0 : Math.round((num / den) * 100) / 100;
    }
  }

  return { columns: cols, matrix };
}
