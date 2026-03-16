import { useState, useRef, useEffect } from 'react';
import { Palette } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useCustomTheme } from '@/lib/theme-context';
import type { ThemeDef } from '@/lib/themes';

export default function ThemeSwitcher() {
    const { activeTheme, setActiveTheme, allThemes } = useCustomTheme();
    const [open, setOpen] = useState(false);
    const panelRef = useRef<HTMLDivElement>(null);
    const btnRef = useRef<HTMLButtonElement>(null);

    // close on outside click
    useEffect(() => {
        if (!open) return;
        const handler = (e: MouseEvent) => {
            if (
                panelRef.current && !panelRef.current.contains(e.target as Node) &&
                btnRef.current && !btnRef.current.contains(e.target as Node)
            ) setOpen(false);
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, [open]);

    const lightThemes = allThemes.filter(t => t.base === 'light');
    const darkThemes = allThemes.filter(t => t.base === 'dark');

    const renderGrid = (list: ThemeDef[]) => (
        <div className="grid grid-cols-3 gap-1.5">
            {list.map(t => (
                <button
                    key={t.id}
                    onClick={() => { setActiveTheme(t.id); setOpen(false); }}
                    className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-all duration-150 border
            ${activeTheme === t.id
                            ? 'border-primary bg-primary/15 text-foreground shadow-sm'
                            : 'border-transparent hover:bg-secondary/60 text-muted-foreground hover:text-foreground'
                        }`}
                >
                    <span
                        className="h-3 w-3 rounded-full shrink-0 ring-1 ring-black/10"
                        style={{ background: t.color }}
                    />
                    <span className="truncate">{t.label}</span>
                </button>
            ))}
        </div>
    );

    return (
        <div className="relative">
            <Tooltip>
                <TooltipTrigger asChild>
                    <Button
                        ref={btnRef}
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 sm:h-9 sm:w-9"
                        onClick={() => setOpen(o => !o)}
                        aria-label="Change theme"
                    >
                        <Palette className="h-4 w-4 sm:h-5 sm:w-5" />
                    </Button>
                </TooltipTrigger>
                <TooltipContent>Change theme</TooltipContent>
            </Tooltip>

            {open && (
                <div
                    ref={panelRef}
                    className="absolute right-0 top-full mt-2 w-[420px] max-h-[70vh] overflow-y-auto rounded-xl border bg-popover/95 backdrop-blur-xl shadow-2xl p-3 z-[100] animate-in fade-in slide-in-from-top-2 duration-200"
                    style={{ scrollbarWidth: 'thin' }}
                >
                    <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-2 px-1">Light</p>
                    {renderGrid(lightThemes)}
                    <div className="my-3 border-t border-border" />
                    <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-2 px-1">Dark</p>
                    {renderGrid(darkThemes)}
                </div>
            )}
        </div>
    );
}
