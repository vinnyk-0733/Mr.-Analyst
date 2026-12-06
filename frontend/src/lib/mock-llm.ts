export interface ChartInstruction {
  task: 'plot' | 'summarize' | 'compare';
  chart: 'line' | 'bar' | 'stacked_bar' | 'pie' | 'histogram' | 'box' | 'scatter' | 'area' | 'heatmap' | 'table';
  x: string;
  y: string | null;
  group_by?: string | null;
  aggregation: 'sum' | 'mean' | 'count' | 'median' | 'max' | 'min' | 'none';
  filters: Record<string, any>;
  bins?: number | null;
  sort?: 'asc' | 'desc' | null;
}

export interface MockResponse {
  pattern: RegExp;
  response: ChartInstruction;
}

const mockResponses: MockResponse[] = [
  {
    pattern: /mrr.*over\s*time|revenue.*trend|mrr.*growth/i,
    response: {
      task: 'plot', chart: 'line', x: 'month', y: 'total_mrr',
      group_by: 'customer_segment', aggregation: 'sum', filters: {}, bins: null, sort: 'asc',
    },
  },
  {
    pattern: /customer.*count.*segment|how many customers|segment.*distribution/i,
    response: {
      task: 'plot', chart: 'bar', x: 'customer_segment', y: 'customer_count',
      aggregation: 'sum', filters: {}, bins: null, sort: 'desc',
    },
  },
  {
    pattern: /churn.*rate|churn.*over\s*time/i,
    response: {
      task: 'plot', chart: 'area', x: 'month', y: 'churn_rate',
      group_by: 'customer_segment', aggregation: 'mean', filters: {}, bins: null, sort: 'asc',
    },
  },
  {
    pattern: /pie|share|proportion|breakdown/i,
    response: {
      task: 'plot', chart: 'pie', x: 'customer_segment', y: 'total_mrr',
      aggregation: 'sum', filters: {}, bins: null, sort: null,
    },
  },
  {
    pattern: /scatter|correlation|relationship|deal.*nps|nps.*deal/i,
    response: {
      task: 'plot', chart: 'scatter', x: 'avg_deal_size', y: 'nps_score',
      group_by: 'customer_segment', aggregation: 'mean', filters: {}, bins: null, sort: null,
    },
  },
  {
    pattern: /histogram|distribution.*of|spread/i,
    response: {
      task: 'plot', chart: 'histogram', x: 'total_mrr', y: 'total_mrr',
      aggregation: 'count', filters: {}, bins: 10, sort: null,
    },
  },
  {
    pattern: /heatmap|heat\s*map|matrix/i,
    response: {
      task: 'plot', chart: 'heatmap', x: 'month', y: 'customer_segment',
      aggregation: 'sum', filters: {}, bins: null, sort: null,
    },
  },
  {
    pattern: /stacked|compare.*segment.*time|segment.*comparison/i,
    response: {
      task: 'plot', chart: 'stacked_bar', x: 'month', y: 'total_mrr',
      group_by: 'customer_segment', aggregation: 'sum', filters: {}, bins: null, sort: 'asc',
    },
  },
  {
    pattern: /box\s*plot|outlier|quartile/i,
    response: {
      task: 'plot', chart: 'box', x: 'customer_segment', y: 'total_mrr',
      aggregation: 'median', filters: {}, bins: null, sort: null,
    },
  },
  {
    pattern: /table|raw\s*data|show.*data/i,
    response: {
      task: 'summarize', chart: 'table', x: 'month', y: 'total_mrr',
      aggregation: 'sum', filters: {}, bins: null, sort: 'asc',
    },
  },
];

const defaultResponse: ChartInstruction = {
  task: 'plot', chart: 'bar', x: 'customer_segment', y: 'total_mrr',
  aggregation: 'sum', filters: {}, bins: null, sort: 'desc',
};

export function buildPrompt(columns: string[], question: string): string {
  return `<|im_start|>system
You are an expert data analyst. Given column names and a user question, output ONLY a valid JSON object. No explanation. No markdown. Just raw JSON.
<|im_end|>
<|im_start|>user
Columns: ${columns.join(', ')}
Question: ${question}
<|im_end|>
<|im_start|>assistant`;
}

export async function mockLLMAnalyze(columns: string[], question: string): Promise<{ instruction: ChartInstruction; prompt: string; rawJson: string }> {
  const prompt = buildPrompt(columns, question);

  await new Promise(r => setTimeout(r, 800 + Math.random() * 700));

  const match = mockResponses.find(m => m.pattern.test(question));
  const instruction = match ? { ...match.response } : { ...defaultResponse };

  // Validate columns exist
  if (!columns.includes(instruction.x)) {
    const dateCol = columns.find(c => c.toLowerCase().includes('date') || c.toLowerCase().includes('month') || c.toLowerCase().includes('year'));
    const catCol = columns.find(c => !['number'].includes(typeof c));
    instruction.x = dateCol || catCol || columns[0];
  }
  if (!columns.includes(instruction.y)) {
    instruction.y = columns.find(c => c !== instruction.x) || columns[0];
  }
  if (instruction.group_by && !columns.includes(instruction.group_by)) {
    instruction.group_by = undefined;
  }

  const rawJson = JSON.stringify(instruction, null, 2);
  return { instruction, prompt, rawJson };
}

export function validateChartInstruction(json: any): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!json.task) errors.push('Missing "task" field');
  if (!json.chart) errors.push('Missing "chart" field');
  if (!json.x) errors.push('Missing "x" field');
  if (json.chart !== 'histogram' && !json.y) errors.push('Missing "y" field');
  if (!json.aggregation) errors.push('Missing "aggregation" field');
  const validCharts = ['line', 'bar', 'stacked_bar', 'pie', 'histogram', 'box', 'scatter', 'area', 'heatmap', 'table'];
  if (json.chart && !validCharts.includes(json.chart)) errors.push(`Unsupported chart type: "${json.chart}"`);
  const validAggs = ['sum', 'mean', 'count', 'median', 'max', 'min', 'none'];
  if (json.aggregation && !validAggs.includes(json.aggregation)) errors.push(`Invalid aggregation: "${json.aggregation}"`);
  return { valid: errors.length === 0, errors };
}

export const suggestedQuestions = [
  "How does overall MRR growth for enterprise customers compare to non-enterprise segments over time?",
  "What is the customer count distribution by segment?",
  "Show me churn rate trends over time by segment",
  "What is the MRR share breakdown by customer segment?",
  "Is there a correlation between deal size and NPS score?",
  "Show the distribution of total MRR values",
  "Create a heatmap of MRR by month and segment",
  "Compare segment revenue over time with stacked bars",
  "Show box plot of MRR by segment",
  "Show me the raw data table",
];
