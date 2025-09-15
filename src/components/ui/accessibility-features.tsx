import React, { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { 
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { 
  Accessibility, 
  Volume2, 
  VolumeX, 
  Eye, 
  EyeOff, 
  Type, 
  Contrast,
  MousePointer,
  Keyboard,
  Focus
} from 'lucide-react';

// Skip to main content link
export function SkipToMainContent() {
  return (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 z-50 bg-blue-600 text-white px-4 py-2 rounded-md font-medium"
    >
      Skip to main content
    </a>
  );
}

// Screen reader announcements
export function ScreenReaderAnnouncement({ message }: { message: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="sr-only"
    >
      {message}
    </div>
  );
}

// Focus trap for modals and dialogs
export function useFocusTrap(isActive: boolean) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isActive) return;

    const container = containerRef.current;
    if (!container) return;

    const focusableElements = container.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    
    const firstElement = focusableElements[0] as HTMLElement;
    const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement;

    const handleTabKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;

      if (e.shiftKey) {
        if (document.activeElement === firstElement) {
          lastElement?.focus();
          e.preventDefault();
        }
      } else {
        if (document.activeElement === lastElement) {
          firstElement?.focus();
          e.preventDefault();
        }
      }
    };

    const handleEscapeKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const closeButton = container.querySelector('[data-close-modal]') as HTMLElement;
        closeButton?.click();
      }
    };

    document.addEventListener('keydown', handleTabKey);
    document.addEventListener('keydown', handleEscapeKey);
    firstElement?.focus();

    return () => {
      document.removeEventListener('keydown', handleTabKey);
      document.removeEventListener('keydown', handleEscapeKey);
    };
  }, [isActive]);

  return containerRef;
}

