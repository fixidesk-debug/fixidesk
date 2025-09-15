import React, { createContext, useContext, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Moon, Sun, Monitor } from 'lucide-react';

type Theme = 'dark' | 'light' | 'system';

type ThemeProviderProps = {
  children: React.ReactNode;
  defaultTheme?: Theme;
  storageKey?: string;
};

type ThemeProviderState = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  actualTheme: 'dark' | 'light';
};

const initialState: ThemeProviderState = {
  theme: 'system',
  setTheme: () => null,
  actualTheme: 'light',
};

const ThemeProviderContext = createContext<ThemeProviderState>(initialState);

export function ThemeProvider({
  children,
  defaultTheme = 'system',
  storageKey = 'fixidesk-ui-theme',
  ...props
}: ThemeProviderProps) {
  const [theme, setTheme] = useState<Theme>(
    () => (localStorage.getItem(storageKey) as Theme) || defaultTheme
  );
  const [actualTheme, setActualTheme] = useState<'dark' | 'light'>('light');

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark');

    let resolvedTheme: 'dark' | 'light';

    if (theme === 'system') {
      const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light';
      resolvedTheme = systemTheme;
    } else {
      resolvedTheme = theme;
    }

    root.classList.add(resolvedTheme);
    setActualTheme(resolvedTheme);

    // Update meta theme-color for mobile browsers
    const metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (metaThemeColor) {
      metaThemeColor.setAttribute(
        'content',
        resolvedTheme === 'dark' ? '#0f172a' : '#ffffff'
      );
    }
  }, [theme]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    
    const handleChange = () => {
      if (theme === 'system') {
        const systemTheme = mediaQuery.matches ? 'dark' : 'light';
        const root = window.document.documentElement;
        root.classList.remove('light', 'dark');
        root.classList.add(systemTheme);
        setActualTheme(systemTheme);
      }
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [theme]);

  const value = {
    theme,
    setTheme: (theme: Theme) => {
      localStorage.setItem(storageKey, theme);
      setTheme(theme);
    },
    actualTheme,
  };

  return (
    <ThemeProviderContext.Provider {...props} value={value}>
      {children}
    </ThemeProviderContext.Provider>
  );
}

export const useTheme = () => {
  const context = useContext(ThemeProviderContext);

  if (context === undefined)
    throw new Error('useTheme must be used within a ThemeProvider');

  return context;
};

export function ThemeToggle() {
  const { theme, setTheme, actualTheme } = useTheme();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm">
          {actualTheme === 'light' ? (
            <Sun className="h-4 w-4" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
          <span className="sr-only">Toggle theme</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => setTheme('light')}>
          <Sun className="mr-2 h-4 w-4" />
          <span>Light</span>
          {theme === 'light' && <span className="ml-auto">✓</span>}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme('dark')}>
          <Moon className="mr-2 h-4 w-4" />
          <span>Dark</span>
          {theme === 'dark' && <span className="ml-auto">✓</span>}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme('system')}>
          <Monitor className="mr-2 h-4 w-4" />
          <span>System</span>
          {theme === 'system' && <span className="ml-auto">✓</span>}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// Enhanced dark mode styles for specific components
export const darkModeStyles = {
  card: {
    light: 'bg-white border-gray-200 shadow-sm',
    dark: 'bg-gray-900 border-gray-800 shadow-lg'
  },
  input: {
    light: 'bg-white border-gray-300 text-gray-900 placeholder-gray-500',
    dark: 'bg-gray-800 border-gray-600 text-gray-100 placeholder-gray-400'
  },
  button: {
    primary: {
      light: 'bg-blue-600 hover:bg-blue-700 text-white',
      dark: 'bg-blue-500 hover:bg-blue-600 text-white'
    },
    secondary: {
      light: 'bg-gray-100 hover:bg-gray-200 text-gray-900 border-gray-300',
      dark: 'bg-gray-800 hover:bg-gray-700 text-gray-100 border-gray-600'
    }
  },
  text: {
    primary: {
      light: 'text-gray-900',
      dark: 'text-gray-100'
    },
    secondary: {
      light: 'text-gray-600',
      dark: 'text-gray-400'
    },
    muted: {
      light: 'text-gray-500',
      dark: 'text-gray-500'
    }
  },
  background: {
    primary: {
      light: 'bg-white',
      dark: 'bg-gray-900'
    },
    secondary: {
      light: 'bg-gray-50',
      dark: 'bg-gray-800'
    },
    accent: {
      light: 'bg-blue-50',
      dark: 'bg-blue-950'
    }
  },
  border: {
    light: 'border-gray-200',
    dark: 'border-gray-700'
  }
};

// Hook to get theme-aware styles
export function useThemeStyles() {
  const { actualTheme } = useTheme();
  
  const getStyle = (styleKey: keyof typeof darkModeStyles, variant?: string) => {
    const styles = darkModeStyles[styleKey];
    if (variant && typeof styles === 'object' && variant in styles) {
      return (styles as any)[variant][actualTheme];
    }
    if (typeof styles === 'object' && 'light' in styles && 'dark' in styles) {
      return (styles as any)[actualTheme];
    }
    return '';
  };

  return { getStyle, theme: actualTheme };
}

// Theme-aware component wrapper
export function ThemeAware({ 
  children, 
  lightClass = '', 
  darkClass = '' 
}: { 
  children: React.ReactNode;
  lightClass?: string;
  darkClass?: string;
}) {
  const { actualTheme } = useTheme();
  
  return (
    <div className={actualTheme === 'light' ? lightClass : darkClass}>
      {children}
    </div>
  );
}

// Enhanced color palette for dark mode
export const themeColors = {
  light: {
    primary: '#3B82F6',
    secondary: '#6B7280',
    success: '#10B981',
    warning: '#F59E0B',
    error: '#EF4444',
    background: '#FFFFFF',
    surface: '#F9FAFB',
    text: '#111827',
    textSecondary: '#6B7280',
    border: '#E5E7EB'
  },
  dark: {
    primary: '#60A5FA',
    secondary: '#9CA3AF',
    success: '#34D399',
    warning: '#FBBF24',
    error: '#F87171',
    background: '#111827',
    surface: '#1F2937',
    text: '#F9FAFB',
    textSecondary: '#9CA3AF',
    border: '#374151'
  }
};

// CSS variables for dynamic theming
export function injectThemeVariables() {
  const { actualTheme } = useTheme();
  const colors = themeColors[actualTheme];
  
  useEffect(() => {
    const root = document.documentElement;
    Object.entries(colors).forEach(([key, value]) => {
      root.style.setProperty(`--color-${key}`, value);
    });
  }, [actualTheme, colors]);
}
