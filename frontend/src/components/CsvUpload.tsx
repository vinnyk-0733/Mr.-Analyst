import { useCallback, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Upload, FileSpreadsheet, CheckCircle2, AlertCircle } from 'lucide-react';
import { parseCSV, type ParsedCSV } from '@/lib/csv-utils';

interface CsvUploadProps {
  onParsed: (csv: ParsedCSV) => void;
  onFileSelected?: (file: File) => void;
}

export default function CsvUpload({ onParsed, onFileSelected }: CsvUploadProps) {
  const [dragging, setDragging] = useState(false);
  const [status, setStatus] = useState<'idle' | 'parsing' | 'success' | 'error'>('idle');
  const [error, setError] = useState('');

  const handleFile = useCallback(async (file: File) => {
    if (!file.name.endsWith('.csv')) {
      setStatus('error');
      setError('Please upload a .csv file');
      return;
    }
    setStatus('parsing');
    try {
      const result = await parseCSV(file);
      setStatus('success');
      onParsed(result);
      onFileSelected?.(file);
    } catch (e: any) {
      setStatus('error');
      setError(e.message || 'Failed to parse CSV');
    }
  }, [onParsed]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  }, [handleFile]);

  return (
    <motion.div
      className={`glass-card p-8 rounded-xl border-2 border-dashed transition-all cursor-pointer ${dragging ? 'border-primary scale-[1.02]' : 'border-border'
        }`}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      whileHover={{ scale: 1.01 }}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <label className="flex flex-col items-center gap-4 cursor-pointer">
        <AnimatePresence mode="wait">
          {status === 'idle' && (
            <motion.div key="idle" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.8, opacity: 0 }} className="flex flex-col items-center">
              <Upload className="h-12 w-12 text-muted-foreground mb-2" />
              <span className="font-display font-semibold text-lg">Drop CSV here or click to upload</span>
              <span className="text-sm text-muted-foreground">Supports up to 50k rows</span>
            </motion.div>
          )}
          {status === 'parsing' && (
            <motion.div key="parsing" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.8, opacity: 0 }} className="flex flex-col items-center">
              <FileSpreadsheet className="h-12 w-12 text-primary animate-pulse" />
              <span className="font-semibold">Parsing your data...</span>
            </motion.div>
          )}
          {status === 'success' && (
            <motion.div key="success" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.8, opacity: 0 }} className="flex flex-col items-center">
              <CheckCircle2 className="h-12 w-12 text-chart-4" />
              <span className="font-semibold">CSV loaded successfully!</span>
              <span className="text-sm text-muted-foreground">Upload another file to replace</span>
            </motion.div>
          )}
          {status === 'error' && (
            <motion.div key="error" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.8, opacity: 0 }} className="flex flex-col items-center">
              <AlertCircle className="h-12 w-12 text-destructive" />
              <span className="font-semibold text-destructive">{error}</span>
            </motion.div>
          )}
        </AnimatePresence>
        <input type="file" accept=".csv" className="hidden" onChange={handleInputChange} />
      </label>
    </motion.div>
  );
}
