import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { 
  Menu, 
  X, 
  Home, 
  MessageSquare, 
  Phone, 
  Users, 
  Mail, 
  BarChart3, 
  Settings,
  Ticket,
  Bot,
  Calendar,
  FileText,
  Zap
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';

interface NavigationItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  href: string;
  badge?: number;
  children?: NavigationItem[];
}

const navigationItems: NavigationItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: <Home className="h-4 w-4" />,
    href: '/dashboard'
  },
  {
    id: 'tickets',
    label: 'Tickets',
    icon: <Ticket className="h-4 w-4" />,
    href: '/dashboard/tickets',
    badge: 12
  },
  {
    id: 'chat',
    label: 'Chat',
    icon: <MessageSquare className="h-4 w-4" />,
    href: '/dashboard/chat',
    badge: 3
  },
  {
    id: 'voice',
    label: 'Voice',
    icon: <Phone className="h-4 w-4" />,
    href: '/dashboard/voice'
  },
  {
    id: 'crm',
    label: 'CRM',
    icon: <Users className="h-4 w-4" />,
    href: '/dashboard/crm',
    children: [
      { id: 'contacts', label: 'Contacts', icon: <Users className="h-3 w-3" />, href: '/dashboard/crm/contacts' },
      { id: 'leads', label: 'Leads', icon: <Users className="h-3 w-3" />, href: '/dashboard/crm/leads' },
      { id: 'opportunities', label: 'Opportunities', icon: <Users className="h-3 w-3" />, href: '/dashboard/crm/opportunities' }
    ]
  },
  {
    id: 'marketing',
    label: 'Marketing',
    icon: <Mail className="h-4 w-4" />,
    href: '/dashboard/marketing'
  },
  {
    id: 'analytics',
    label: 'Analytics',
    icon: <BarChart3 className="h-4 w-4" />,
    href: '/dashboard/analytics'
  },
  {
    id: 'ai-assistant',
    label: 'AI Assistant',
    icon: <Bot className="h-4 w-4" />,
    href: '/dashboard/ai-assistant'
  },
  {
    id: 'automations',
    label: 'Automations',
    icon: <Zap className="h-4 w-4" />,
    href: '/dashboard/automations'
  },
  {
    id: 'knowledge',
    label: 'Knowledge Base',
    icon: <FileText className="h-4 w-4" />,
    href: '/dashboard/knowledge'
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: <Settings className="h-4 w-4" />,
    href: '/dashboard/settings'
  }
];

interface ResponsiveLayoutProps {
  children: React.ReactNode;
}

export function ResponsiveLayout({ children }: ResponsiveLayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [expandedItems, setExpandedItems] = useState<string[]>([]);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkScreenSize = () => {
      setIsMobile(window.innerWidth < 768);
    };

    checkScreenSize();
    window.addEventListener('resize', checkScreenSize);
    return () => window.removeEventListener('resize', checkScreenSize);
  }, []);

  const toggleExpanded = (itemId: string) => {
    setExpandedItems(prev => 
      prev.includes(itemId) 
        ? prev.filter(id => id !== itemId)
        : [...prev, itemId]
    );
  };

  const isActive = (href: string) => {
    return location.pathname === href || location.pathname.startsWith(href + '/');
  };

  const NavigationContent = () => (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b">
        <div className="flex items-center space-x-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
            <MessageSquare className="h-4 w-4 text-primary-foreground" />
          </div>
          <span className="font-bold text-lg">FixiDesk</span>
        </div>
      </div>
      
      <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
        {navigationItems.map((item) => (
          <div key={item.id}>
            <Button
              variant={isActive(item.href) ? 'secondary' : 'ghost'}
              className={cn(
                "w-full justify-start h-10",
                isActive(item.href) && "bg-secondary text-secondary-foreground"
              )}
              onClick={() => {
                if (item.children) {
                  toggleExpanded(item.id);
                } else {
                  navigate(item.href);
                  if (isMobile) setSidebarOpen(false);
                }
              }}
            >
              {item.icon}
              <span className="ml-2 flex-1 text-left">{item.label}</span>
              {item.badge && (
                <span className="ml-auto bg-primary text-primary-foreground text-xs rounded-full px-2 py-0.5 min-w-[20px] text-center">
                  {item.badge}
                </span>
              )}
              {item.children && (
                <span className={cn(
                  "ml-auto transition-transform",
                  expandedItems.includes(item.id) && "rotate-90"
                )}>
                  ▶
                </span>
              )}
            </Button>
            
            {item.children && expandedItems.includes(item.id) && (
              <div className="ml-4 mt-2 space-y-1">
                {item.children.map((child) => (
                  <Button
                    key={child.id}
                    variant={isActive(child.href) ? 'secondary' : 'ghost'}
                    size="sm"
                    className="w-full justify-start h-8"
                    onClick={() => {
                      navigate(child.href);
                      if (isMobile) setSidebarOpen(false);
                    }}
                  >
                    {child.icon}
                    <span className="ml-2">{child.label}</span>
                  </Button>
                ))}
              </div>
            )}
          </div>
        ))}
      </nav>
    </div>
  );

  return (
    <div className="flex h-screen bg-background">
      {/* Desktop Sidebar */}
      <div className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 z-50">
        <div className="flex flex-col flex-grow border-r bg-card overflow-hidden">
          <NavigationContent />
        </div>
      </div>

      {/* Mobile Sidebar */}
      <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
        <SheetContent side="left" className="p-0 w-64">
          <NavigationContent />
        </SheetContent>
      </Sheet>

      {/* Main Content */}
      <div className="flex flex-col flex-1 md:ml-64">
        {/* Mobile Header */}
        <div className="md:hidden flex items-center justify-between p-4 border-b bg-card">
          <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" size="sm">
                <Menu className="h-4 w-4" />
              </Button>
            </SheetTrigger>
          </Sheet>
          
          <div className="flex items-center space-x-2">
            <div className="flex h-6 w-6 items-center justify-center rounded bg-primary">
              <MessageSquare className="h-3 w-3 text-primary-foreground" />
            </div>
            <span className="font-bold">FixiDesk</span>
          </div>
          
          <div className="w-10" /> {/* Spacer for centering */}
        </div>

        {/* Page Content */}
        <main className="flex-1 overflow-auto">
          {children}
        </main>
      </div>
    </div>
  );
}

