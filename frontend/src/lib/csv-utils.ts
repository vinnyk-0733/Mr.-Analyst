import Papa from 'papaparse';

export interface ColumnInfo {
  name: string;
  type: 'numeric' | 'categorical' | 'date';
  classification: 'measure' | 'dimension' | 'time';
  nullCount: number;
  nullPercent: number;
  uniqueCount: number;
  sample: string[];
}

export interface ParsedCSV {
  data: Record<string, any>[];
  columns: ColumnInfo[];
  rowCount: number;
  fileName: string;
}

function isDateString(value: string): boolean {
  if (!value || value.trim() === '') return false;
  const datePatterns = [
    /^\d{4}-\d{2}-\d{2}$/,
    /^\d{2}\/\d{2}\/\d{4}$/,
    /^\d{4}\/\d{2}\/\d{2}$/,
    /^\d{2}-\d{2}-\d{4}$/,
    /^\w+ \d{1,2}, \d{4}$/,
    /^\d{4}-\d{2}$/,
    /^\d{4}-Q[1-4]$/,
  ];
  return datePatterns.some(p => p.test(value.trim()));
}

function detectColumnType(values: any[]): 'numeric' | 'categorical' | 'date' {
  const nonNull = values.filter(v => v !== null && v !== undefined && String(v).trim() !== '');
  if (nonNull.length === 0) return 'categorical';

  const sample = nonNull.slice(0, 100);

  const dateCount = sample.filter(v => isDateString(String(v))).length;
  if (dateCount / sample.length > 0.7) return 'date';

  const numCount = sample.filter(v => !isNaN(Number(v))).length;
  if (numCount / sample.length > 0.7) return 'numeric';

  return 'categorical';
}

export function parseCSV(file: File): Promise<ParsedCSV> {
  return new Promise((resolve, reject) => {
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      dynamicTyping: true,
      complete(results) {
        const data = results.data as Record<string, any>[];
        const fields = results.meta.fields || [];

        const columns: ColumnInfo[] = fields.map(name => {
          const values = data.map(row => row[name]);
          const type = detectColumnType(values);
          const nullCount = values.filter(v => v === null || v === undefined || String(v).trim() === '').length;
          const uniqueValues = new Set(values.filter(v => v !== null && v !== undefined));

          return {
            name,
            type,
            classification: type === 'date' ? 'time' : type === 'numeric' ? 'measure' : 'dimension',
            nullCount,
            nullPercent: Math.round((nullCount / data.length) * 100),
            uniqueCount: uniqueValues.size,
            sample: Array.from(uniqueValues).slice(0, 5).map(String),
          };
        });

        resolve({ data, columns, rowCount: data.length, fileName: file.name });
      },
      error(err) {
        reject(err);
      },
    });
  });
}

export function generateSampleCSV(): ParsedCSV {
  const months = ['2024-01', '2024-02', '2024-03', '2024-04', '2024-05', '2024-06',
    '2024-07', '2024-08', '2024-09', '2024-10', '2024-11', '2024-12'];
  const segments = ['Enterprise', 'SMB', 'Startup', 'Mid-Market'];

  const data: Record<string, any>[] = [];
  months.forEach(month => {
    segments.forEach(segment => {
      data.push({
        month,
        customer_segment: segment,
        total_mrr: Math.round(Math.random() * 50000 + 10000),
        customer_count: Math.round(Math.random() * 200 + 20),
        churn_rate: +(Math.random() * 5 + 1).toFixed(2),
        avg_deal_size: Math.round(Math.random() * 5000 + 500),
        nps_score: Math.round(Math.random() * 40 + 60),
      });
    });
  });

  const columns: ColumnInfo[] = [
    { name: 'month', type: 'date', classification: 'time', nullCount: 0, nullPercent: 0, uniqueCount: 12, sample: months.slice(0, 5) },
    { name: 'customer_segment', type: 'categorical', classification: 'dimension', nullCount: 0, nullPercent: 0, uniqueCount: 4, sample: segments },
    { name: 'total_mrr', type: 'numeric', classification: 'measure', nullCount: 0, nullPercent: 0, uniqueCount: 48, sample: ['25000', '35000', '15000'] },
    { name: 'customer_count', type: 'numeric', classification: 'measure', nullCount: 0, nullPercent: 0, uniqueCount: 48, sample: ['120', '85', '200'] },
    { name: 'churn_rate', type: 'numeric', classification: 'measure', nullCount: 0, nullPercent: 0, uniqueCount: 48, sample: ['2.5', '3.1', '1.8'] },
    { name: 'avg_deal_size', type: 'numeric', classification: 'measure', nullCount: 0, nullPercent: 0, uniqueCount: 48, sample: ['2500', '1500', '4000'] },
    { name: 'nps_score', type: 'numeric', classification: 'measure', nullCount: 0, nullPercent: 0, uniqueCount: 48, sample: ['75', '82', '68'] },
  ];

  return { data, columns, rowCount: data.length, fileName: 'sample_data.csv' };
}
