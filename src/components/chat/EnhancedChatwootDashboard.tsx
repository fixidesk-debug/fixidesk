import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { MessageSquare, Users, Settings, Plus, Search } from 'lucide-react';
import { toast } from 'sonner';

interface Agent {
  id: number;
  name: string;
  email: string;
  role: string;
  availability_status: string;
  confirmed: boolean;
}

interface Inbox {
  id: number;
  name: string;
  channel_type: string;
  phone_number?: string;
  greeting_enabled: boolean;
  greeting_message?: string;
}

const EnhancedChatwootDashboard: React.FC = () => {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [inboxes, setInboxes] = useState<Inbox[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchAgents = async () => {
    try {
      const response = await fetch('/api/chatwoot/agents');
      const data = await response.json();
      setAgents(data.payload || []);
    } catch (error) {
      toast.error('Failed to load agents');
    }
  };

  const fetchInboxes = async () => {
    try {
      const response = await fetch('/api/chatwoot/inboxes');
      const data = await response.json();
      setInboxes(data.payload || []);
    } catch (error) {
      toast.error('Failed to load inboxes');
    }
  };

  const createAgent = async (agentData: any) => {
    try {
      const response = await fetch('/api/chatwoot/agents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(agentData)
      });
      if (response.ok) {
        toast.success('Agent created successfully');
        fetchAgents();
      }
    } catch (error) {
      toast.error('Failed to create agent');
    }
  };

  const createInbox = async (inboxData: any) => {
    try {
      const response = await fetch('/api/chatwoot/inboxes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(inboxData)
      });
      if (response.ok) {
        toast.success('Inbox created successfully');
        fetchInboxes();
      }
    } catch (error) {
      toast.error('Failed to create inbox');
    }
  };

  useEffect(() => {
    fetchAgents();
    fetchInboxes();
  }, []);

  return (
    <div className="container mx-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold">Chatwoot Management</h1>
          <p className="text-muted-foreground">Manage agents, inboxes, and conversations</p>
        </div>
      </div>

      <Tabs defaultValue="agents" className="space-y-6">
        <TabsList>
          <TabsTrigger value="agents">Agents</TabsTrigger>
          <TabsTrigger value="inboxes">Inboxes</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="agents">
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <Input placeholder="Search agents..." className="w-64" />
              <Button onClick={() => createAgent({ name: 'New Agent', email: 'agent@example.com', role: 'agent' })}>
                <Plus className="h-4 w-4 mr-2" />
                Add Agent
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {agents.map((agent) => (
                <Card key={agent.id}>
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      <span>{agent.name}</span>
                      <Badge variant={agent.availability_status === 'online' ? 'default' : 'secondary'}>
                        {agent.availability_status}
                      </Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      <p className="text-sm text-muted-foreground">{agent.email}</p>
                      <p className="text-sm">Role: {agent.role}</p>
                      <p className="text-sm">Status: {agent.confirmed ? 'Confirmed' : 'Pending'}</p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="inboxes">
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <Input placeholder="Search inboxes..." className="w-64" />
              <Button onClick={() => createInbox({ name: 'New Inbox', channel_type: 'Channel::WebWidget' })}>
                <Plus className="h-4 w-4 mr-2" />
                Add Inbox
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {inboxes.map((inbox) => (
                <Card key={inbox.id}>
                  <CardHeader>
                    <CardTitle>{inbox.name}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      <p className="text-sm">Type: {inbox.channel_type}</p>
                      {inbox.phone_number && (
                        <p className="text-sm">Phone: {inbox.phone_number}</p>
                      )}
                      <p className="text-sm">Greeting: {inbox.greeting_enabled ? 'Enabled' : 'Disabled'}</p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="settings">
          <Card>
            <CardHeader>
              <CardTitle>Chatwoot Settings</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium">Account Name</label>
                  <Input placeholder="Enter account name" />
                </div>
                <div>
                  <label className="text-sm font-medium">Support Email</label>
                  <Input placeholder="support@company.com" />
                </div>
                <Button>Save Settings</Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default EnhancedChatwootDashboard;