// Responsive Grid Component
export function ResponsiveGrid({ 
  children, 
  cols = { sm: 1, md: 2, lg: 3, xl: 4 },
  gap = 6 
}: { 
  children: React.ReactNode;
  cols?: { sm?: number; md?: number; lg?: number; xl?: number };
  gap?: number;
}) {
  const gridClasses = cn(
    "grid",
    `gap-${gap}`,
    cols.sm && `grid-cols-${cols.sm}`,
    cols.md && `md:grid-cols-${cols.md}`,
    cols.lg && `lg:grid-cols-${cols.lg}`,
    cols.xl && `xl:grid-cols-${cols.xl}`
  );

  return <div className={gridClasses}>{children}</div>;
}

// Responsive Container
export function ResponsiveContainer({ 
  children, 
  maxWidth = '7xl',
  padding = true 
}: { 
  children: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl' | '6xl' | '7xl' | 'full';
  padding?: boolean;
}) {
  return (
    <div className={cn(
      "mx-auto w-full",
      maxWidth !== 'full' && `max-w-${maxWidth}`,
      padding && "px-4 sm:px-6 lg:px-8"
    )}>
      {children}
    </div>
  );
}

// Responsive Stack
export function ResponsiveStack({ 
  children, 
  direction = { base: 'col', md: 'row' },
  spacing = 4,
  align = 'stretch'
}: { 
  children: React.ReactNode;
  direction?: { base: 'row' | 'col'; md?: 'row' | 'col'; lg?: 'row' | 'col' };
  spacing?: number;
  align?: 'start' | 'center' | 'end' | 'stretch';
}) {
  const stackClasses = cn(
    "flex",
    `gap-${spacing}`,
    direction.base === 'col' ? 'flex-col' : 'flex-row',
    direction.md && (direction.md === 'col' ? 'md:flex-col' : 'md:flex-row'),
    direction.lg && (direction.lg === 'col' ? 'lg:flex-col' : 'lg:flex-row'),
    align === 'start' && 'items-start',
    align === 'center' && 'items-center',
    align === 'end' && 'items-end',
    align === 'stretch' && 'items-stretch'
  );

  return <div className={stackClasses}>{children}</div>;
}

// Responsive Card
export function ResponsiveCard({ 
  children, 
  padding = 'default',
  hover = false 
}: { 
  children: React.ReactNode;
  padding?: 'none' | 'sm' | 'default' | 'lg';
  hover?: boolean;
}) {
  const paddingClasses = {
    none: '',
    sm: 'p-3 sm:p-4',
    default: 'p-4 sm:p-6',
    lg: 'p-6 sm:p-8'
  };

  return (
    <div className={cn(
      "bg-card border rounded-lg shadow-sm",
      paddingClasses[padding],
      hover && "transition-shadow hover:shadow-md"
    )}>
      {children}
    </div>
  );
}

// Responsive Text
export function ResponsiveText({ 
  children, 
  size = { base: 'base', md: 'lg' },
  weight = 'normal',
  color = 'default'
}: { 
  children: React.ReactNode;
  size?: { base: string; md?: string; lg?: string };
  weight?: 'normal' | 'medium' | 'semibold' | 'bold';
  color?: 'default' | 'muted' | 'primary';
}) {
  const textClasses = cn(
    `text-${size.base}`,
    size.md && `md:text-${size.md}`,
    size.lg && `lg:text-${size.lg}`,
    weight === 'medium' && 'font-medium',
    weight === 'semibold' && 'font-semibold',
    weight === 'bold' && 'font-bold',
    color === 'muted' && 'text-muted-foreground',
    color === 'primary' && 'text-primary'
  );

  return <span className={textClasses}>{children}</span>;
}