// Keyboard navigation hook
export function useKeyboardNavigation(
  items: string[],
  onSelect: (item: string) => void,
  isActive: boolean = true
) {
  const [activeIndex, setActiveIndex] = useState(-1);

  useEffect(() => {
    if (!isActive) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          setActiveIndex(prev => (prev + 1) % items.length);
          break;
        case 'ArrowUp':
          e.preventDefault();
          setActiveIndex(prev => (prev - 1 + items.length) % items.length);
          break;
        case 'Enter':
        case ' ':
          e.preventDefault();
          if (activeIndex >= 0) {
            onSelect(items[activeIndex]);
          }
          break;
        case 'Escape':
          setActiveIndex(-1);
          break;
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [items, onSelect, activeIndex, isActive]);

  return { activeIndex, setActiveIndex };
}

// Accessible form field component
export function AccessibleFormField({
  id,
  label,
  error,
  required = false,
  description,
  children
}: {
  id: string;
  label: string;
  error?: string;
  required?: boolean;
  description?: string;
  children: React.ReactNode;
}) {
  const errorId = error ? `${id}-error` : undefined;
  const descriptionId = description ? `${id}-description` : undefined;

  return (
    <div className="space-y-2">
      <label 
        htmlFor={id}
        className="block text-sm font-medium text-gray-700 dark:text-gray-300"
      >
        {label}
        {required && (
          <span className="text-red-500 ml-1" aria-label="required">
            *
          </span>
        )}
      </label>
      
      {description && (
        <p id={descriptionId} className="text-sm text-gray-600 dark:text-gray-400">
          {description}
        </p>
      )}
      
      <div>
        {React.cloneElement(children as React.ReactElement, {
          id,
          'aria-required': required,
          'aria-invalid': !!error,
          'aria-describedby': [descriptionId, errorId].filter(Boolean).join(' ') || undefined
        })}
      </div>
      
      {error && (
        <p id={errorId} role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

// High contrast mode toggle
export function useHighContrastMode() {
  const [isHighContrast, setIsHighContrast] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('high-contrast-mode');
    if (saved) {
      setIsHighContrast(JSON.parse(saved));
    }
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('high-contrast', isHighContrast);
    localStorage.setItem('high-contrast-mode', JSON.stringify(isHighContrast));
  }, [isHighContrast]);

  return { isHighContrast, toggleHighContrast: () => setIsHighContrast(!isHighContrast) };
}

// Font size adjustment
export function useFontSizeAdjustment() {
  const [fontSize, setFontSize] = useState(16);

  useEffect(() => {
    const saved = localStorage.getItem('font-size');
    if (saved) {
      setFontSize(parseInt(saved));
    }
  }, []);

  useEffect(() => {
    document.documentElement.style.fontSize = `${fontSize}px`;
    localStorage.setItem('font-size', fontSize.toString());
  }, [fontSize]);

  const increaseFontSize = () => setFontSize(prev => Math.min(prev + 2, 24));
  const decreaseFontSize = () => setFontSize(prev => Math.max(prev - 2, 12));
  const resetFontSize = () => setFontSize(16);

  return { fontSize, increaseFontSize, decreaseFontSize, resetFontSize };
}

// Reduced motion preference
export function useReducedMotion() {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mediaQuery.matches);

    const handleChange = () => setPrefersReducedMotion(mediaQuery.matches);
    mediaQuery.addEventListener('change', handleChange);

    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  return prefersReducedMotion;
}

// Screen reader detection
export function useScreenReader() {
  const [isScreenReader, setIsScreenReader] = useState(false);

  useEffect(() => {
    // Check for common screen reader indicators
    const hasScreenReader = 
      navigator.userAgent.includes('NVDA') ||
      navigator.userAgent.includes('JAWS') ||
      navigator.userAgent.includes('VoiceOver') ||
      window.speechSynthesis !== undefined;

    setIsScreenReader(hasScreenReader);
  }, []);

  return isScreenReader;
}

// Accessible data table
export function AccessibleTable({
  data,
  columns,
  caption,
  sortable = false,
  onSort
}: {
  data: any[];
  columns: Array<{
    key: string;
    header: string;
    sortable?: boolean;
  }>;
  caption: string;
  sortable?: boolean;
  onSort?: (column: string, direction: 'asc' | 'desc') => void;
}) {
  const [sortColumn, setSortColumn] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const handleSort = (column: string) => {
    if (!sortable) return;

    const newDirection = sortColumn === column && sortDirection === 'asc' ? 'desc' : 'asc';
    setSortColumn(column);
    setSortDirection(newDirection);
    onSort?.(column, newDirection);
  };

  return (
    <table role="table" className="w-full border-collapse">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr>
          {columns.map((column) => (
            <th
              key={column.key}
              scope="col"
              className="px-4 py-2 text-left font-medium border-b"
              {...(sortable && column.sortable && {
                tabIndex: 0,
                role: 'button',
                'aria-sort': sortColumn === column.key 
                  ? sortDirection === 'asc' ? 'ascending' : 'descending'
                  : 'none',
                onClick: () => handleSort(column.key),
                onKeyDown: (e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleSort(column.key);
                  }
                }
              })}
            >
              {column.header}
              {sortable && column.sortable && sortColumn === column.key && (
                <span aria-hidden="true">
                  {sortDirection === 'asc' ? ' ↑' : ' ↓'}
                </span>
              )}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {data.map((row, index) => (
          <tr key={index}>
            {columns.map((column) => (
              <td key={column.key} className="px-4 py-2 border-b">
                {row[column.key]}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// Accessibility toolbar
export function AccessibilityToolbar() {
  const { isHighContrast, toggleHighContrast } = useHighContrastMode();
  const { fontSize, increaseFontSize, decreaseFontSize, resetFontSize } = useFontSizeAdjustment();
  const [isVisible, setIsVisible] = useState(false);

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setIsVisible(!isVisible)}
        className="fixed top-4 right-4 z-50"
        aria-label="Toggle accessibility options"
      >
        <Accessibility className="h-4 w-4" />
      </Button>

      {isVisible && (
        <div
          className="fixed top-16 right-4 z-50 bg-white dark:bg-gray-800 border rounded-lg shadow-lg p-4 space-y-3"
          role="dialog"
          aria-label="Accessibility options"
        >
          <h3 className="font-medium text-sm">Accessibility Options</h3>
          
          <div className="space-y-2">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={toggleHighContrast}
                    className="w-full justify-start"
                    aria-pressed={isHighContrast}
                  >
                    <Contrast className="h-4 w-4 mr-2" />
                    High Contrast
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Toggle high contrast mode for better visibility</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>

            <div className="flex items-center space-x-2">
              <Button
                variant="outline"
                size="sm"
                onClick={decreaseFontSize}
                aria-label="Decrease font size"
              >
                <Type className="h-3 w-3" />
                -
              </Button>
              <span className="text-sm px-2">{fontSize}px</span>
              <Button
                variant="outline"
                size="sm"
                onClick={increaseFontSize}
                aria-label="Increase font size"
              >
                <Type className="h-4 w-4" />
                +
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={resetFontSize}
                aria-label="Reset font size"
              >
                Reset
              </Button>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const mainContent = document.getElementById('main-content');
                mainContent?.focus();
              }}
              className="w-full justify-start"
            >
              <Focus className="h-4 w-4 mr-2" />
              Focus Main Content
            </Button>
          </div>
        </div>
      )}
    </>
  );
}

// Live region for dynamic content announcements
export function LiveRegion({ 
  message, 
  priority = 'polite' 
}: { 
  message: string; 
  priority?: 'polite' | 'assertive' | 'off';
}) {
  return (
    <div
      role="status"
      aria-live={priority}
      aria-atomic="true"
      className="sr-only"
    >
      {message}
    </div>
  );
}

// Accessible progress indicator
export function AccessibleProgress({
  value,
  max = 100,
  label,
  description
}: {
  value: number;
  max?: number;
  label: string;
  description?: string;
}) {
  const percentage = Math.round((value / max) * 100);

  return (
    <div className="space-y-2">
      <div className="flex justify-between text-sm">
        <span>{label}</span>
        <span>{percentage}%</span>
      </div>
      <div
        role="progressbar"
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-label={label}
        aria-describedby={description ? `${label}-description` : undefined}
        className="w-full bg-gray-200 rounded-full h-2"
      >
        <div
          className="bg-blue-600 h-2 rounded-full transition-all duration-300"
          style={{ width: `${percentage}%` }}
        />
      </div>
      {description && (
        <p id={`${label}-description`} className="text-xs text-gray-600">
          {description}
        </p>
      )}
    </div>
  );
}

// Accessible modal dialog
export function AccessibleModal({
  isOpen,
  onClose,
  title,
  children
}: {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const modalRef = useFocusTrap(isOpen);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      document.body.setAttribute('aria-hidden', 'true');
    } else {
      document.body.style.overflow = '';
      document.body.removeAttribute('aria-hidden');
    }

    return () => {
      document.body.style.overflow = '';
      document.body.removeAttribute('aria-hidden');
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div
        ref={modalRef}
        className="bg-white dark:bg-gray-800 rounded-lg shadow-xl max-w-md w-full mx-4 p-6"
      >
        <div className="flex justify-between items-center mb-4">
          <h2 id="modal-title" className="text-lg font-semibold">
            {title}
          </h2>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            data-close-modal
            aria-label="Close modal"
          >
            ×
          </Button>
        </div>
        {children}
      </div>
    </div>
  );
}
