import { motion } from 'framer-motion';
import { Upload, Sparkles } from 'lucide-react';
import ThreeBackground from './ThreeBackground';
import { useAnimations } from '@/lib/animation-context';

interface HeroSectionProps {
  onUploadClick: () => void;
  onDemoClick: () => void;
  burstTrigger?: number;
}

export default function HeroSection({ onUploadClick, onDemoClick, burstTrigger = 0 }: HeroSectionProps) {
  const { animationsEnabled } = useAnimations();
  const anim = animationsEnabled;

  return (
    <section id="hero" className="relative min-h-screen flex items-center justify-center overflow-hidden">
      {anim && <ThreeBackground showWireframe burstTrigger={burstTrigger} />}

      <div className="container relative z-10 mx-auto px-4 text-center">
        <motion.div
          initial={anim ? { opacity: 0, y: 30 } : false}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: false, amount: 0.3 }}
          transition={anim ? { duration: 0.8, ease: 'easeOut' } : { duration: 0 }}
        >
          <h1 className="font-display text-3xl sm:text-5xl md:text-7xl font-bold mb-4 sm:mb-6 leading-tight">
            Ask Your Data.{' '}
            <span className="text-gradient">Get the Right Chart.</span>
          </h1>
          <p className="text-base sm:text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto mb-8 sm:mb-10 px-2">
            Upload a CSV, ask a question in plain English, and our AI automatically selects
            the best visualization — powered by structured JSON chart instructions.
          </p>
        </motion.div>

        <motion.div
          className="flex flex-col sm:flex-row gap-4 justify-center"
          initial={anim ? { opacity: 0, y: 20 } : false}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: false, amount: 0.3 }}
          transition={anim ? { delay: 0.4, duration: 0.6 } : { duration: 0 }}
        >
          <button className="glow-button flex items-center gap-2 text-base sm:text-lg" onClick={onUploadClick}>
            <Upload className="h-5 w-5" /> Upload CSV
          </button>
          <button
            className="glass-card px-5 sm:px-6 py-3 font-semibold transition-all hover:scale-105 flex items-center gap-2 text-base sm:text-lg"
            onClick={onDemoClick}
          >
            <Sparkles className="h-5 w-5 text-primary" /> Try Demo
          </button>
        </motion.div>
      </div>
    </section>
  );
}
