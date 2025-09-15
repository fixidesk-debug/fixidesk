import React, { lazy, Suspense, memo, useMemo, useCallback } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { SpinnerLoader, PageLoader } from './loading-states';

// Lazy loading wrapper with error boundary
export function LazyComponent({ 
  component: Component, 
  fallback = <PageLoader />,
  errorFallback = <div>Error loading component</div>
}: {
  component: React.ComponentType<any>;
  fallback?: React.ReactNode;
  errorFallback?: React.ReactNode;
}) {
  return (
    <ErrorBoundary fallback={errorFallback}>
      <Suspense fallback={fallback}>
        <Component />
      </Suspense>
    </ErrorBoundary>
  );
}

// Virtual scrolling for large lists
export function VirtualizedList<T>({
  items,
  itemHeight = 50,
  containerHeight = 400,
  renderItem,
  overscan = 5
}: {
  items: T[];
  itemHeight?: number;
  containerHeight?: number;
  renderItem: (item: T, index: number) => React.ReactNode;
  overscan?: number;
}) {
  const [scrollTop, setScrollTop] = React.useState(0);
  
  const visibleStart = Math.floor(scrollTop / itemHeight);
  const visibleEnd = Math.min(
    visibleStart + Math.ceil(containerHeight / itemHeight),
    items.length - 1
  );
  
  const paddingTop = visibleStart * itemHeight;
  const paddingBottom = (items.length - visibleEnd - 1) * itemHeight;
  
  const visibleItems = items.slice(
    Math.max(0, visibleStart - overscan),
    Math.min(items.length, visibleEnd + 1 + overscan)
  );

  return (
    <div
      style={{ height: containerHeight, overflow: 'auto' }}
      onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
    >
      <div style={{ paddingTop, paddingBottom }}>
        {visibleItems.map((item, index) => (
          <div key={visibleStart - overscan + index} style={{ height: itemHeight }}>
            {renderItem(item, visibleStart - overscan + index)}
          </div>
        ))}
      </div>
    </div>
  );
}

// Debounced search input
export function DebouncedInput({
  value,
  onChange,
  delay = 300,
  ...props
}: {
  value: string;
  onChange: (value: string) => void;
  delay?: number;
  [key: string]: any;
}) {
  const [localValue, setLocalValue] = React.useState(value);

  React.useEffect(() => {
    setLocalValue(value);
  }, [value]);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      onChange(localValue);
    }, delay);

    return () => clearTimeout(timer);
  }, [localValue, delay, onChange]);

  return (
    <input
      {...props}
      value={localValue}
      onChange={(e) => setLocalValue(e.target.value)}
    />
  );
}

// Intersection Observer hook for lazy loading
export function useIntersectionObserver(
  elementRef: React.RefObject<Element>,
  { threshold = 0, root = null, rootMargin = '0%' }: IntersectionObserverInit = {}
) {
  const [entry, setEntry] = React.useState<IntersectionObserverEntry>();

  const frozen = entry?.isIntersecting;

  const updateEntry = ([entry]: IntersectionObserverEntry[]): void => {
    setEntry(entry);
  };

  React.useEffect(() => {
    const node = elementRef?.current;
    const hasIOSupport = !!window.IntersectionObserver;

    if (!hasIOSupport || frozen || !node) return;

    const observerParams = { threshold, root, rootMargin };
    const observer = new IntersectionObserver(updateEntry, observerParams);

    observer.observe(node);

    return () => observer.disconnect();
  }, [elementRef?.current, JSON.stringify({ threshold, root, rootMargin }), frozen]);

  return entry;
}

// Lazy loading image component
export const LazyImage = memo(({
  src,
  alt,
  placeholder = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMzIwIiBoZWlnaHQ9IjE4MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMzIwIiBoZWlnaHQ9IjE4MCIgZmlsbD0iI2Y1ZjVmNSIvPjx0ZXh0IHg9IjUwJSIgeT0iNTAlIiBkb21pbmFudC1iYXNlbGluZT0ibWlkZGxlIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBmb250LWZhbWlseT0ibW9ub3NwYWNlIiBmb250LXNpemU9IjI2cHgiIGZpbGw9IiNjY2MiPkxvYWRpbmcuLi48L3RleHQ+PC9zdmc+',
  className = '',
  ...props
}: {
  src: string;
  alt: string;
  placeholder?: string;
  className?: string;
  [key: string]: any;
}) => {
  const [imageSrc, setImageSrc] = React.useState(placeholder);
  const [imageRef, setImageRef] = React.useState<HTMLImageElement | null>(null);
  const entry = useIntersectionObserver(React.useRef(imageRef), {
    threshold: 0.1,
  });

  React.useEffect(() => {
    if (entry?.isIntersecting) {
      setImageSrc(src);
    }
  }, [src, entry]);

  return (
    <img
      ref={setImageRef}
      src={imageSrc}
      alt={alt}
      className={className}
      {...props}
    />
  );
});

LazyImage.displayName = 'LazyImage';

