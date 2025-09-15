import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { 
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command';
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { 
  Search, 
  Plus, 
  Bell, 
  Settings, 
  User, 
  LogOut,
  ChevronRight,
  Home,
  MessageSquare,
  Phone,
  Users,
  Mail,
  BarChart3,
  Ticket,
  Zap,
  Calendar,
  FileText,
  Database,
  Headphones,
  Bot
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';

interface QuickAction {
  id: string;
  label: string;
  description: string;
  icon: React.ReactNode;
  shortcut: string;
  action: () => void;
  category: 'create' | 'navigate' | 'tools';
}

interface SearchResult {
  id: string;
  title: string;
  description: string;
  type: 'ticket' | 'contact' | 'conversation' | 'page';
  url: string;
  icon: React.ReactNode;
}

interface BreadcrumbItem {
  label: string;
  href?: string;
  current?: boolean;
}

export default function EnhancedNavigation() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [notifications, setNotifications] = useState(3);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setSearchOpen((open) => !open);
      }
    };

    document.addEventListener('keydown', down);
    return () => document.removeEventListener('keydown', down);
  }, []);

  useEffect(() => {
    if (searchQuery) {
      performSearch(searchQuery);
    } else {
      setSearchResults([]);
    }
  }, [searchQuery]);

  const quickActions: QuickAction[] = [
    {
      id: 'new-ticket',
      label: 'New Ticket',
      description: 'Create a new support ticket',
      icon: <Ticket className="h-4 w-4" />,
      shortcut: '⌘T',
      action: () => navigate('/dashboard/tickets/new'),
      category: 'create'
    },
    {
      id: 'start-chat',
      label: 'Start Chat',
      description: 'Begin a new chat conversation',
      icon: <MessageSquare className="h-4 w-4" />,
      shortcut: '⌘C',
      action: () => navigate('/dashboard/chat'),
      category: 'create'
    },
    {
      id: 'make-call',
      label: 'Make Call',
      description: 'Start a phone call',
      icon: <Phone className="h-4 w-4" />,
      shortcut: '⌘P',
      action: () => navigate('/dashboard/voice'),
      category: 'create'
    },
    {
      id: 'send-email',
      label: 'Send Email',
      description: 'Compose and send an email',
      icon: <Mail className="h-4 w-4" />,
      shortcut: '⌘E',
      action: () => navigate('/dashboard/marketing'),
      category: 'create'
    },
    {
      id: 'view-analytics',
      label: 'Analytics',
      description: 'View performance analytics',
      icon: <BarChart3 className="h-4 w-4" />,
      shortcut: '⌘A',
      action: () => navigate('/dashboard/analytics'),
      category: 'navigate'
    },
    {
      id: 'crm-contacts',
      label: 'CRM Contacts',
      description: 'Manage customer contacts',
      icon: <Users className="h-4 w-4" />,
      shortcut: '⌘R',
      action: () => navigate('/dashboard/crm'),
      category: 'navigate'
    },
    {
      id: 'ai-assistant',
      label: 'AI Assistant',
      description: 'Access AI-powered tools',
      icon: <Bot className="h-4 w-4" />,
      shortcut: '⌘I',
      action: () => navigate('/dashboard/ai-assistant'),
      category: 'tools'
    },
    {
      id: 'ai-control',
      label: 'AI Control Center',
      description: 'Manage and monitor AI services',
      icon: <Zap className="h-4 w-4" />,
      shortcut: '⌘⇧I',
      action: () => navigate('/dashboard/ai-control'),
      category: 'tools'
    },
    {
      id: 'settings',
      label: 'Settings',
      description: 'Configure system settings',
      icon: <Settings className="h-4 w-4" />,
      shortcut: '⌘,',
      action: () => navigate('/dashboard/settings'),
      category: 'tools'
    }
  ];

  const performSearch = async (query: string) => {
    // Mock search implementation - in real app, this would call the search API
    const mockResults: SearchResult[] = [
      {
        id: '1',
        title: 'Email Integration Issue',
        description: 'Customer having trouble with Gmail setup',
        type: 'ticket',
        url: '/dashboard/tickets/1',
        icon: <Ticket className="h-4 w-4" />
      },
      {
        id: '2',
        title: 'John Doe',
        description: 'john.doe@example.com • Tech Corp',
        type: 'contact',
        url: '/dashboard/crm/contacts/2',
        icon: <User className="h-4 w-4" />
      },
      {
        id: '3',
        title: 'Live Chat with Sarah',
        description: 'Billing inquiry conversation',
        type: 'conversation',
        url: '/dashboard/chat/3',
        icon: <MessageSquare className="h-4 w-4" />
      }
    ].filter(result => 
      result.title.toLowerCase().includes(query.toLowerCase()) ||
      result.description.toLowerCase().includes(query.toLowerCase())
    );

    setSearchResults(mockResults);
  };

  const getBreadcrumbs = (): BreadcrumbItem[] => {
    const pathSegments = location.pathname.split('/').filter(Boolean);
    const breadcrumbs: BreadcrumbItem[] = [
      { label: 'Home', href: '/dashboard' }
    ];

    const pathMap: Record<string, string> = {
      dashboard: 'Dashboard',
      tickets: 'Tickets',
      chat: 'Chat',
      crm: 'CRM',
      marketing: 'Marketing',
      voice: 'Voice',
      analytics: 'Analytics',
      settings: 'Settings',
      'ai-assistant': 'AI Assistant',
      'ai-control': 'AI Control Center',
      automations: 'Automations',
      knowledge: 'Knowledge Base',
      users: 'Users',
      billing: 'Billing'
    };

    let currentPath = '';
    pathSegments.forEach((segment, index) => {
      currentPath += `/${segment}`;
      const isLast = index === pathSegments.length - 1;
      
      if (pathMap[segment]) {
        breadcrumbs.push({
          label: pathMap[segment],
          href: isLast ? undefined : currentPath,
          current: isLast
        });
      }
    });

    return breadcrumbs;
  };

  const handleQuickAction = (action: QuickAction) => {
    setSearchOpen(false);
    action.action();
    toast.success(`${action.label} opened`);
  };

  const handleSearchResult = (result: SearchResult) => {
    setSearchOpen(false);
    navigate(result.url);
    toast.success(`Navigated to ${result.title}`);
  };

  const breadcrumbs = getBreadcrumbs();

  return (
    <>
      {/* Navigation Bar */}
      <div className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-14 items-center px-4">
          {/* Logo */}
          <div className="mr-6 flex items-center space-x-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
              <Headphones className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="font-bold text-lg">FixiDesk</span>
          </div>

          {/* Breadcrumbs */}
          <div className="hidden md:flex items-center space-x-2 flex-1">
            <Breadcrumb>
              <BreadcrumbList>
                {breadcrumbs.map((crumb, index) => (
                  <React.Fragment key={crumb.label}>
                    <BreadcrumbItem>
                      {crumb.current ? (
                        <BreadcrumbPage>{crumb.label}</BreadcrumbPage>
                      ) : (
                        <BreadcrumbLink 
                          href={crumb.href}
                          onClick={(e) => {
                            if (crumb.href) {
                              e.preventDefault();
                              navigate(crumb.href);
                            }
                          }}
                        >
                          {crumb.label}
                        </BreadcrumbLink>
                      )}
                    </BreadcrumbItem>
                    {index < breadcrumbs.length - 1 && <BreadcrumbSeparator />}
                  </React.Fragment>
                ))}
              </BreadcrumbList>
            </Breadcrumb>
          </div>

          {/* Search and Actions */}
          <div className="flex items-center space-x-3">
            {/* Global Search */}
            <Button
              variant="outline"
              className="relative h-9 w-9 p-0 xl:h-10 xl:w-60 xl:justify-start xl:px-3 xl:py-2"
              onClick={() => setSearchOpen(true)}
            >
              <Search className="h-4 w-4 xl:mr-2" />
              <span className="hidden xl:inline-flex">Search...</span>
              <kbd className="pointer-events-none absolute right-1.5 top-2 hidden h-6 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium opacity-100 xl:flex">
                <span className="text-xs">⌘</span>K
              </kbd>
            </Button>

            {/* Quick Actions */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  <Plus className="h-4 w-4 mr-2" />
                  <span className="hidden sm:inline">New</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>Quick Actions</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {quickActions.filter(action => action.category === 'create').map((action) => (
                  <DropdownMenuItem key={action.id} onClick={action.action}>
                    {action.icon}
                    <span className="ml-2">{action.label}</span>
                    <span className="ml-auto text-xs text-muted-foreground">
                      {action.shortcut}
                    </span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Notifications */}
            <Button variant="outline" size="sm" className="relative">
              <Bell className="h-4 w-4" />
              {notifications > 0 && (
                <Badge className="absolute -top-2 -right-2 h-5 w-5 rounded-full p-0 text-xs">
                  {notifications}
                </Badge>
              )}
            </Button>

            {/* User Menu */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="relative h-8 w-8 rounded-full">
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={user?.avatar} alt={user?.name} />
                    <AvatarFallback>
                      {user?.name?.split(' ').map(n => n[0]).join('') || 'U'}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56" align="end" forceMount>
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium leading-none">{user?.name || 'User'}</p>
                    <p className="text-xs leading-none text-muted-foreground">
                      {user?.email || 'user@example.com'}
                    </p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate('/dashboard/account')}>
                  <User className="mr-2 h-4 w-4" />
                  <span>Account</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate('/dashboard/settings')}>
                  <Settings className="mr-2 h-4 w-4" />
                  <span>Settings</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={signOut}>
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Log out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>

      {/* Command Dialog for Search */}
      <CommandDialog open={searchOpen} onOpenChange={setSearchOpen}>
        <CommandInput 
          placeholder="Search tickets, contacts, conversations..." 
          value={searchQuery}
          onValueChange={setSearchQuery}
        />
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>
          
          {/* Quick Actions */}
          <CommandGroup heading="Quick Actions">
            {quickActions.map((action) => (
              <CommandItem
                key={action.id}
                onSelect={() => handleQuickAction(action)}
              >
                {action.icon}
                <span className="ml-2">{action.label}</span>
                <span className="ml-auto text-xs text-muted-foreground">
                  {action.shortcut}
                </span>
              </CommandItem>
            ))}
          </CommandGroup>

          {/* Search Results */}
          {searchResults.length > 0 && (
            <>
              <CommandSeparator />
              <CommandGroup heading="Search Results">
                {searchResults.map((result) => (
                  <CommandItem
                    key={result.id}
                    onSelect={() => handleSearchResult(result)}
                  >
                    {result.icon}
                    <div className="ml-2">
                      <div className="font-medium">{result.title}</div>
                      <div className="text-xs text-muted-foreground">
                        {result.description}
                      </div>
                    </div>
                  </CommandItem>
                ))}
              </CommandGroup>
            </>
          )}

          {/* Recent Items */}
          <CommandSeparator />
          <CommandGroup heading="Recent">
            <CommandItem onSelect={() => navigate('/dashboard/tickets/recent')}>
              <Ticket className="h-4 w-4" />
              <span className="ml-2">Recent Tickets</span>
            </CommandItem>
            <CommandItem onSelect={() => navigate('/dashboard/chat/recent')}>
              <MessageSquare className="h-4 w-4" />
              <span className="ml-2">Recent Conversations</span>
            </CommandItem>
            <CommandItem onSelect={() => navigate('/dashboard/crm/recent')}>
              <Users className="h-4 w-4" />
              <span className="ml-2">Recent Contacts</span>
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  );
}

