import { motion } from 'framer-motion';
import { Upload, MessageSquare, Cpu, BarChart3 } from 'lucide-react';
import { useAnimations } from '@/lib/animation-context';

const steps = [
  { icon: Upload, title: 'Upload CSV', desc: 'Drag & drop your dataset', color: 'var(--chart-1)' },
  { icon: MessageSquare, title: 'Ask a Question', desc: 'Natural language input', color: 'var(--chart-2)' },
  { icon: Cpu, title: 'AI Generates JSON', desc: 'Structured chart instructions', color: 'var(--chart-3)' },
  { icon: BarChart3, title: 'Chart Renders', desc: 'Interactive visualization', color: 'var(--chart-4)' },
];

export default function WorkflowSection() {
  const { animationsEnabled: anim } = useAnimations();

  return (
    <section id="workflow" className="py-24">
      <div className="container mx-auto px-4">
        <motion.h2
          className="font-display text-3xl md:text-4xl font-bold text-center mb-16"
          initial={anim ? { opacity: 0, y: 20 } : false}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: false, amount: 0.3 }}
        >
          How It Works
        </motion.h2>

        <div className="relative flex flex-col md:flex-row items-start md:items-center justify-between gap-8 md:gap-4">
          <div className="hidden md:block absolute top-1/2 left-0 right-0 h-0.5 bg-border -translate-y-1/2 z-0" />

          {steps.map((step, i) => (
            <motion.div
              key={step.title}
              className="relative z-10 flex flex-col items-center text-center flex-1"
              initial={anim ? { opacity: 0, y: 30 } : false}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: false, amount: 0.3 }}
              transition={anim ? { delay: i * 0.15, duration: 0.5 } : { duration: 0 }}
            >
              <div
                className="glass-card w-16 h-16 flex items-center justify-center rounded-full mb-4"
                style={{ boxShadow: `0 0 20px hsl(${step.color} / 0.3)` }}
              >
                <step.icon className="h-7 w-7 text-primary" />
              </div>
              <span className="text-xs font-semibold text-muted-foreground mb-1">Step {i + 1}</span>
              <h3 className="font-display text-lg font-semibold mb-1">{step.title}</h3>
              <p className="text-sm text-muted-foreground max-w-[160px]">{step.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
