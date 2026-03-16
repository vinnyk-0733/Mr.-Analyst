import { useState, useCallback, useRef } from 'react';
import { AnimatePresence } from 'framer-motion';
import Navbar from '@/components/Navbar';
import CursorGlow from '@/components/CursorGlow';
import HeroSection from '@/components/HeroSection';
import WorkflowSection from '@/components/WorkflowSection';
import CsvUpload from '@/components/CsvUpload';
import SchemaTable from '@/components/SchemaTable';
import QuestionInput from '@/components/QuestionInput';
import ModelOutput from '@/components/ModelOutput';
import ChartLoadingSkeleton from '@/components/ChartLoadingSkeleton';
import Dashboard from '@/components/Dashboard';
import AdvancedInsights from '@/components/AdvancedInsights';
import QuestionHistory from '@/components/QuestionHistory';
import { Button } from '@/components/ui/button';
import { History } from 'lucide-react';
import { generateSampleCSV, type ParsedCSV } from '@/lib/csv-utils';
import { validateChartInstruction, type ChartInstruction, buildPrompt as mockBuildPrompt, mockLLMAnalyze } from '@/lib/mock-llm';
import { uploadCSV, analyzeQuestion, checkHealth } from '@/lib/api-client';

interface HistoryEntry {
  question: string;
  chartType: string;
  timestamp: number;
}

const Index = () => {
  const [csv, setCsv] = useState<ParsedCSV | null>(null);
  const [loading, setLoading] = useState(false);
  const [question, setQuestion] = useState('');
  const [rawJson, setRawJson] = useState('');
  const [prompt, setPrompt] = useState('');
  const [instruction, setInstruction] = useState<ChartInstruction | null>(null);
  const [validation, setValidation] = useState<{ valid: boolean; errors: string[] }>({ valid: true, errors: [] });
  const [history, setHistory] = useState<HistoryEntry[]>(() => {
    try { return JSON.parse(localStorage.getItem('question_history') || '[]'); } catch { return []; }
  });
  const [historyOpen, setHistoryOpen] = useState(false);
  const [burstTrigger, setBurstTrigger] = useState(0);

  // Backend session tracking
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [backendAvailable, setBackendAvailable] = useState<boolean | null>(null);

  const workspaceRef = useRef<HTMLDivElement>(null);

  const scrollToWorkspace = useCallback(() => {
    workspaceRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  const handleDemo = useCallback(() => {
    setCsv(generateSampleCSV());
    setSessionId(null); // Demo mode — no backend session
    scrollToWorkspace();
  }, [scrollToWorkspace]);

  const handleCsvParsed = useCallback((parsed: ParsedCSV) => {
    setCsv(parsed);
    setInstruction(null);
    setRawJson('');
    setQuestion('');
  }, []);

  /** Upload file to backend to get session_id */
  const handleFileSelected = useCallback(async (file: File) => {
    try {
      const result = await uploadCSV(file);
      setSessionId(result.session_id);
      setBackendAvailable(true);
      console.log('[API] Backend session created:', result.session_id);
    } catch (err) {
      console.warn('[API] Backend upload failed, falling back to mock:', err);
      setSessionId(null);
      setBackendAvailable(false);
    }
  }, []);

  const handleQuestion = useCallback(async (q: string) => {
    if (!csv) return;
    setLoading(true);
    setInstruction(null);
    setQuestion(q);

    const columns = csv.columns.map(c => c.name);

    try {
      let result: { instruction: ChartInstruction; prompt: string; rawJson: string };

      // Use real backend if session exists, otherwise fall back to mock
      if (sessionId && backendAvailable) {
        console.log('[API] Using backend for analysis');
        result = await analyzeQuestion(sessionId, q, columns);
      } else {
        console.log('[API] Using mock LLM (no backend session)');
        result = await mockLLMAnalyze(columns, q);
      }

      setRawJson(result.rawJson);
      setPrompt(result.prompt);
      setInstruction(result.instruction);
      setValidation(validateChartInstruction(result.instruction));

      // Trigger particle burst
      setBurstTrigger(prev => prev + 1);

      const entry: HistoryEntry = { question: q, chartType: result.instruction.chart, timestamp: Date.now() };
      const newHistory = [entry, ...history].slice(0, 50);
      setHistory(newHistory);
      localStorage.setItem('question_history', JSON.stringify(newHistory));
    } catch (err: any) {
      console.error('[API] Analysis failed:', err);
      // Surface actual backend errors to the user instead of falling back to a mock that can hallucinate
      const errorMsg = typeof err === 'string' ? err : err.message || 'Analysis failed. Please check the backend connection or try uploading the CSV again.';
      setValidation({ valid: false, errors: [errorMsg] });
    }
    setLoading(false);
  }, [csv, history, sessionId, backendAvailable]);

  const clearHistory = useCallback(() => {
    setHistory([]);
    localStorage.removeItem('question_history');
  }, []);

  return (
    <div className="min-h-screen bg-background pt-14 sm:pt-16">
      <CursorGlow />
      <Navbar />

      <HeroSection onUploadClick={scrollToWorkspace} onDemoClick={handleDemo} burstTrigger={burstTrigger} />

      <WorkflowSection />

      {/* Workspace */}
      <section id="workspace" ref={workspaceRef} className="py-8 sm:py-16">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between mb-6 sm:mb-8">
            <h2 className="font-display text-2xl sm:text-3xl font-bold">Analyze Your Data</h2>
            <Button variant="outline" size="sm" onClick={() => setHistoryOpen(true)}>
              <History className="h-4 w-4 mr-1" /> <span className="hidden sm:inline">History</span>
            </Button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
            {/* Left column */}
            <div className="space-y-6">
              <CsvUpload onParsed={handleCsvParsed} onFileSelected={handleFileSelected} />
              {csv && <SchemaTable columns={csv.columns} rowCount={csv.rowCount} />}
            </div>

            {/* Right column */}
            <div className="space-y-6">
              <QuestionInput onSubmit={handleQuestion} loading={loading} disabled={!csv} />
              {loading && <ChartLoadingSkeleton />}
              {!loading && rawJson && (
                <ModelOutput
                  question={question}
                  rawJson={rawJson}
                  instruction={instruction}
                  validation={validation}
                  prompt={prompt}
                />
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Chart & Dashboard */}
      {loading && (
        <section className="py-16">
          <div className="container mx-auto px-4">
            <h2 className="font-display text-3xl font-bold mb-8">Generated Visualizations</h2>
            <ChartLoadingSkeleton />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
              {[1, 2, 3].map(i => <ChartLoadingSkeleton key={i} />)}
            </div>
          </div>
        </section>
      )}
      {!loading && instruction && csv && validation.valid && (
        <Dashboard data={csv.data} columns={csv.columns} instruction={instruction} question={question} />
      )}

      {/* Advanced Insights */}
      {csv && <AdvancedInsights data={csv.data} columns={csv.columns} />}

      {/* Question History Sidebar */}
      <AnimatePresence>
        {historyOpen && (
          <QuestionHistory
            history={history}
            onSelect={(q) => { setHistoryOpen(false); handleQuestion(q); }}
            onClear={clearHistory}
            open={historyOpen}
            onClose={() => setHistoryOpen(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default Index;
