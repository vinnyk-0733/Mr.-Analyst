import type { ChartInstruction } from './mock-llm';

type Row = Record<string, any>;

function median(arr: number[]): number {
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function aggregateValues(values: number[], agg: string): number {
  if (values.length === 0) return 0;
  switch (agg) {
    case 'sum': return values.reduce((a, b) => a + b, 0);
    case 'mean': return values.reduce((a, b) => a + b, 0) / values.length;
    case 'count': return values.length;
    case 'median': return median(values);
    case 'max': return Math.max(...values);
    case 'min': return Math.min(...values);
    case 'none': return values[0];
    default: return values.reduce((a, b) => a + b, 0);
  }
}

function compareValues(a: any, b: any): number {
  const numA = Number(a);
  const numB = Number(b);
  if (a !== '' && b !== '' && !isNaN(numA) && !isNaN(numB)) {
    return numA - numB;
  }
  const strA = String(a ?? '');
  const strB = String(b ?? '');
  return strA.localeCompare(strB);
}

export function applyFilters(data: Row[], filters: Record<string, any>): Row[] {
  if (!filters || Object.keys(filters).length === 0) return data;
  return data.filter(row =>
    Object.entries(filters).every(([key, val]) => {
      if (val === undefined || val === null || val === '') return true;
      const cell = String(row[key] ?? '').trim().toLowerCase();
      if (Array.isArray(val)) {
        return val.some(v => String(v ?? '').trim().toLowerCase() === cell);
      }
      return cell === String(val).trim().toLowerCase();
    })
  );
}

export function aggregateData(
  data: Row[],
  instruction: ChartInstruction
): Row[] {
  const { x, y, group_by, aggregation, filters, sort, chart } = instruction;
  const filtered = applyFilters(data, filters);

  if (!y) {
    return filtered;
  }

  if (aggregation === 'none') {
    if (chart === 'table') {
      const copy = [...filtered];
      if (sort === 'asc') copy.sort((a, b) => compareValues(a[x], b[x]));
      else if (sort === 'desc') copy.sort((a, b) => compareValues(b[x], a[x]));
      return copy;
    }

    const raw = filtered
      .filter(row => !isNaN(Number(row[y])))
      .map(row => {
        const entry: Row = { [x]: row[x], [y]: Number(row[y]) };
        if (group_by) entry[group_by] = row[group_by] ?? 'Unknown';
        return entry;
      });
    if (sort === 'asc') raw.sort((a, b) => compareValues(a[x], b[x]));
    else if (sort === 'desc') raw.sort((a, b) => compareValues(b[x], a[x]));
    return raw;
  }

  const groups = new Map<string, { rawX: any; values: number[] }>();

  filtered.forEach(row => {
    const rawX = row[x] ?? 'Unknown';
    const xVal = String(rawX);
    const groupVal = group_by ? String(row[group_by] ?? 'Unknown') : '__all__';
    const key = `${xVal}|||${groupVal}`;
    if (!groups.has(key)) groups.set(key, { rawX, values: [] });
    const yVal = Number(row[y]);
    if (!isNaN(yVal)) groups.get(key)!.values.push(yVal);
  });

  const result: Row[] = [];
  groups.forEach(({ rawX, values }, key) => {
    const [, groupVal] = key.split('|||');
    const entry: Row = {
      [x]: rawX,
      [y]: Math.round(aggregateValues(values, aggregation) * 100) / 100,
    };
    if (group_by && groupVal !== '__all__') entry[group_by] = groupVal;
    result.push(entry);
  });

  if (sort === 'asc') result.sort((a, b) => compareValues(a[x], b[x]));
  else if (sort === 'desc') result.sort((a, b) => compareValues(b[x], a[x]));

  return result;
}

export function pivotForGroupBy(data: Row[], x: string, y: string, groupBy: string): Row[] {
  const pivotMap = new Map<string, Row>();

  data.forEach(row => {
    const xVal = String(row[x]);
    const group = String(row[groupBy]);
    if (!pivotMap.has(xVal)) pivotMap.set(xVal, { [x]: row[x] });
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
      const pairs: [number, number][] = [];
      for (const r of data) {
        const xv = Number(r[cols[i]]);
        const yv = Number(r[cols[j]]);
        if (!isNaN(xv) && !isNaN(yv)) {
          pairs.push([xv, yv]);
        }
      }
      const len = pairs.length;
      if (len < 2) { matrix[i][j] = 0; continue; }

      const xMean = pairs.reduce((s, p) => s + p[0], 0) / len;
      const yMean = pairs.reduce((s, p) => s + p[1], 0) / len;

      let num = 0, denX = 0, denY = 0;
      for (const [xv, yv] of pairs) {
        const dx = xv - xMean;
        const dy = yv - yMean;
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
