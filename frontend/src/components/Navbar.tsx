import { useState } from 'react';
import { BarChart3, Zap, ZapOff, Menu, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAnimations } from '@/lib/animation-context';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import ThemeSwitcher from './ThemeSwitcher';

const navLinks = [
  { label: 'Hero', href: '#hero' },
  { label: 'Workflow', href: '#workflow' },
  { label: 'Analyze', href: '#workspace' },
  { label: 'Dashboard', href: '#dashboard' },
  { label: 'Insights', href: '#insights' },
];

export default function Navbar() {
  const { animationsEnabled, toggleAnimations } = useAnimations();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 glass-card border-b">
      <div className="container mx-auto flex h-14 sm:h-16 items-center justify-between px-4">
        <a href="#hero" className="flex items-center gap-2 font-display text-base sm:text-lg font-bold">
          <BarChart3 className="h-5 w-5 sm:h-6 sm:w-6 text-primary" />
          <span>AI Data Analyst</span>
        </a>

        {/* Desktop nav */}
        <div className="hidden md:flex items-center gap-6">
          {navLinks.map(link => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              {link.label}
            </a>
          ))}
        </div>

        <div className="flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 sm:h-9 sm:w-9"
                onClick={toggleAnimations}
                aria-label={animationsEnabled ? 'Disable animations' : 'Enable animations'}
              >
                {animationsEnabled ? (
                  <Zap className="h-4 w-4 sm:h-5 sm:w-5 text-chart-5" />
                ) : (
                  <ZapOff className="h-4 w-4 sm:h-5 sm:w-5 text-muted-foreground" />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {animationsEnabled ? 'Disable animations' : 'Enable animations'}
            </TooltipContent>
          </Tooltip>

          <ThemeSwitcher />

          {/* Mobile hamburger */}
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 md:hidden"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {/* Mobile dropdown */}
      {mobileOpen && (
        <div className="md:hidden border-t border-border glass-card px-4 pb-4 pt-2 space-y-1">
          {navLinks.map(link => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => setMobileOpen(false)}
              className="block py-2 px-3 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-secondary/50 transition-colors"
            >
              {link.label}
            </a>
          ))}
        </div>
      )}
    </nav>
  );
}
