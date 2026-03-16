import { useState } from 'react';
import { motion } from 'framer-motion';
import { Send, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { suggestedQuestions } from '@/lib/mock-llm';

interface QuestionInputProps {
  onSubmit: (question: string) => void;
  loading: boolean;
  disabled: boolean;
}

export default function QuestionInput({ onSubmit, loading, disabled }: QuestionInputProps) {
  const [value, setValue] = useState('');

  const handleSubmit = () => {
    if (value.trim() && !loading) {
      onSubmit(value.trim());
    }
  };

  return (
    <motion.div
      className="glass-card rounded-xl p-6"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.2 }}
    >
      <label className="font-display font-semibold text-sm mb-3 block">Ask a question about your data</label>
      <div className="flex gap-2 mb-4">
        <input
          className="flex-1 rounded-lg border border-input bg-background px-4 py-3 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          placeholder="e.g. How does MRR compare across segments over time?"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
          disabled={disabled || loading}
        />
        <Button
          onClick={handleSubmit}
          disabled={disabled || loading || !value.trim()}
          className="px-4"
        >
          {loading ? <Sparkles className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {suggestedQuestions.slice(0, 4).map((q) => (
          <button
            key={q}
            className="text-xs px-3 py-1.5 rounded-full border border-border bg-secondary/50 text-muted-foreground hover:text-foreground hover:border-primary/30 transition-colors truncate max-w-[280px]"
            onClick={() => { setValue(q); onSubmit(q); }}
            disabled={disabled || loading}
          >
            {q}
          </button>
        ))}
      </div>
    </motion.div>
  );
}
