import { motion } from 'framer-motion';
import { History, X, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface HistoryEntry {
  question: string;
  chartType: string;
  timestamp: number;
}

interface QuestionHistoryProps {
  history: HistoryEntry[];
  onSelect: (question: string) => void;
  onClear: () => void;
  open: boolean;
  onClose: () => void;
}

export default function QuestionHistory({ history, onSelect, onClear, open, onClose }: QuestionHistoryProps) {
  if (!open) return null;

  return (
    <motion.div
      className="fixed right-0 top-16 bottom-0 w-80 glass-card border-l z-40 overflow-y-auto"
      initial={{ x: '100%' }}
      animate={{ x: 0 }}
      exit={{ x: '100%' }}
      transition={{ type: 'spring', damping: 25 }}
    >
      <div className="p-4 border-b border-border flex items-center justify-between">
        <div className="flex items-center gap-2">
          <History className="h-5 w-5 text-primary" />
          <span className="font-display font-semibold">History</span>
        </div>
        <div className="flex gap-1">
          {history.length > 0 && (
            <Button variant="ghost" size="icon" onClick={onClear}>
              <RotateCcw className="h-4 w-4" />
            </Button>
          )}
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="p-4 space-y-2">
        {history.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">No questions yet</p>
        ) : (
          history.map((entry, i) => (
            <button
              key={entry.timestamp}
              className="w-full text-left p-3 rounded-lg bg-secondary/30 hover:bg-secondary/60 transition-colors"
              onClick={() => onSelect(entry.question)}
            >
              <p className="text-sm font-medium truncate">{entry.question}</p>
              <p className="text-xs text-muted-foreground mt-1">
                {entry.chartType} • {new Date(entry.timestamp).toLocaleTimeString()}
              </p>
            </button>
          ))
        )}
      </div>
    </motion.div>
  );
}
