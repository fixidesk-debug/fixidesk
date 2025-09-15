import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Textarea } from '@/components/ui/textarea';
import { 
  Phone, 
  Mail, 
  MessageSquare, 
  Calendar, 
  Clock, 
  User,
  Bot,
  Plus,
  Edit,
  CheckCircle,
  AlertTriangle,
  TrendingUp,
  Target
} from 'lucide-react';

interface TimelineEvent {
  id: string;
  type: 'call' | 'email' | 'chat' | 'meeting' | 'note' | 'task' | 'campaign';
  direction?: 'inbound' | 'outbound';
  timestamp: string;
  title: string;
  description: string;
  outcome?: string;
  duration?: number;
  agent?: string;
  automated?: boolean;
  attachments?: string[];
  nextAction?: {
    type: string;
    description: string;
    dueDate: string;
  };
}

interface CustomerInteractionTimelineProps {
  customerId: string;
  tenantId: string;
  onAddInteraction?: (interaction: Partial<TimelineEvent>) => void;
}

const CustomerInteractionTimeline: React.FC<CustomerInteractionTimelineProps> = ({
  customerId,
  tenantId,
  onAddInteraction
}) => {
  const [timeline, setTimeline] = useState<TimelineEvent[]>([]);
  const [isAddingNote, setIsAddingNote] = useState(false);
  const [newNote, setNewNote] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadTimeline();
  }, [customerId]);

  const loadTimeline = async () => {
    setLoading(true);
    try {
      // Mock data - in production, fetch from API
      const mockTimeline: TimelineEvent[] = [
        {
          id: '1',
          type: 'call',
          direction: 'outbound',
          timestamp: '2024-01-10T14:30:00Z',
          title: 'Discovery Call',
          description: 'Discussed current pain points and software requirements. Customer interested in enterprise package.',
          outcome: 'Positive - Scheduled demo',
          duration: 25,
          agent: 'Sarah Johnson',
          nextAction: {
            type: 'meeting',
            description: 'Product demo scheduled',
            dueDate: '2024-01-12T15:00:00Z'
          }
        },
        {
          id: '2',
          type: 'email',
          direction: 'outbound',
          timestamp: '2024-01-09T16:45:00Z',
          title: 'Follow-up Email',
          description: 'Sent product brochure and pricing information as requested during initial call.',
          outcome: 'Opened and clicked pricing link',
          agent: 'Marketing Automation',
          automated: true,
          attachments: ['product-brochure.pdf', 'pricing-sheet.xlsx']
        },
        {
          id: '3',
          type: 'chat',
          direction: 'inbound',
          timestamp: '2024-01-08T11:20:00Z',
          title: 'Website Chat Inquiry',
          description: 'Customer asked about integration capabilities with existing CRM system.',
          outcome: 'Provided technical documentation',
          agent: 'AI Assistant',
          automated: true
        },
        {
          id: '4',
          type: 'campaign',
          timestamp: '2024-01-07T09:00:00Z',
          title: 'Added to Nurture Campaign',
          description: 'Customer added to "Enterprise Prospects" email nurture sequence.',
          agent: 'Marketing Team',
          automated: true
        },
        {
          id: '5',
          type: 'note',
          timestamp: '2024-01-06T13:15:00Z',
          title: 'Lead Qualification',
          description: 'Qualified as high-value prospect. Company size: 500+ employees. Budget: $50K+ annually.',
          agent: 'Mike Chen'
        }
      ];

      setTimeline(mockTimeline);
    } catch (error) {
      console.error('Error loading timeline:', error);
    } finally {
      setLoading(false);
    }
  };

  const addNote = async () => {
    if (!newNote.trim()) return;

    const note: TimelineEvent = {
      id: `note_${Date.now()}`,
      type: 'note',
      timestamp: new Date().toISOString(),
      title: 'Manual Note',
      description: newNote,
      agent: 'Current User' // In production, get from auth context
    };

    setTimeline(prev => [note, ...prev]);
    setNewNote('');
    setIsAddingNote(false);

    // In production, save to backend
    onAddInteraction?.(note);
  };

  const getEventIcon = (type: string, automated?: boolean) => {
    const iconClass = automated ? 'text-blue-500' : 'text-gray-600';
    
    switch (type) {
      case 'call':
        return <Phone className={`h-4 w-4 ${iconClass}`} />;
      case 'email':
        return <Mail className={`h-4 w-4 ${iconClass}`} />;
      case 'chat':
        return <MessageSquare className={`h-4 w-4 ${iconClass}`} />;
      case 'meeting':
        return <Calendar className={`h-4 w-4 ${iconClass}`} />;
      case 'note':
        return <Edit className={`h-4 w-4 ${iconClass}`} />;
      case 'task':
        return <CheckCircle className={`h-4 w-4 ${iconClass}`} />;
      case 'campaign':
        return <Target className={`h-4 w-4 ${iconClass}`} />;
      default:
        return <Clock className={`h-4 w-4 ${iconClass}`} />;
    }
  };

  const getEventColor = (type: string, direction?: string) => {
    if (direction === 'inbound') return 'border-l-green-500';
    if (direction === 'outbound') return 'border-l-blue-500';
    
    switch (type) {
      case 'call': return 'border-l-purple-500';
      case 'email': return 'border-l-orange-500';
      case 'chat': return 'border-l-teal-500';
      case 'meeting': return 'border-l-indigo-500';
      case 'note': return 'border-l-gray-500';
      case 'task': return 'border-l-green-500';
      case 'campaign': return 'border-l-pink-500';
      default: return 'border-l-gray-400';
    }
  };

  const formatDuration = (minutes: number) => {
    if (minutes < 60) return `${minutes}m`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}h ${mins}m`;
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Customer Timeline</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Customer Interaction Timeline</CardTitle>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsAddingNote(true)}
          >
            <Plus className="h-4 w-4 mr-2" />
            Add Note
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-96">
          <div className="space-y-4">
            {/* Add Note Form */}
            {isAddingNote && (
              <div className="p-4 border rounded-lg bg-gray-50">
                <Textarea
                  placeholder="Add a note about this customer..."
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  className="mb-3"
                />
                <div className="flex gap-2">
                  <Button size="sm" onClick={addNote}>
                    Save Note
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setIsAddingNote(false);
                      setNewNote('');
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}

            {/* Timeline Events */}
            {timeline.map((event, index) => (
              <div
                key={event.id}
                className={`relative pl-8 pb-4 border-l-2 ${getEventColor(event.type, event.direction)} ${
                  index === timeline.length - 1 ? 'border-l-transparent' : ''
                }`}
              >
                {/* Event Icon */}
                <div className="absolute -left-2 top-0 bg-white border-2 border-gray-200 rounded-full p-1">
                  {getEventIcon(event.type, event.automated)}
                </div>

                {/* Event Content */}
                <div className="bg-white border rounded-lg p-4 shadow-sm">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <h4 className="font-medium text-gray-900">{event.title}</h4>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs text-gray-500">
                          {new Date(event.timestamp).toLocaleString()}
                        </span>
                        {event.duration && (
                          <Badge variant="secondary" className="text-xs">
                            {formatDuration(event.duration)}
                          </Badge>
                        )}
                        {event.direction && (
                          <Badge
                            variant={event.direction === 'inbound' ? 'default' : 'outline'}
                            className="text-xs"
                          >
                            {event.direction}
                          </Badge>
                        )}
                        {event.automated && (
                          <Badge variant="secondary" className="text-xs">
                            <Bot className="h-3 w-3 mr-1" />
                            Automated
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>

                  <p className="text-sm text-gray-700 mb-3">{event.description}</p>

                  {event.outcome && (
                    <div className="mb-3">
                      <Badge variant="outline" className="text-xs">
                        <CheckCircle className="h-3 w-3 mr-1" />
                        {event.outcome}
                      </Badge>
                    </div>
                  )}

                  {event.attachments && event.attachments.length > 0 && (
                    <div className="mb-3">
                      <p className="text-xs text-gray-500 mb-1">Attachments:</p>
                      <div className="flex flex-wrap gap-1">
                        {event.attachments.map((attachment, i) => (
                          <Badge key={i} variant="secondary" className="text-xs">
                            {attachment}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {event.nextAction && (
                    <div className="bg-blue-50 border border-blue-200 rounded p-2">
                      <div className="flex items-center gap-1 mb-1">
                        <AlertTriangle className="h-3 w-3 text-blue-600" />
                        <span className="text-xs font-medium text-blue-800">Next Action</span>
                      </div>
                      <p className="text-xs text-blue-700">{event.nextAction.description}</p>
                      <p className="text-xs text-blue-600">
                        Due: {new Date(event.nextAction.dueDate).toLocaleString()}
                      </p>
                    </div>
                  )}

                  <div className="flex items-center justify-between mt-3 pt-2 border-t">
                    <div className="flex items-center gap-2">
                      <Avatar className="h-6 w-6">
                        <AvatarFallback className="text-xs">
                          {event.automated ? <Bot className="h-3 w-3" /> : <User className="h-3 w-3" />}
                        </AvatarFallback>
                      </Avatar>
                      <span className="text-xs text-gray-600">{event.agent}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}

            {timeline.length === 0 && (
              <div className="text-center py-8 text-gray-500">
                <MessageSquare className="h-12 w-12 mx-auto mb-3 text-gray-300" />
                <p>No interactions recorded yet</p>
                <p className="text-sm">Start engaging with this customer to build their timeline</p>
              </div>
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
};

export default CustomerInteractionTimeline;
