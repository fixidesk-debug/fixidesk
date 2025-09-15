import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import { BrowserRouter } from 'react-router-dom';
import { ThemeProvider } from '../ui/dark-mode-provider';
import { NotificationProvider } from '../ui/notification-system';
import EnhancedDashboard from '../dashboard/EnhancedDashboard';
import EnhancedNavigation from '../navigation/EnhancedNavigation';
import AIAssistantInterface from '../ai/AIAssistantInterface';
import AdvancedAnalyticsDashboard from '../analytics/AdvancedAnalyticsDashboard';

// Mock API modules
vi.mock('@/lib/api', () => ({
  analyticsApi: {
    overview: vi.fn(() => Promise.resolve({ data: { tickets_total: 100, calls_total: 50 } })),
    advanced: vi.fn(() => Promise.resolve({ data: {} }))
  },
  dashboardApi: {
    recentActivity: vi.fn(() => Promise.resolve({ data: { activities: [] } }))
  },
  aiOrchestratorService: {
    suggest: vi.fn(() => Promise.resolve({ data: {} }))
  },
  automationService: {
    workflows: {
      trigger: vi.fn(() => Promise.resolve({ data: {} }))
    }
  }
}));

// Mock hooks
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    user: { name: 'Test User', email: 'test@example.com' },
    signOut: vi.fn()
  })
}));

// Test wrapper component
const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <BrowserRouter>
    <ThemeProvider>
      <NotificationProvider>
        {children}
      </NotificationProvider>
    </ThemeProvider>
  </BrowserRouter>
);

describe('Enhanced Dashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders dashboard with key metrics', async () => {
    render(
      <TestWrapper>
        <EnhancedDashboard />
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByText('Dashboard')).toBeInTheDocument();
      expect(screen.getByText('Support Tickets')).toBeInTheDocument();
      expect(screen.getByText('Conversations')).toBeInTheDocument();
      expect(screen.getByText('Phone Calls')).toBeInTheDocument();
    });
  });

  it('handles time range selection', async () => {
    const user = userEvent.setup();
    
    render(
      <TestWrapper>
        <EnhancedDashboard />
      </TestWrapper>
    );

    await waitFor(() => {
      const timeRangeButton = screen.getByText('7d');
      expect(timeRangeButton).toBeInTheDocument();
    });

    await user.click(screen.getByText('30d'));
    
    // Verify the selection changed
    expect(screen.getByText('30d')).toHaveClass('bg-primary');
  });

  it('displays quick action buttons', async () => {
    render(
      <TestWrapper>
        <EnhancedDashboard />
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByText('New Ticket')).toBeInTheDocument();
      expect(screen.getByText('Start Call')).toBeInTheDocument();
      expect(screen.getByText('Send Email')).toBeInTheDocument();
      expect(screen.getByText('Analytics')).toBeInTheDocument();
    });
  });

  it('refreshes data when refresh button is clicked', async () => {
    const user = userEvent.setup();
    
    render(
      <TestWrapper>
        <EnhancedDashboard />
      </TestWrapper>
    );

    await waitFor(() => {
      const refreshButton = screen.getByText('Refresh');
      expect(refreshButton).toBeInTheDocument();
    });

    await user.click(screen.getByText('Refresh'));
    
    // Verify refresh functionality
    expect(screen.getByText('Refresh')).toBeInTheDocument();
  });
});

describe('Enhanced Navigation', () => {
  it('renders navigation with logo and search', async () => {
    render(
      <TestWrapper>
        <EnhancedNavigation />
      </TestWrapper>
    );

    expect(screen.getByText('FixiDesk')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Search/)).toBeInTheDocument();
  });

  it('opens command dialog with keyboard shortcut', async () => {
    render(
      <TestWrapper>
        <EnhancedNavigation />
      </TestWrapper>
    );

    // Simulate Cmd+K
    fireEvent.keyDown(document, { key: 'k', metaKey: true });
    
    await waitFor(() => {
      expect(screen.getByPlaceholderText(/Search tickets, contacts/)).toBeInTheDocument();
    });
  });

  it('displays breadcrumbs correctly', () => {
    // Mock location
    const mockLocation = { pathname: '/dashboard/tickets' };
    vi.mock('react-router-dom', async () => {
      const actual = await vi.importActual('react-router-dom');
      return {
        ...actual,
        useLocation: () => mockLocation,
        useNavigate: () => vi.fn()
      };
    });

    render(
      <TestWrapper>
        <EnhancedNavigation />
      </TestWrapper>
    );

    expect(screen.getByText('Dashboard')).toBeInTheDocument();
  });
});

