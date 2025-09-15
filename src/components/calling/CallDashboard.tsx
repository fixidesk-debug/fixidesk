import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { 
  Phone, 
  PhoneCall, 
  PhoneIncoming, 
  PhoneOutgoing, 
  Clock, 
  Users, 
  TrendingUp,
  MessageSquare,
  Bot,
  User,
  Settings,
  History
} from 'lucide-react';
import VoiceCallManager from './VoiceCallManager';
import InboundCallHandler from './InboundCallHandler';

interface CallRecord {
  id: string;
  type: 'inbound' | 'outbound';
  phoneNumber: string;
  customerName?: string;
  duration: number;
  status: 'completed' | 'missed' | 'ongoing';
  aiHandled: boolean;
  timestamp: string;
  tenantId: string;
}

interface CallDashboardProps {
  tenantId: string;
}

const CallDashboard: React.FC<CallDashboardProps> = ({ tenantId }) => {
  const [activeTab, setActiveTab] = useState('calls');
  const [callRecords, setCallRecords] = useState<CallRecord[]>([
    {
      id: '1',
      type: 'inbound',
      phoneNumber: '+1234567890',
      customerName: 'John Doe',
      duration: 180,
      status: 'completed',
      aiHandled: true,
      timestamp: '2024-01-15T10:30:00Z',
      tenantId
    },
    {
      id: '2',
      type: 'outbound',
      phoneNumber: '+0987654321',
      customerName: 'Jane Smith',
      duration: 240,
      status: 'completed',
      aiHandled: false,
      timestamp: '2024-01-15T09:15:00Z',
      tenantId
    }
  ]);

  const [callStats, setCallStats] = useState({
    totalCalls: 156,
    aiHandledCalls: 89,
    avgDuration: 185,
    missedCalls: 12
  });

  const handleCallEnd = (callData: any) => {
    const newRecord: CallRecord = {
      id: Date.now().toString(),
      type: 'outbound',
      phoneNumber: callData.phoneNumber,
      duration: callData.duration,
      status: 'completed',
      aiHandled: false,
      timestamp: new Date().toISOString(),
      tenantId: callData.tenantId
    };
    
    setCallRecords(prev => [newRecord, ...prev]);
  };

  const handleIncomingCall = (callData: any) => {
    console.log('Incoming call:', callData);
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'bg-green-100 text-green-800';
      case 'missed': return 'bg-red-100 text-red-800';
      case 'ongoing': return 'bg-blue-100 text-blue-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Voice Calls</h1>
          <p className="text-gray-600 mt-1">Manage inbound and outbound calls with AI assistance</p>
        </div>
      </div>

      {/* Call Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Calls</CardTitle>
            <Phone className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{callStats.totalCalls}</div>
            <p className="text-xs text-muted-foreground">
              <span className="text-green-600">+12%</span> from last week
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">AI Handled</CardTitle>
            <Bot className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{callStats.aiHandledCalls}</div>
            <p className="text-xs text-muted-foreground">
              {Math.round((callStats.aiHandledCalls / callStats.totalCalls) * 100)}% of total calls
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Duration</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatDuration(callStats.avgDuration)}</div>
            <p className="text-xs text-muted-foreground">
              <span className="text-green-600">-15s</span> from last week
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Missed Calls</CardTitle>
            <PhoneIncoming className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{callStats.missedCalls}</div>
            <p className="text-xs text-muted-foreground">
              <span className="text-red-600">+3</span> from yesterday
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="calls">Active Calls</TabsTrigger>
          <TabsTrigger value="history">Call History</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
        </TabsList>

        <TabsContent value="calls" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Outbound Calls */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">Make Outbound Call</h3>
              <VoiceCallManager 
                tenantId={tenantId}
                onCallEnd={handleCallEnd}
              />
            </div>

            {/* Inbound Calls */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">Incoming Calls</h3>
              <InboundCallHandler 
                tenantId={tenantId}
                onCallAccept={handleIncomingCall}
                onCallReject={handleIncomingCall}
              />
            </div>
          </div>
        </TabsContent>

        <TabsContent value="history" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Recent Calls</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {callRecords.map((record) => (
                  <div key={record.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex items-center space-x-3">
                      <div className="flex-shrink-0">
                        {record.type === 'inbound' ? (
                          <PhoneIncoming className="h-5 w-5 text-green-600" />
                        ) : (
                          <PhoneOutgoing className="h-5 w-5 text-blue-600" />
                        )}
                      </div>
                      <div>
                        <div className="font-medium">
                          {record.customerName || record.phoneNumber}
                        </div>
                        <div className="text-sm text-gray-500">
                          {record.phoneNumber} • {formatDuration(record.duration)}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      {record.aiHandled && (
                        <Badge variant="secondary">
                          <Bot className="h-3 w-3 mr-1" />
                          AI
                        </Badge>
                      )}
                      <Badge className={getStatusColor(record.status)}>
                        {record.status}
                      </Badge>
                      <div className="text-xs text-gray-500">
                        {new Date(record.timestamp).toLocaleString()}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="settings" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Call Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="caller-id">Caller ID</Label>
                    <Input
                      id="caller-id"
                      placeholder="+1234567890"
                      defaultValue="+1234567890"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="ai-threshold">AI Confidence Threshold</Label>
                    <Input
                      id="ai-threshold"
                      type="number"
                      min="0"
                      max="1"
                      step="0.1"
                      defaultValue="0.7"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="max-call-duration">Max Call Duration (minutes)</Label>
                    <Input
                      id="max-call-duration"
                      type="number"
                      min="1"
                      max="60"
                      defaultValue="30"
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="voice-model">AI Voice Model</Label>
                    <Select defaultValue="professional">
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="professional">Professional</SelectItem>
                        <SelectItem value="friendly">Friendly</SelectItem>
                        <SelectItem value="formal">Formal</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="language">Language</Label>
                    <Select defaultValue="en-US">
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="en-US">English (US)</SelectItem>
                        <SelectItem value="en-GB">English (UK)</SelectItem>
                        <SelectItem value="es-ES">Spanish</SelectItem>
                        <SelectItem value="fr-FR">French</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="recording">Call Recording</Label>
                    <Select defaultValue="enabled">
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="enabled">Enabled</SelectItem>
                        <SelectItem value="disabled">Disabled</SelectItem>
                        <SelectItem value="on-demand">On Demand</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              <div className="flex justify-end space-x-3">
                <Button variant="outline">Reset</Button>
                <Button>Save Settings</Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analytics" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Call Volume Trends</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-64 flex items-center justify-center text-gray-500">
                  Call volume chart would go here
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>AI Performance</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex justify-between">
                    <span>Resolution Rate</span>
                    <span className="font-semibold">87%</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Customer Satisfaction</span>
                    <span className="font-semibold">4.6/5</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Avg Response Time</span>
                    <span className="font-semibold">1.2s</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Escalation Rate</span>
                    <span className="font-semibold">13%</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default CallDashboard;
