import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { 
  MessageCircle, 
  Users, 
  Inbox, 
  Clock,
  CheckCircle,
  AlertCircle,
  Plus, 
  Search, 
  Filter,
  Send,
  Eye,
  Edit,
  Trash2,
  Phone,
  Mail,
  Tag,
  Settings,
  BarChart3,
  TrendingUp,
  Activity
} from 'lucide-react';
import { toast } from 'sonner';

interface Conversation {
  id: string;
  displayId: number;
  status: string;
  assigneeId?: string;
  contactId: string;
  inboxId: string;
  lastActivityAt: string;
  createdAt: string;
  unreadCount: number;
  labels: string[];
  contact: {
    name: string;
    email: string;
    phone?: string;
    avatar?: string;
  };
  lastMessage?: {
    content: string;
    messageType: string;
    createdAt: string;
  };
}

interface Agent {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  role: string;
  status: string;
  conversationsCount: number;
}

interface Inbox {
  id: string;
  name: string;
  channelType: string;
  status: string;
  conversationsCount: number;
  agentsCount: number;
}

interface Contact {
  id: string;
  name: string;
  email: string;
  phone?: string;
  avatar?: string;
  conversationsCount: number;
  lastActivityAt: string;
  customAttributes?: Record<string, any>;
}

interface Team {
  id: string;
  name: string;
  description: string;
  membersCount: number;
  conversationsCount: number;
}