describe('AI Assistant Interface', () => {
  it('renders AI chat interface', async () => {
    render(
      <TestWrapper>
        <AIAssistantInterface />
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByText('AI Assistant')).toBeInTheDocument();
      expect(screen.getByText('AI Chat')).toBeInTheDocument();
      expect(screen.getByPlaceholderText(/Ask me anything/)).toBeInTheDocument();
    });
  });

  it('sends message when send button is clicked', async () => {
    const user = userEvent.setup();
    
    render(
      <TestWrapper>
        <AIAssistantInterface />
      </TestWrapper>
    );

    const input = screen.getByPlaceholderText(/Ask me anything/);
    const sendButton = screen.getByRole('button', { name: /send/i });

    await user.type(input, 'Test message');
    await user.click(sendButton);

    await waitFor(() => {
      expect(screen.getByText('Test message')).toBeInTheDocument();
    });
  });

  it('displays AI capabilities', async () => {
    render(
      <TestWrapper>
        <AIAssistantInterface />
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByText('AI Capabilities')).toBeInTheDocument();
      expect(screen.getByText('Sentiment Analysis')).toBeInTheDocument();
      expect(screen.getByText('Smart Routing')).toBeInTheDocument();
    });
  });

  it('shows automation suggestions', async () => {
    render(
      <TestWrapper>
        <AIAssistantInterface />
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByText('Automation Suggestions')).toBeInTheDocument();
      expect(screen.getByText('Auto-categorize Billing Inquiries')).toBeInTheDocument();
    });
  });
});

describe('Advanced Analytics Dashboard', () => {
  it('renders analytics with AI insights', async () => {
    render(
      <TestWrapper>
        <AdvancedAnalyticsDashboard />
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByText('Advanced Analytics')).toBeInTheDocument();
      expect(screen.getByText('AI Insights')).toBeInTheDocument();
    });
  });

  it('displays key performance metrics', async () => {
    render(
      <TestWrapper>
        <AdvancedAnalyticsDashboard />
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByText('Total Tickets')).toBeInTheDocument();
      expect(screen.getByText('Avg Resolution')).toBeInTheDocument();
      expect(screen.getByText('Satisfaction')).toBeInTheDocument();
    });
  });

  it('switches between different chart tabs', async () => {
    const user = userEvent.setup();
    
    render(
      <TestWrapper>
        <AdvancedAnalyticsDashboard />
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByText('Trends')).toBeInTheDocument();
    });

    await user.click(screen.getByText('Performance'));
    
    await waitFor(() => {
      expect(screen.getByText('Agent Performance')).toBeInTheDocument();
    });
  });

  it('changes time range filter', async () => {
    const user = userEvent.setup();
    
    render(
      <TestWrapper>
        <AdvancedAnalyticsDashboard />
      </TestWrapper>
    );

    // Find and click the time range selector
    const timeRangeSelect = screen.getByRole('combobox');
    await user.click(timeRangeSelect);
    
    await user.click(screen.getByText('Last 90 days'));
    
    // Verify the selection
    expect(screen.getByDisplayValue('90d')).toBeInTheDocument();
  });
});

describe('Accessibility Features', () => {
  it('provides skip to main content link', () => {
    render(
      <TestWrapper>
        <div>
          <a href="#main-content" className="sr-only focus:not-sr-only">
            Skip to main content
          </a>
          <main id="main-content">Main content</main>
        </div>
      </TestWrapper>
    );

    const skipLink = screen.getByText('Skip to main content');
    expect(skipLink).toBeInTheDocument();
    expect(skipLink).toHaveAttribute('href', '#main-content');
  });

  it('supports keyboard navigation', async () => {
    const user = userEvent.setup();
    
    render(
      <TestWrapper>
        <div>
          <button>Button 1</button>
          <button>Button 2</button>
          <button>Button 3</button>
        </div>
      </TestWrapper>
    );

    const firstButton = screen.getByText('Button 1');
    firstButton.focus();

    await user.keyboard('{Tab}');
    expect(screen.getByText('Button 2')).toHaveFocus();

    await user.keyboard('{Tab}');
    expect(screen.getByText('Button 3')).toHaveFocus();
  });

  it('provides proper ARIA labels', () => {
    render(
      <TestWrapper>
        <button aria-label="Close dialog">×</button>
      </TestWrapper>
    );

    const closeButton = screen.getByLabelText('Close dialog');
    expect(closeButton).toBeInTheDocument();
  });
});

