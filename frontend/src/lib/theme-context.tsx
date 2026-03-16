/**
 * Custom theme context — directly manages CSS classes on <html>.
 *
 * Bypasses next-themes for the named theme (e.g. "dracula", "nord")
 * and directly sets:
 *   - The "dark" class when the theme's base is "dark"
 *   - The theme-name class (e.g. "dracula") for CSS variable overrides
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { themes, type ThemeDef } from '@/lib/themes';

interface ThemeContextValue {
    activeTheme: string;
    setActiveTheme: (id: string) => void;
    allThemes: ThemeDef[];
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const STORAGE_KEY = 'mr-analyst-theme';

// All theme IDs (used to clean up old classes)
const ALL_THEME_IDS = themes.map(t => t.id);

export function CustomThemeProvider({ children }: { children: ReactNode }) {
    const [activeTheme, setActiveThemeState] = useState<string>(() => {
        if (typeof window !== 'undefined') {
            return localStorage.getItem(STORAGE_KEY) || 'dark';
        }
        return 'dark';
    });

    const setActiveTheme = (id: string) => {
        setActiveThemeState(id);
        localStorage.setItem(STORAGE_KEY, id);
    };

    // Apply classes directly to <html>
    useEffect(() => {
        const def = themes.find(t => t.id === activeTheme);
        if (!def) return;

        const root = document.documentElement;

        // 1. Remove all old theme classes
        ALL_THEME_IDS.forEach(id => root.classList.remove(id));

        // 2. Handle dark/light base class
        if (def.base === 'dark') {
            root.classList.add('dark');
        } else {
            root.classList.remove('dark');
        }

        // 3. Add the specific theme class (skip for "light" and "dark" defaults)
        if (activeTheme !== 'light' && activeTheme !== 'dark') {
            root.classList.add(activeTheme);
        }

        // 4. Also set the color-scheme for browser chrome
        root.style.colorScheme = def.base;
    }, [activeTheme]);

    return (
        <ThemeContext.Provider value={{ activeTheme, setActiveTheme, allThemes: themes }}>
            {children}
        </ThemeContext.Provider>
    );
}

export function useCustomTheme() {
    const ctx = useContext(ThemeContext);
    if (!ctx) throw new Error('useCustomTheme must be used within CustomThemeProvider');
    return ctx;
}