const ChatwootDashboard: React.FC = () => {
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(false);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [inboxes, setInboxes] = useState<Inbox[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [dashboardData, setDashboardData] = useState<any>({});
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('all');

  // API calls
  const fetchDashboardData = useCallback(async () => {
    try {
      const response = await fetch('/api/chatwoot/dashboard');
      const data = await response.json();
      setDashboardData(data);
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
    }
  }, []);

  const fetchConversations = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/chatwoot/conversations?status=${selectedStatus}`);
      const data = await response.json();
      setConversations(data.data?.payload || []);
    } catch (error) {
      console.error('Failed to fetch conversations:', error);
      toast.error('Failed to load conversations');
    } finally {
      setLoading(false);
    }
  }, [selectedStatus]);

  const fetchAgents = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/chatwoot/agents');
      const data = await response.json();
      setAgents(data || []);
    } catch (error) {
      console.error('Failed to fetch agents:', error);
      toast.error('Failed to load agents');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchInboxes = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/chatwoot/inboxes');
      const data = await response.json();
      setInboxes(data || []);
    } catch (error) {
      console.error('Failed to fetch inboxes:', error);
      toast.error('Failed to load inboxes');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchContacts = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/chatwoot/contacts');
      const data = await response.json();
      setContacts(data.payload || []);
    } catch (error) {
      console.error('Failed to fetch contacts:', error);
      toast.error('Failed to load contacts');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchTeams = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/chatwoot/teams');
      const data = await response.json();
      setTeams(data || []);
    } catch (error) {
      console.error('Failed to fetch teams:', error);
      toast.error('Failed to load teams');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
    if (activeTab === 'conversations') fetchConversations();
    if (activeTab === 'agents') fetchAgents();
    if (activeTab === 'inboxes') fetchInboxes();
    if (activeTab === 'contacts') fetchContacts();
    if (activeTab === 'teams') fetchTeams();
  }, [activeTab, fetchDashboardData, fetchConversations, fetchAgents, fetchInboxes, fetchContacts, fetchTeams]);

  const handleAssignConversation = async (conversationId: string, agentId: string) => {
    try {
      const response = await fetch(`/api/chatwoot/conversations/${conversationId}/assignments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assignee_id: agentId })
      });
      if (response.ok) {
        toast.success('Conversation assigned successfully');
        fetchConversations();
      }
    } catch (error) {
      toast.error('Failed to assign conversation');
    }
  };

  const handleToggleStatus = async (conversationId: string, status: string) => {
    try {
      const response = await fetch(`/api/chatwoot/conversations/${conversationId}/toggle_status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      if (response.ok) {
        toast.success('Status updated successfully');
        fetchConversations();
      }
    } catch (error) {
      toast.error('Failed to update status');
    }
  };

  const OverviewTab = () => (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Open Conversations</CardTitle>
          <MessageCircle className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{dashboardData.summary?.openConversations || 0}</div>
          <p className="text-xs text-muted-foreground">
            Active customer conversations
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Total Agents</CardTitle>
          <Users className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{dashboardData.summary?.totalAgents || 0}</div>
          <p className="text-xs text-muted-foreground">
            Support team members
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Active Inboxes</CardTitle>
          <Inbox className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{dashboardData.summary?.totalInboxes || 0}</div>
          <p className="text-xs text-muted-foreground">
            Communication channels
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Total Contacts</CardTitle>
          <Users className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{dashboardData.summary?.totalContacts || 0}</div>
          <p className="text-xs text-muted-foreground">
            Customer contacts
          </p>
        </CardContent>
      </Card>

      <Card className="col-span-full">
        <CardHeader>
          <CardTitle>Recent Conversations</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {dashboardData.recentConversations?.slice(0, 5).map((conversation: Conversation) => (
              <div key={conversation.id} className="flex items-center space-x-4">
                <Avatar className="h-8 w-8">
                  <AvatarImage src={conversation.contact.avatar} />
                  <AvatarFallback>{conversation.contact.name.charAt(0)}</AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <p className="text-sm font-medium">{conversation.contact.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {conversation.lastMessage?.content || 'No messages'}
                  </p>
                </div>
                <Badge variant={conversation.status === 'open' ? 'default' : 'secondary'}>
                  {conversation.status}
                </Badge>
              </div>
            )) || <p className="text-muted-foreground">No recent conversations</p>}
          </div>
        </CardContent>
      </Card>
    </div>
  );

  const ConversationsTab = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div className="flex items-center space-x-2">
          <Input
            placeholder="Search conversations..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-64"
          />
          <Button variant="outline" size="icon">
            <Search className="h-4 w-4" />
          </Button>
          <select 
            value={selectedStatus} 
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="px-3 py-2 border rounded-md"
            title="Filter conversations by status"
          >
            <option value="all">All Status</option>
            <option value="open">Open</option>
            <option value="resolved">Resolved</option>
            <option value="pending">Pending</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {conversations.filter(conv => 
          conv.contact.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          conv.contact.email.toLowerCase().includes(searchTerm.toLowerCase())
        ).map((conversation) => (
          <Card key={conversation.id}>
            <CardContent className="p-4">
              <div className="flex items-start justify-between">
                <div className="flex items-start space-x-4">
                  <Avatar className="h-10 w-10">
                    <AvatarImage src={conversation.contact.avatar} />
                    <AvatarFallback>{conversation.contact.name.charAt(0)}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1">
                    <div className="flex items-center space-x-2">
                      <h3 className="font-medium">{conversation.contact.name}</h3>
                      <Badge variant={conversation.status === 'open' ? 'default' : 'secondary'}>
                        {conversation.status}
                      </Badge>
                      {conversation.unreadCount > 0 && (
                        <Badge variant="destructive">{conversation.unreadCount}</Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">{conversation.contact.email}</p>
                    <p className="text-sm mt-2">{conversation.lastMessage?.content || 'No messages'}</p>
                    <div className="flex items-center space-x-4 mt-2 text-xs text-muted-foreground">
                      <span>#{conversation.displayId}</span>
                      <span>{new Date(conversation.lastActivityAt).toLocaleString()}</span>
                      {conversation.labels.length > 0 && (
                        <div className="flex space-x-1">
                          {conversation.labels.map((label) => (
                            <Badge key={label} variant="outline" className="text-xs">
                              {label}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <Button variant="ghost" size="sm">
                    <Eye className="h-4 w-4" />
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => handleToggleStatus(conversation.id, conversation.status === 'open' ? 'resolved' : 'open')}
                  >
                    {conversation.status === 'open' ? <CheckCircle className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );

  const AgentsTab = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div className="flex items-center space-x-2">
          <Input
            placeholder="Search agents..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-64"
          />
          <Button variant="outline" size="icon">
            <Search className="h-4 w-4" />
          </Button>
        </div>
        <Button size="sm">
          <Plus className="h-4 w-4 mr-2" />
          Add Agent
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {agents.filter(agent => 
          agent.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          agent.email.toLowerCase().includes(searchTerm.toLowerCase())
        ).map((agent) => (
          <Card key={agent.id}>
            <CardHeader>
              <div className="flex items-center space-x-4">
                <Avatar className="h-12 w-12">
                  <AvatarImage src={agent.avatar} />
                  <AvatarFallback>{agent.name.charAt(0)}</AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <CardTitle className="text-lg">{agent.name}</CardTitle>
                  <CardDescription>{agent.email}</CardDescription>
                </div>
                <Badge variant={agent.status === 'online' ? 'default' : 'secondary'}>
                  {agent.status}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Role</span>
                  <Badge variant="outline">{agent.role}</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Conversations</span>
                  <span className="font-medium">{agent.conversationsCount}</span>
                </div>
                <div className="flex justify-between items-center pt-4">
                  <div className="flex space-x-2">
                    <Button variant="ghost" size="sm">
                      <Eye className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="sm">
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="sm">
                      <Mail className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );

  const InboxesTab = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div className="flex items-center space-x-2">
          <Input
            placeholder="Search inboxes..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-64"
          />
          <Button variant="outline" size="icon">
            <Search className="h-4 w-4" />
          </Button>
        </div>
        <Button size="sm">
          <Plus className="h-4 w-4 mr-2" />
          Add Inbox
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {inboxes.filter(inbox => 
          inbox.name.toLowerCase().includes(searchTerm.toLowerCase())
        ).map((inbox) => (
          <Card key={inbox.id}>
            <CardHeader>
              <div className="flex justify-between items-start">
                <div>
                  <CardTitle className="text-lg">{inbox.name}</CardTitle>
                  <CardDescription>{inbox.channelType}</CardDescription>
                </div>
                <Badge variant={inbox.status === 'enabled' ? 'default' : 'secondary'}>
                  {inbox.status}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Conversations</span>
                  <span className="font-medium">{inbox.conversationsCount}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Agents</span>
                  <span className="font-medium">{inbox.agentsCount}</span>
                </div>
                <div className="flex justify-between items-center pt-4">
                  <div className="flex space-x-2">
                    <Button variant="ghost" size="sm">
                      <Eye className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="sm">
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="sm">
                      <Settings className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );

  const ContactsTab = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div className="flex items-center space-x-2">
          <Input
            placeholder="Search contacts..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-64"
          />
          <Button variant="outline" size="icon">
            <Search className="h-4 w-4" />
          </Button>
        </div>
        <Button size="sm">
          <Plus className="h-4 w-4 mr-2" />
          Add Contact
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b">
                <tr>
                  <th className="text-left p-4">Contact</th>
                  <th className="text-left p-4">Email</th>
                  <th className="text-left p-4">Phone</th>
                  <th className="text-left p-4">Conversations</th>
                  <th className="text-left p-4">Last Activity</th>
                  <th className="text-left p-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {contacts.filter(contact => 
                  contact.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                  contact.email.toLowerCase().includes(searchTerm.toLowerCase())
                ).map((contact) => (
                  <tr key={contact.id} className="border-b hover:bg-muted/50">
                    <td className="p-4">
                      <div className="flex items-center space-x-3">
                        <Avatar className="h-8 w-8">
                          <AvatarImage src={contact.avatar} />
                          <AvatarFallback>{contact.name.charAt(0)}</AvatarFallback>
                        </Avatar>
                        <span className="font-medium">{contact.name}</span>
                      </div>
                    </td>
                    <td className="p-4">{contact.email}</td>
                    <td className="p-4">{contact.phone || '-'}</td>
                    <td className="p-4">{contact.conversationsCount}</td>
                    <td className="p-4 text-sm text-muted-foreground">
                      {new Date(contact.lastActivityAt).toLocaleDateString()}
                    </td>
                    <td className="p-4">
                      <div className="flex items-center space-x-2">
                        <Button variant="ghost" size="sm">
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="sm">
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="sm">
                          <MessageCircle className="h-4 w-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );

  const TeamsTab = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div className="flex items-center space-x-2">
          <Input
            placeholder="Search teams..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-64"
          />
          <Button variant="outline" size="icon">
            <Search className="h-4 w-4" />
          </Button>
        </div>
        <Button size="sm">
          <Plus className="h-4 w-4 mr-2" />
          Create Team
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {teams.filter(team => 
          team.name.toLowerCase().includes(searchTerm.toLowerCase())
        ).map((team) => (
          <Card key={team.id}>
            <CardHeader>
              <CardTitle className="text-lg">{team.name}</CardTitle>
              <CardDescription>{team.description}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Members</span>
                  <span className="font-medium">{team.membersCount}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Conversations</span>
                  <span className="font-medium">{team.conversationsCount}</span>
                </div>
                <div className="flex justify-between items-center pt-4">
                  <div className="flex space-x-2">
                    <Button variant="ghost" size="sm">
                      <Eye className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="sm">
                      <Edit className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );

  return (
    <div className="container mx-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold">Chatwoot Dashboard</h1>
          <p className="text-muted-foreground">Manage customer conversations and support operations</p>
        </div>
        <Button variant="outline">
          <Settings className="h-4 w-4 mr-2" />
          Settings
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-6">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="conversations">Conversations</TabsTrigger>
          <TabsTrigger value="agents">Agents</TabsTrigger>
          <TabsTrigger value="inboxes">Inboxes</TabsTrigger>
          <TabsTrigger value="contacts">Contacts</TabsTrigger>
          <TabsTrigger value="teams">Teams</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-6">
          <OverviewTab />
        </TabsContent>

        <TabsContent value="conversations" className="mt-6">
          <ConversationsTab />
        </TabsContent>

        <TabsContent value="agents" className="mt-6">
          <AgentsTab />
        </TabsContent>

        <TabsContent value="inboxes" className="mt-6">
          <InboxesTab />
        </TabsContent>

        <TabsContent value="contacts" className="mt-6">
          <ContactsTab />
        </TabsContent>

        <TabsContent value="teams" className="mt-6">
          <TeamsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default ChatwootDashboard;
