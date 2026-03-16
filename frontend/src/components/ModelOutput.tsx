import { motion } from 'framer-motion';
import { CheckCircle2, XCircle, ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import type { ChartInstruction } from '@/lib/mock-llm';

interface ModelOutputProps {
  question: string;
  rawJson: string;
  instruction: ChartInstruction | null;
  validation: { valid: boolean; errors: string[] };
  prompt: string;
}

function JsonHighlight({ json }: { json: string }) {
  const highlighted = json
    .replace(/"([^"]+)":/g, '<span class="json-key">"$1"</span>:')
    .replace(/: "([^"]+)"/g, ': <span class="json-string">"$1"</span>')
    .replace(/: (\d+\.?\d*)/g, ': <span class="json-number">$1</span>')
    .replace(/: (true|false)/g, ': <span class="json-boolean">$1</span>')
    .replace(/: (null)/g, ': <span class="json-null">$1</span>');

  return <pre className="json-viewer text-xs leading-relaxed" dangerouslySetInnerHTML={{ __html: highlighted }} />;
}

export default function ModelOutput({ question, rawJson, instruction, validation, prompt }: ModelOutputProps) {
  const [showPrompt, setShowPrompt] = useState(false);

  return (
    <motion.div
      className="glass-card rounded-xl p-6 space-y-4"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.3 }}
    >
      <div className="flex items-center justify-between">
        <h3 className="font-display font-semibold">Model Output</h3>
        {validation.valid ? (
          <Badge className="bg-chart-4/20 text-chart-4 border-chart-4/30">
            <CheckCircle2 className="h-3 w-3 mr-1" /> Valid JSON
          </Badge>
        ) : (
          <Badge variant="destructive">
            <XCircle className="h-3 w-3 mr-1" /> Schema Error
          </Badge>
        )}
      </div>

      <div>
        <span className="text-xs font-medium text-muted-foreground">Input Question</span>
        <p className="text-sm mt-1 p-2 rounded bg-secondary/50">{question}</p>
      </div>

      <div>
        <span className="text-xs font-medium text-muted-foreground">Output JSON</span>
        <JsonHighlight json={rawJson} />
      </div>

      {!validation.valid && (
        <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20">
          {validation.errors.map((err, i) => (
            <p key={i} className="text-sm text-destructive">• {err}</p>
          ))}
        </div>
      )}

      <button
        className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
        onClick={() => setShowPrompt(!showPrompt)}
      >
        {showPrompt ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        Model Reasoning / Prompt
      </button>

      {showPrompt && (
        <motion.pre
          className="json-viewer text-xs whitespace-pre-wrap"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
        >
          {prompt}
        </motion.pre>
      )}
    </motion.div>
  );
}