// Memoized table component
export const MemoizedTable = memo(({
  data,
  columns,
  keyExtractor,
  onRowClick
}: {
  data: any[];
  columns: Array<{
    key: string;
    header: string;
    render?: (item: any) => React.ReactNode;
  }>;
  keyExtractor: (item: any) => string;
  onRowClick?: (item: any) => void;
}) => {
  const memoizedRows = useMemo(() => {
    return data.map((item) => (
      <tr
        key={keyExtractor(item)}
        onClick={() => onRowClick?.(item)}
        className="hover:bg-gray-50 cursor-pointer"
      >
        {columns.map((column) => (
          <td key={column.key} className="px-4 py-2">
            {column.render ? column.render(item) : item[column.key]}
          </td>
        ))}
      </tr>
    ));
  }, [data, columns, keyExtractor, onRowClick]);

  return (
    <table className="w-full border-collapse">
      <thead>
        <tr className="border-b">
          {columns.map((column) => (
            <th key={column.key} className="px-4 py-2 text-left font-medium">
              {column.header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>{memoizedRows}</tbody>
    </table>
  );
});

MemoizedTable.displayName = 'MemoizedTable';

// Performance monitoring hook
export function usePerformanceMonitor(componentName: string) {
  React.useEffect(() => {
    const startTime = performance.now();
    
    return () => {
      const endTime = performance.now();
      const renderTime = endTime - startTime;
      
      if (renderTime > 16) { // More than one frame (60fps)
        console.warn(`${componentName} took ${renderTime.toFixed(2)}ms to render`);
      }
    };
  });
}

// Bundle splitting utilities
export const LazyDashboard = lazy(() => import('../dashboard/EnhancedDashboard'));
export const LazyAnalytics = lazy(() => import('../analytics/AdvancedAnalyticsDashboard'));
export const LazyAIAssistant = lazy(() => import('../ai/AIAssistantInterface'));
export const LazyCRM = lazy(() => import('../crm/CRMDashboard'));
export const LazyMarketing = lazy(() => import('../marketing/MarketingManagement'));
export const LazyChat = lazy(() => import('../chat/ChatDetailView'));
export const LazyTickets = lazy(() => import('../tickets/TicketDetailView'));
export const LazySettings = lazy(() => import('../settings/IntegrationsSettings'));

// Preload critical components
export function preloadComponents() {
  const preloadPromises = [
    import('../dashboard/EnhancedDashboard'),
    import('../navigation/EnhancedNavigation'),
  ];
  
  return Promise.all(preloadPromises);
}

// Resource preloader
export function ResourcePreloader({ resources }: { resources: string[] }) {
  React.useEffect(() => {
    resources.forEach((resource) => {
      const link = document.createElement('link');
      link.rel = 'preload';
      link.href = resource;
      
      if (resource.endsWith('.js')) {
        link.as = 'script';
      } else if (resource.endsWith('.css')) {
        link.as = 'style';
      } else if (resource.match(/\.(jpg|jpeg|png|webp|svg)$/)) {
        link.as = 'image';
      }
      
      document.head.appendChild(link);
    });
  }, [resources]);

  return null;
}

// Memory usage monitor
export function useMemoryMonitor() {
  const [memoryInfo, setMemoryInfo] = React.useState<any>(null);

  React.useEffect(() => {
    const updateMemoryInfo = () => {
      if ('memory' in performance) {
        setMemoryInfo((performance as any).memory);
      }
    };

    updateMemoryInfo();
    const interval = setInterval(updateMemoryInfo, 5000);

    return () => clearInterval(interval);
  }, []);

  return memoryInfo;
}

// Optimized event handlers
export function useOptimizedCallback<T extends (...args: any[]) => any>(
  callback: T,
  deps: React.DependencyList
): T {
  return useCallback(callback, deps);
}

export function useOptimizedMemo<T>(
  factory: () => T,
  deps: React.DependencyList
): T {
  return useMemo(factory, deps);
}

// Component wrapper for performance optimization
export function withPerformanceOptimization<P extends object>(
  Component: React.ComponentType<P>,
  options: {
    memo?: boolean;
    displayName?: string;
    shouldUpdate?: (prevProps: P, nextProps: P) => boolean;
  } = {}
) {
  const { memo: shouldMemo = true, displayName, shouldUpdate } = options;

  let OptimizedComponent = Component;

  if (shouldMemo) {
    OptimizedComponent = memo(Component, shouldUpdate);
  }

  if (displayName) {
    OptimizedComponent.displayName = displayName;
  }

  return OptimizedComponent;
}

// Batch state updates
export function useBatchedState<T>(initialState: T) {
  const [state, setState] = React.useState(initialState);
  const batchedUpdates = React.useRef<Partial<T>[]>([]);

  const batchUpdate = useCallback((update: Partial<T>) => {
    batchedUpdates.current.push(update);
    
    // Use requestAnimationFrame to batch updates
    requestAnimationFrame(() => {
      if (batchedUpdates.current.length > 0) {
        const updates = batchedUpdates.current;
        batchedUpdates.current = [];
        
        setState(prevState => 
          updates.reduce((acc, update) => ({ ...acc, ...update }), prevState)
        );
      }
    });
  }, []);

  return [state, batchUpdate] as const;
}
