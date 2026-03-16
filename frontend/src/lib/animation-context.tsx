import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';

interface AnimationContextValue {
  animationsEnabled: boolean;
  toggleAnimations: () => void;
}

const AnimationContext = createContext<AnimationContextValue>({
  animationsEnabled: true,
  toggleAnimations: () => {},
});

export function AnimationProvider({ children }: { children: ReactNode }) {
  const [animationsEnabled, setAnimationsEnabled] = useState(() => {
    try { return localStorage.getItem('animations_enabled') !== 'false'; } catch { return true; }
  });

  const toggleAnimations = useCallback(() => {
    setAnimationsEnabled(prev => {
      const next = !prev;
      localStorage.setItem('animations_enabled', String(next));
      return next;
    });
  }, []);

  return (
    <AnimationContext.Provider value={{ animationsEnabled, toggleAnimations }}>
      {children}
    </AnimationContext.Provider>
  );
}

export function useAnimations() {
  return useContext(AnimationContext);
}
