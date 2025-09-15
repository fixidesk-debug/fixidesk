import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { 
  Bell, 
  Phone, 
  Mail, 
  MessageSquare, 
  Calendar, 
  AlertTriangle,
  CheckCircle,
  Clock,
  Users,
  TrendingUp,
  X,
  Settings,
  Filter
} from 'lucide-react';

interface Notification {
  id: string;
  type: 'call' | 'email' | 'chat' | 'meeting' | 'task' | 'alert' | 'campaign' | 'lead';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  actionRequired: boolean;
  source: string;
  relatedEntity?: {
    type: 'customer' | 'lead' | 'deal' | 'campaign';
    id: string;
    name: string;
  };
  actions?: {
    label: string;
    action: string;
    variant?: 'default' | 'outline' | 'destructive';
  }[];
}

interface CrossModuleNotificationsProps {
  tenantId: string;
  onNotificationAction?: (notificationId: string, action: string) => void;
}

const CrossModuleNotifications: React.FC<CrossModuleNotificationsProps> = ({
  tenantId,
  onNotificationAction
}) => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [filter, setFilter] = useState<'all' | 'unread' | 'urgent'>('all');
  const [isExpanded, setIsExpanded] = useState(false);

  useEffect(() => {
    loadNotifications();
    
    // Set up real-time notifications
    const interval = setInterval(() => {
      // Simulate new notifications
      if (Math.random() > 0.95) {
        addNewNotification();
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [tenantId]);

  const loadNotifications = async () => {
    // Mock notifications - in production, fetch from API
    const mockNotifications: Notification[] = [
      {
        id: '1',
        type: 'call',
        priority: 'urgent',
        title: 'Missed Call from VIP Customer',
        message: 'John Doe (Acme Corp) called 5 minutes ago. No voicemail left.',
        timestamp: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
        read: false,
        actionRequired: true,
        source: 'Voice System',
        relatedEntity: {
          type: 'customer',
          id: 'cust_1',
          name: 'John Doe'
        },
        actions: [
          { label: 'Call Back', action: 'call_back', variant: 'default' },
          { label: 'Send SMS', action: 'send_sms', variant: 'outline' }
        ]
      },
      {
        id: '2',
        type: 'email',
        priority: 'high',
        title: 'Campaign Performance Alert',
        message: 'Q1 Product Launch campaign has low open rates (12%). Consider optimization.',
        timestamp: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
        read: false,
        actionRequired: true,
        source: 'Marketing Automation',
        relatedEntity: {
          type: 'campaign',
          id: 'camp_1',
          name: 'Q1 Product Launch'
        },
        actions: [
          { label: 'View Campaign', action: 'view_campaign', variant: 'default' },
          { label: 'Optimize', action: 'optimize_campaign', variant: 'outline' }
        ]
      },
      {
        id: '3',
        type: 'chat',
        priority: 'medium',
        title: 'AI Chat Escalation',
        message: 'Customer support chat escalated to human agent. Customer seems frustrated.',
        timestamp: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
        read: false,
        actionRequired: true,
        source: 'AI Chat System',
        relatedEntity: {
          type: 'customer',
          id: 'cust_2',
          name: 'Sarah Johnson'
        },
        actions: [
          { label: 'Take Chat', action: 'take_chat', variant: 'default' },
          { label: 'View History', action: 'view_history', variant: 'outline' }
        ]
      },
      {
        id: '4',
        type: 'lead',
        priority: 'high',
        title: 'Hot Lead Identified',
        message: 'New lead scored 95/100. Visited pricing page 3 times in last hour.',
        timestamp: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
        read: true,
        actionRequired: true,
        source: 'Lead Scoring',
        relatedEntity: {
          type: 'lead',
          id: 'lead_1',
          name: 'Tech Innovations Inc'
        },
        actions: [
          { label: 'Call Now', action: 'call_lead', variant: 'default' },
          { label: 'Send Email', action: 'email_lead', variant: 'outline' }
        ]
      },
      {
        id: '5',
        type: 'task',
        priority: 'medium',
        title: 'Follow-up Task Due',
        message: 'Follow-up call with Acme Corp is due in 30 minutes.',
        timestamp: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
        read: true,
        actionRequired: false,
        source: 'CRM System',
        relatedEntity: {
          type: 'customer',
          id: 'cust_1',
          name: 'Acme Corp'
        }
      }
    ];

    setNotifications(mockNotifications);
  };

  const addNewNotification = () => {
    const newNotifications = [
      {
        type: 'call' as const,
        title: 'Incoming Call',
        message: 'New incoming call from +1234567890',
        priority: 'urgent' as const,
        source: 'Voice System'
      },
      {
        type: 'email' as const,
        title: 'Email Bounced',
        message: 'Email to lead@example.com bounced - invalid address',
        priority: 'medium' as const,
        source: 'Email System'
      },
      {
        type: 'chat' as const,
        title: 'New Chat Message',
        message: 'Customer started new chat conversation',
        priority: 'high' as const,
        source: 'Chat System'
      }
    ];

    const template = newNotifications[Math.floor(Math.random() * newNotifications.length)];
    const notification: Notification = {
      id: `notif_${Date.now()}`,
      ...template,
      timestamp: new Date().toISOString(),
      read: false,
      actionRequired: true
    };

    setNotifications(prev => [notification, ...prev]);
  };

  const markAsRead = (notificationId: string) => {
    setNotifications(prev => 
      prev.map(n => n.id === notificationId ? { ...n, read: true } : n)
    );
  };

  const dismissNotification = (notificationId: string) => {
    setNotifications(prev => prev.filter(n => n.id !== notificationId));
  };

  const handleAction = (notificationId: string, action: string) => {
    markAsRead(notificationId);
    onNotificationAction?.(notificationId, action);
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'call': return <Phone className="h-4 w-4" />;
      case 'email': return <Mail className="h-4 w-4" />;
      case 'chat': return <MessageSquare className="h-4 w-4" />;
      case 'meeting': return <Calendar className="h-4 w-4" />;
      case 'task': return <CheckCircle className="h-4 w-4" />;
      case 'alert': return <AlertTriangle className="h-4 w-4" />;
      case 'campaign': return <TrendingUp className="h-4 w-4" />;
      case 'lead': return <Users className="h-4 w-4" />;
      default: return <Bell className="h-4 w-4" />;
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'urgent': return 'text-red-600 bg-red-50 border-red-200';
      case 'high': return 'text-orange-600 bg-orange-50 border-orange-200';
      case 'medium': return 'text-yellow-600 bg-yellow-50 border-yellow-200';
      case 'low': return 'text-blue-600 bg-blue-50 border-blue-200';
      default: return 'text-gray-600 bg-gray-50 border-gray-200';
    }
  };

  const filteredNotifications = notifications.filter(notification => {
    if (filter === 'unread') return !notification.read;
    if (filter === 'urgent') return notification.priority === 'urgent' || notification.priority === 'high';
    return true;
  });

  const unreadCount = notifications.filter(n => !n.read).length;
  const urgentCount = notifications.filter(n => n.priority === 'urgent').length;

  if (!isExpanded) {
    return (
      <div className="fixed top-4 right-4 z-40">
        <Button
          onClick={() => setIsExpanded(true)}
          className="relative"
          variant={unreadCount > 0 ? 'default' : 'outline'}
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <Badge className="absolute -top-2 -right-2 h-5 w-5 p-0 flex items-center justify-center text-xs">
              {unreadCount > 99 ? '99+' : unreadCount}
            </Badge>
          )}
        </Button>
      </div>
    );
  }

  return (
    <div className="fixed top-4 right-4 w-96 z-40">
      <Card className="shadow-lg">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5" />
              Notifications
              {unreadCount > 0 && (
                <Badge variant="destructive">{unreadCount}</Badge>
              )}
            </CardTitle>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setFilter(filter === 'all' ? 'unread' : filter === 'unread' ? 'urgent' : 'all')}
              >
                <Filter className="h-3 w-3" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsExpanded(false)}
              >
                <X className="h-3 w-3" />
              </Button>
            </div>
          </div>
          <div className="flex gap-2">
            <Badge variant={filter === 'all' ? 'default' : 'outline'}>
              All ({notifications.length})
            </Badge>
            <Badge variant={filter === 'unread' ? 'default' : 'outline'}>
              Unread ({unreadCount})
            </Badge>
            <Badge variant={filter === 'urgent' ? 'default' : 'outline'}>
              Urgent ({urgentCount})
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="h-96">
            <div className="space-y-1 p-4">
              {filteredNotifications.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <Bell className="h-12 w-12 mx-auto mb-3 text-gray-300" />
                  <p>No notifications</p>
                </div>
              ) : (
                filteredNotifications.map((notification) => (
                  <div
                    key={notification.id}
                    className={`p-3 rounded-lg border transition-colors ${
                      notification.read ? 'bg-gray-50' : 'bg-white border-blue-200'
                    } ${getPriorityColor(notification.priority)}`}
                  >
                    <div className="flex items-start gap-3">
                      <div className={`p-1 rounded-full ${getPriorityColor(notification.priority)}`}>
                        {getNotificationIcon(notification.type)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-1">
                          <h4 className="font-medium text-sm truncate">{notification.title}</h4>
                          <div className="flex items-center gap-1">
                            <Badge variant="outline" className="text-xs">
                              {notification.priority}
                            </Badge>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 w-6 p-0"
                              onClick={() => dismissNotification(notification.id)}
                            >
                              <X className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                        <p className="text-xs text-gray-600 mb-2">{notification.message}</p>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 text-xs text-gray-500">
                            <span>{notification.source}</span>
                            <span>•</span>
                            <span>{new Date(notification.timestamp).toLocaleTimeString()}</span>
                          </div>
                          {!notification.read && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 text-xs"
                              onClick={() => markAsRead(notification.id)}
                            >
                              Mark read
                            </Button>
                          )}
                        </div>
                        {notification.relatedEntity && (
                          <div className="mt-2 text-xs text-gray-600">
                            Related: {notification.relatedEntity.name}
                          </div>
                        )}
                        {notification.actions && notification.actions.length > 0 && (
                          <div className="flex gap-2 mt-3">
                            {notification.actions.map((action, index) => (
                              <Button
                                key={index}
                                variant={action.variant || 'outline'}
                                size="sm"
                                className="h-7 text-xs"
                                onClick={() => handleAction(notification.id, action.action)}
                              >
                                {action.label}
                              </Button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
};

export default CrossModuleNotifications;
