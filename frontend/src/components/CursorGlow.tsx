import { useEffect, useRef, useCallback } from 'react';
import { useAnimations } from '@/lib/animation-context';

interface Point {
  x: number;
  y: number;
  age: number;
}

export default function CursorGlow() {
  const { animationsEnabled } = useAnimations();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const points = useRef<Point[]>([]);
  const mouse = useRef({ x: 0, y: 0 });
  const visible = useRef(false);

  const animate = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (visible.current) {
      points.current.push({ x: mouse.current.x, y: mouse.current.y, age: 0 });
    }

    points.current = points.current
      .map(p => ({ ...p, age: p.age + 1 }))
      .filter(p => p.age < 60);

    if (points.current.length > 1) {
      for (let i = 1; i < points.current.length; i++) {
        const p = points.current[i];
        const prev = points.current[i - 1];
        const life = 1 - p.age / 60;
        const width = life * 4;

        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(p.x, p.y);
        ctx.strokeStyle = `hsla(250, 80%, 65%, ${life * 0.8})`;
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
    }

    // Draw custom cursor dot
    if (visible.current) {
      ctx.beginPath();
      ctx.arc(mouse.current.x, mouse.current.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = 'hsl(250, 80%, 65%)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(mouse.current.x, mouse.current.y, 2, 0, Math.PI * 2);
      ctx.fillStyle = '#fff';
      ctx.fill();
    }

    requestAnimationFrame(animate);
  }, []);

  useEffect(() => {
    if (!animationsEnabled) return;

    const onMove = (e: MouseEvent) => {
      mouse.current = { x: e.clientX, y: e.clientY };
      visible.current = true;
    };
    const onLeave = () => { visible.current = false; };
    const onEnter = () => { visible.current = true; };

    window.addEventListener('mousemove', onMove);
    document.addEventListener('mouseleave', onLeave);
    document.addEventListener('mouseenter', onEnter);
    const raf = requestAnimationFrame(animate);

    return () => {
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
      document.removeEventListener('mouseenter', onEnter);
      cancelAnimationFrame(raf);
    };
  }, [animationsEnabled, animate]);

  if (!animationsEnabled) return null;

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-[9999] hidden md:block"
    />
  );
}
