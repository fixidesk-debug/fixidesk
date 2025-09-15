import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Progress } from '@/components/ui/progress';
import { 
  Mail, 
  Users, 
  Target, 
  Plus, 
  Edit, 
  Trash2, 
  Send, 
  Eye,
  BarChart3,
  Settings,
  Download,
  Upload
} from 'lucide-react';
import { toast } from 'sonner';

interface Contact {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  company?: string;
  score: number;
  segments: string[];
}

interface Campaign {
  id: string;
  name: string;
  type: string;
  status: string;
  sentCount: number;
  openRate: number;
  clickRate: number;
}

interface Email {
  id: string;
  name: string;
  subject: string;
  fromName: string;
  fromEmail: string;
  status: string;
  sentCount: number;
}

interface Segment {
  id: string;
  name: string;
  description: string;
  contactCount: number;
  isPublished: boolean;
}

const EnhancedMauticDashboard: React.FC = () => {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [emails, setEmails] = useState<Email[]>([]);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<any>(null);
  const [formData, setFormData] = useState<any>({});
  const [dialogOpen, setDialogOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('contacts');

  // Fetch functions
  const fetchContacts = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/mautic/contacts');
      const data = await response.json();
      setContacts(data.contacts || []);
    } catch (error) {
      toast.error('Failed to load contacts');
    } finally {
      setLoading(false);
    }
  };

  const fetchCampaigns = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/mautic/campaigns');
      const data = await response.json();
      setCampaigns(data.campaigns || []);
    } catch (error) {
      toast.error('Failed to load campaigns');
    } finally {
      setLoading(false);
    }
  };

  const fetchEmails = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/mautic/emails');
      const data = await response.json();
      setEmails(data.emails || []);
    } catch (error) {
      toast.error('Failed to load emails');
    } finally {
      setLoading(false);
    }
  };

  const fetchSegments = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/mautic/segments');
      const data = await response.json();
      setSegments(data.segments || []);
    } catch (error) {
      toast.error('Failed to load segments');
    } finally {
      setLoading(false);
    }
  };

  // CRUD operations
  const createRecord = async (type: string, data: any) => {
    try {
      const response = await fetch(`/api/mautic/${type}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      
      if (response.ok) {
        toast.success(`${type.slice(0, -1)} created successfully`);
        refreshData();
        setDialogOpen(false);
        setFormData({});
      } else {
        toast.error(`Failed to create ${type.slice(0, -1)}`);
      }
    } catch (error) {
      toast.error(`Failed to create ${type.slice(0, -1)}`);
    }
  };

  const updateRecord = async (type: string, id: string, data: any) => {
    try {
      const response = await fetch(`/api/mautic/${type}/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      
      if (response.ok) {
        toast.success(`${type.slice(0, -1)} updated successfully`);
        refreshData();
        setDialogOpen(false);
        setSelectedRecord(null);
        setFormData({});
      } else {
        toast.error(`Failed to update ${type.slice(0, -1)}`);
      }
    } catch (error) {
      toast.error(`Failed to update ${type.slice(0, -1)}`);
    }
  };

  const deleteRecord = async (type: string, id: string) => {
    if (!confirm('Are you sure you want to delete this record?')) return;
    
    try {
      const response = await fetch(`/api/mautic/${type}/${id}`, {
        method: 'DELETE'
      });
      
      if (response.ok) {
        toast.success(`${type.slice(0, -1)} deleted successfully`);
        refreshData();
      } else {
        toast.error(`Failed to delete ${type.slice(0, -1)}`);
      }
    } catch (error) {
      toast.error(`Failed to delete ${type.slice(0, -1)}`);
    }
  };

  const sendCampaign = async (campaignId: string) => {
    try {
      const response = await fetch(`/api/mautic/campaigns/${campaignId}/send`, {
        method: 'POST'
      });
      
      if (response.ok) {
        toast.success('Campaign sent successfully');
        fetchCampaigns();
      } else {
        toast.error('Failed to send campaign');
      }
    } catch (error) {
      toast.error('Failed to send campaign');
    }
  };

  const refreshData = useCallback(() => {
    switch (activeTab) {
      case 'contacts': fetchContacts(); break;
      case 'campaigns': fetchCampaigns(); break;
      case 'emails': fetchEmails(); break;
      case 'segments': fetchSegments(); break;
    }
  }, [activeTab]);

  const openCreateDialog = (type: string) => {
    setSelectedRecord(null);
    setFormData({});
    setDialogOpen(true);
  };

  const openEditDialog = (record: any) => {
    setSelectedRecord(record);
    setFormData(record);
    setDialogOpen(true);
  };

  useEffect(() => {
    refreshData();
  }, [activeTab, refreshData]);

  const ContactForm = () => (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="firstName">First Name *</Label>
          <Input
            id="firstName"
            value={formData.firstName || ''}
            onChange={(e) => setFormData(prev => ({ ...prev, firstName: e.target.value }))}
          />
        </div>
        <div>
          <Label htmlFor="lastName">Last Name *</Label>
          <Input
            id="lastName"
            value={formData.lastName || ''}
            onChange={(e) => setFormData(prev => ({ ...prev, lastName: e.target.value }))}
          />
        </div>
      </div>
      <div>
        <Label htmlFor="email">Email *</Label>
        <Input
          id="email"
          type="email"
          value={formData.email || ''}
          onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
        />
      </div>
      <div>
        <Label htmlFor="phone">Phone</Label>
        <Input
          id="phone"
          value={formData.phone || ''}
          onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
        />
      </div>
      <div>
        <Label htmlFor="company">Company</Label>
        <Input
          id="company"
          value={formData.company || ''}
          onChange={(e) => setFormData(prev => ({ ...prev, company: e.target.value }))}
        />
      </div>
    </div>
  );

  const CampaignForm = () => (
    <div className="space-y-4">
      <div>
        <Label htmlFor="name">Campaign Name *</Label>
        <Input
          id="name"
          value={formData.name || ''}
          onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
        />
      </div>
      <div>
        <Label htmlFor="type">Type</Label>
        <Select value={formData.type || ''} onValueChange={(value) => setFormData(prev => ({ ...prev, type: value }))}>
          <SelectTrigger>
            <SelectValue placeholder="Select type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="email">Email</SelectItem>
            <SelectItem value="drip">Drip</SelectItem>
            <SelectItem value="event">Event</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          value={formData.description || ''}
          onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
        />
      </div>
    </div>
  );

  const EmailForm = () => (
    <div className="space-y-4">
      <div>
        <Label htmlFor="name">Email Name *</Label>
        <Input
          id="name"
          value={formData.name || ''}
          onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
        />
      </div>
      <div>
        <Label htmlFor="subject">Subject *</Label>
        <Input
          id="subject"
          value={formData.subject || ''}
          onChange={(e) => setFormData(prev => ({ ...prev, subject: e.target.value }))}
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="fromName">From Name</Label>
          <Input
            id="fromName"
            value={formData.fromName || ''}
            onChange={(e) => setFormData(prev => ({ ...prev, fromName: e.target.value }))}
          />
        </div>
        <div>
          <Label htmlFor="fromEmail">From Email</Label>
          <Input
            id="fromEmail"
            type="email"
            value={formData.fromEmail || ''}
            onChange={(e) => setFormData(prev => ({ ...prev, fromEmail: e.target.value }))}
          />
        </div>
      </div>
      <div>
        <Label htmlFor="content">Content</Label>
        <Textarea
          id="content"
          value={formData.content || ''}
          onChange={(e) => setFormData(prev => ({ ...prev, content: e.target.value }))}
          rows={5}
        />
      </div>
    </div>
  );

  const SegmentForm = () => (
    <div className="space-y-4">
      <div>
        <Label htmlFor="name">Segment Name *</Label>
        <Input
          id="name"
          value={formData.name || ''}
          onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
        />
      </div>
      <div>
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          value={formData.description || ''}
          onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
        />
      </div>
    </div>
  );

  const renderForm = () => {
    switch (activeTab) {
      case 'contacts': return <ContactForm />;
      case 'campaigns': return <CampaignForm />;
      case 'emails': return <EmailForm />;
      case 'segments': return <SegmentForm />;
      default: return null;
    }
  };

  const handleSave = () => {
    if (selectedRecord) {
      updateRecord(activeTab, selectedRecord.id, formData);
    } else {
      createRecord(activeTab, formData);
    }
  };

  return (
    <div className="container mx-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold">Mautic Marketing Automation</h1>
          <p className="text-muted-foreground">Manage your marketing campaigns and automation</p>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList>
          <TabsTrigger value="contacts">Contacts</TabsTrigger>
          <TabsTrigger value="campaigns">Campaigns</TabsTrigger>
          <TabsTrigger value="emails">Emails</TabsTrigger>
          <TabsTrigger value="segments">Segments</TabsTrigger>
        </TabsList>

        <TabsContent value="contacts">
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <Input placeholder="Search contacts..." className="w-64" />
              <div className="flex space-x-2">
                <Button variant="outline">
                  <Upload className="h-4 w-4 mr-2" />
                  Import
                </Button>
                <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                  <DialogTrigger asChild>
                    <Button onClick={() => openCreateDialog('contacts')}>
                      <Plus className="h-4 w-4 mr-2" />
                      Add Contact
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>
                        {selectedRecord ? 'Edit Contact' : 'Create Contact'}
                      </DialogTitle>
                    </DialogHeader>
                    {renderForm()}
                    <div className="flex justify-end space-x-2 pt-4">
                      <Button variant="outline" onClick={() => setDialogOpen(false)}>
                        Cancel
                      </Button>
                      <Button onClick={handleSave}>
                        {selectedRecord ? 'Update' : 'Create'}
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {contacts.map((contact) => (
                <Card key={contact.id}>
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      <span>{contact.firstName} {contact.lastName}</span>
                      <div className="flex space-x-2">
                        <Button variant="ghost" size="sm" onClick={() => openEditDialog(contact)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => deleteRecord('contacts', contact.id)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      <p className="text-sm text-muted-foreground">{contact.email}</p>
                      {contact.company && (
                        <p className="text-sm">Company: {contact.company}</p>
                      )}
                      <div className="flex items-center space-x-2">
                        <span className="text-sm">Score:</span>
                        <Progress value={contact.score} className="w-16" />
                        <span className="text-sm">{contact.score}</span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {contact.segments.map((segment) => (
                          <Badge key={segment} variant="secondary" className="text-xs">
                            {segment}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="campaigns">
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <Input placeholder="Search campaigns..." className="w-64" />
              <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogTrigger asChild>
                  <Button onClick={() => openCreateDialog('campaigns')}>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Campaign
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>
                      {selectedRecord ? 'Edit Campaign' : 'Create Campaign'}
                    </DialogTitle>
                  </DialogHeader>
                  {renderForm()}
                  <div className="flex justify-end space-x-2 pt-4">
                    <Button variant="outline" onClick={() => setDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button onClick={handleSave}>
                      {selectedRecord ? 'Update' : 'Create'}
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {campaigns.map((campaign) => (
                <Card key={campaign.id}>
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      <span>{campaign.name}</span>
                      <Badge variant={campaign.status === 'published' ? 'default' : 'secondary'}>
                        {campaign.status}
                      </Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <p className="text-muted-foreground">Sent</p>
                          <p className="font-medium">{campaign.sentCount}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Open Rate</p>
                          <p className="font-medium">{campaign.openRate}%</p>
                        </div>
                      </div>
                      <div className="flex justify-between items-center">
                        <div className="flex space-x-2">
                          <Button variant="ghost" size="sm" onClick={() => openEditDialog(campaign)}>
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="sm">
                            <BarChart3 className="h-4 w-4" />
                          </Button>
                        </div>
                        <Button 
                          size="sm" 
                          onClick={() => sendCampaign(campaign.id)}
                          disabled={campaign.status !== 'published'}
                        >
                          <Send className="h-4 w-4 mr-2" />
                          Send
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="emails">
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <Input placeholder="Search emails..." className="w-64" />
              <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogTrigger asChild>
                  <Button onClick={() => openCreateDialog('emails')}>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Email
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl">
                  <DialogHeader>
                    <DialogTitle>
                      {selectedRecord ? 'Edit Email' : 'Create Email'}
                    </DialogTitle>
                  </DialogHeader>
                  {renderForm()}
                  <div className="flex justify-end space-x-2 pt-4">
                    <Button variant="outline" onClick={() => setDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button onClick={handleSave}>
                      {selectedRecord ? 'Update' : 'Create'}
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {emails.map((email) => (
                <Card key={email.id}>
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      <span>{email.name}</span>
                      <Badge variant={email.status === 'published' ? 'default' : 'secondary'}>
                        {email.status}
                      </Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      <p className="text-sm font-medium">{email.subject}</p>
                      <p className="text-sm text-muted-foreground">From: {email.fromName}</p>
                      <p className="text-sm">Sent: {email.sentCount}</p>
                      <div className="flex space-x-2 pt-2">
                        <Button variant="ghost" size="sm" onClick={() => openEditDialog(email)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="sm">
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="sm">
                          <Send className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="segments">
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <Input placeholder="Search segments..." className="w-64" />
              <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogTrigger asChild>
                  <Button onClick={() => openCreateDialog('segments')}>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Segment
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>
                      {selectedRecord ? 'Edit Segment' : 'Create Segment'}
                    </DialogTitle>
                  </DialogHeader>
                  {renderForm()}
                  <div className="flex justify-end space-x-2 pt-4">
                    <Button variant="outline" onClick={() => setDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button onClick={handleSave}>
                      {selectedRecord ? 'Update' : 'Create'}
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {segments.map((segment) => (
                <Card key={segment.id}>
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      <span>{segment.name}</span>
                      <Badge variant={segment.isPublished ? 'default' : 'secondary'}>
                        {segment.isPublished ? 'Active' : 'Draft'}
                      </Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      <p className="text-sm text-muted-foreground">{segment.description}</p>
                      <p className="text-sm">Contacts: {segment.contactCount}</p>
                      <div className="flex space-x-2 pt-2">
                        <Button variant="ghost" size="sm" onClick={() => openEditDialog(segment)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button variant="outline" size="sm">
                          <Download className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default EnhancedMauticDashboard;