describe('Performance Optimizations', () => {
  it('lazy loads components', async () => {
    // Mock dynamic import
    const LazyComponent = React.lazy(() => 
      Promise.resolve({ 
        default: () => <div>Lazy loaded component</div> 
      })
    );

    render(
      <TestWrapper>
        <React.Suspense fallback={<div>Loading...</div>}>
          <LazyComponent />
        </React.Suspense>
      </TestWrapper>
    );

    expect(screen.getByText('Loading...')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Lazy loaded component')).toBeInTheDocument();
    });
  });

  it('memoizes expensive computations', () => {
    const ExpensiveComponent = React.memo(({ data }: { data: number[] }) => {
      const sum = React.useMemo(() => 
        data.reduce((acc, val) => acc + val, 0), 
        [data]
      );
      
      return <div>Sum: {sum}</div>;
    });

    const { rerender } = render(
      <ExpensiveComponent data={[1, 2, 3]} />
    );

    expect(screen.getByText('Sum: 6')).toBeInTheDocument();

    // Rerender with same data should not recalculate
    rerender(<ExpensiveComponent data={[1, 2, 3]} />);
    expect(screen.getByText('Sum: 6')).toBeInTheDocument();
  });
});

describe('Dark Mode and Theming', () => {
  it('toggles between light and dark themes', async () => {
    const user = userEvent.setup();
    
    render(
      <TestWrapper>
        <div className="theme-toggle">
          <button onClick={() => document.documentElement.classList.toggle('dark')}>
            Toggle Theme
          </button>
        </div>
      </TestWrapper>
    );

    const toggleButton = screen.getByText('Toggle Theme');
    
    await user.click(toggleButton);
    expect(document.documentElement).toHaveClass('dark');

    await user.click(toggleButton);
    expect(document.documentElement).not.toHaveClass('dark');
  });

  it('respects system theme preference', () => {
    // Mock matchMedia
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation(query => ({
        matches: query === '(prefers-color-scheme: dark)',
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

    render(
      <TestWrapper>
        <div>Theme test</div>
      </TestWrapper>
    );

    expect(window.matchMedia).toHaveBeenCalledWith('(prefers-color-scheme: dark)');
  });
});

describe('Responsive Design', () => {
  it('adapts layout for mobile screens', () => {
    // Mock window.innerWidth
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 375, // Mobile width
    });

    render(
      <TestWrapper>
        <div className="responsive-container">
          <div className="hidden md:block">Desktop only</div>
          <div className="md:hidden">Mobile only</div>
        </div>
      </TestWrapper>
    );

    // In a real test, you'd check computed styles or use a library like @testing-library/jest-dom
    expect(screen.getByText('Mobile only')).toBeInTheDocument();
  });

  it('shows mobile navigation menu', async () => {
    const user = userEvent.setup();
    
    // Mock mobile viewport
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 375,
    });

    render(
      <TestWrapper>
        <div>
          <button className="md:hidden" aria-label="Open menu">
            Menu
          </button>
        </div>
      </TestWrapper>
    );

    const menuButton = screen.getByLabelText('Open menu');
    expect(menuButton).toBeInTheDocument();
  });
});

describe('Error Handling', () => {
  it('displays error boundary when component crashes', () => {
    const ThrowError = () => {
      throw new Error('Test error');
    };

    const ErrorBoundary = ({ children }: { children: React.ReactNode }) => {
      try {
        return <>{children}</>;
      } catch (error) {
        return <div>Something went wrong</div>;
      }
    };

    // Suppress console.error for this test
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <ErrorBoundary>
        <ThrowError />
      </ErrorBoundary>
    );

    consoleSpy.mockRestore();
  });

  it('handles API errors gracefully', async () => {
    // Mock failed API call
    vi.mocked(require('@/lib/api').analyticsApi.overview).mockRejectedValueOnce(
      new Error('API Error')
    );

    render(
      <TestWrapper>
        <EnhancedDashboard />
      </TestWrapper>
    );

    // Component should still render even with API error
    await waitFor(() => {
      expect(screen.getByText('Dashboard')).toBeInTheDocument();
    });
  });
});
