import { motion } from 'framer-motion';
import { Skeleton } from '@/components/ui/skeleton';

export default function ChartLoadingSkeleton() {
  return (
    <motion.div
      className="glass-card rounded-xl p-6 space-y-6"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      {/* Header skeleton */}
      <div className="flex items-center justify-between">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-4 w-48" />
      </div>

      {/* Chart area skeleton with animated bars */}
      <div className="relative h-[350px] flex items-end gap-3 px-8 pb-8 pt-4">
        {/* Y-axis */}
        <div className="absolute left-0 top-4 bottom-8 flex flex-col justify-between">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-3 w-10" />
          ))}
        </div>

        {/* Animated bars */}
        {[0.6, 0.8, 0.45, 0.9, 0.55, 0.75, 0.4, 0.85, 0.65, 0.7, 0.5, 0.95].map((h, i) => (
          <motion.div
            key={i}
            className="flex-1 rounded-t-md bg-primary/10"
            initial={{ height: 0 }}
            animate={{ height: `${h * 100}%` }}
            transition={{
              duration: 0.6,
              delay: i * 0.05,
              repeat: Infinity,
              repeatType: 'reverse',
              repeatDelay: 0.8,
              ease: 'easeInOut',
            }}
          />
        ))}

        {/* X-axis */}
        <div className="absolute bottom-0 left-8 right-0 flex justify-between">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-3 w-12" />
          ))}
        </div>
      </div>

      {/* Legend skeleton */}
      <div className="flex justify-center gap-6">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="flex items-center gap-2">
            <Skeleton className="h-3 w-3 rounded-full" />
            <Skeleton className="h-3 w-16" />
          </div>
        ))}
      </div>

      {/* Pulsing text */}
      <motion.p
        className="text-center text-sm text-muted-foreground"
        animate={{ opacity: [0.4, 1, 0.4] }}
        transition={{ duration: 1.5, repeat: Infinity }}
      >
        AI is analyzing your data and generating the perfect chart...
      </motion.p>
    </motion.div>
  );
}
