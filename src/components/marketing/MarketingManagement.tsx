import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Checkbox } from '@/components/ui/checkbox';
import { Plus, Search, Edit, Eye, Mail, Users, Play, Pause, Trash2, Send, Filter, Calendar, Target, TrendingUp } from 'lucide-react';
import { marketingService, automationService } from '@/lib/api';
import { toast } from 'sonner';

interface Campaign {
  id: string;
  name: string;
  subject: string;
  status: 'draft' | 'active' | 'paused' | 'completed';
  type: 'email' | 'sms' | 'push';
  sent_count: number;
  open_rate: number;
  click_rate: number;
  created_at: string;
  scheduled_at?: string;
  template_id?: string;
}

interface MarketingContact {
  id: string;
  email: string;
  first_name?: string;
  last_name?: string;
  phone?: string;
  company?: string;
  tags: string[];
  subscribed: boolean;
  created_at: string;
  last_activity?: string;
}

interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  content: string;
  type: 'newsletter' | 'promotional' | 'transactional';
}

export default function MarketingManagement() {
  const [activeTab, setActiveTab] = useState('campaigns');
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [contacts, setContacts] = useState<MarketingContact[]>([]);
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showEmailDialog, setShowEmailDialog] = useState(false);
  const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(null);

  useEffect(() => {
    loadData();
  }, [activeTab]);

  const loadData = async () => {
    setLoading(true);
    try {
      switch (activeTab) {
        case 'campaigns':
          const campaignsRes = await marketingService.campaigns.list();
          setCampaigns(campaignsRes.data?.campaigns || []);
          break;
        case 'contacts':
          const contactsRes = await marketingService.contacts.list();
          setContacts(contactsRes.data?.contacts || []);
          break;
        case 'templates':
          const templatesRes = await marketingService.emails.list();
          setTemplates(templatesRes.data?.templates || []);
          break;
      }
    } catch (error) {
      console.error('Error loading marketing data:', error);
      toast.error('Failed to load marketing data');
      // Load mock data for demonstration
      loadMockData();
    } finally {
      setLoading(false);
    }
  };

  const loadMockData = () => {
    switch (activeTab) {
      case 'campaigns':
        setCampaigns([
          {
            id: '1',
            name: 'Welcome Series',
            subject: 'Welcome to FixiDesk!',
            status: 'active',
            type: 'email',
            sent_count: 1250,
            open_rate: 28.5,
            click_rate: 4.2,
            created_at: '2024-01-15T10:00:00Z',
            scheduled_at: '2024-01-16T09:00:00Z'
          },
          {
            id: '2',
            name: 'Product Update Newsletter',
            subject: 'New Features This Month',
            status: 'completed',
            type: 'email',
            sent_count: 3400,
            open_rate: 22.1,
            click_rate: 3.8,
            created_at: '2024-01-10T14:30:00Z'
          }
        ]);
        break;
      case 'contacts':
        setContacts([
          {
            id: '1',
            email: 'john.doe@example.com',
            first_name: 'John',
            last_name: 'Doe',
            phone: '+1234567890',
            company: 'Tech Corp',
            tags: ['customer', 'premium'],
            subscribed: true,
            created_at: '2024-01-01T00:00:00Z',
            last_activity: '2024-01-15T12:00:00Z'
          },
          {
            id: '2',
            email: 'jane.smith@example.com',
            first_name: 'Jane',
            last_name: 'Smith',
            company: 'StartupXYZ',
            tags: ['lead', 'trial'],
            subscribed: true,
            created_at: '2024-01-05T00:00:00Z'
          }
        ]);
        break;
    }
  };

  const handleCreateCampaign = async (formData: any) => {
    try {
      await marketingService.campaigns.create(formData);
      toast.success('Campaign created successfully');
      setShowCreateDialog(false);
      loadData();
    } catch (error) {
      console.error('Error creating campaign:', error);
      toast.error('Failed to create campaign');
    }
  };

  const handleCreateContact = async (formData: any) => {
    try {
      await marketingService.contacts.create(formData);
      toast.success('Contact added successfully');
      setShowCreateDialog(false);
      loadData();
    } catch (error) {
      console.error('Error creating contact:', error);
      toast.error('Failed to add contact');
    }
  };

  const handleSendEmail = async (emailData: any) => {
    try {
      // Trigger automation workflow for email sending
      await automationService.workflows.trigger('email-campaign', {
        recipients: selectedItems.length > 0 ? selectedItems : contacts.map(c => c.id),
        template: emailData.template,
        subject: emailData.subject,
        content: emailData.content,
        campaign_id: selectedCampaign?.id
      });
      
      toast.success(`Email queued for ${selectedItems.length || contacts.length} recipients`);
      setShowEmailDialog(false);
      setSelectedItems([]);
    } catch (error) {
      console.error('Error sending email:', error);
      toast.error('Failed to send email');
    }
  };

  const handleCampaignAction = async (campaignId: string, action: 'play' | 'pause' | 'delete') => {
    try {
      switch (action) {
        case 'play':
          await marketingService.campaigns.update(campaignId, { status: 'active' });
          toast.success('Campaign activated');
          break;
        case 'pause':
          await marketingService.campaigns.update(campaignId, { status: 'paused' });
          toast.success('Campaign paused');
          break;
        case 'delete':
          await marketingService.campaigns.delete(campaignId);
          toast.success('Campaign deleted');
          break;
      }
      loadData();
    } catch (error) {
      console.error(`Error ${action}ing campaign:`, error);
      toast.error(`Failed to ${action} campaign`);
    }
  };

  const getStatusBadge = (status: string) => {
    const statusColors: Record<string, string> = {
      draft: 'bg-gray-100 text-gray-800',
      active: 'bg-green-100 text-green-800',
      paused: 'bg-yellow-100 text-yellow-800',
      completed: 'bg-blue-100 text-blue-800',
    };

    return (
      <Badge className={statusColors[status] || 'bg-gray-100 text-gray-800'}>
        {status.toUpperCase()}
      </Badge>
    );
  };

  const filteredData = () => {
    const data = activeTab === 'campaigns' ? campaigns : activeTab === 'contacts' ? contacts : templates;
    return data.filter((item: any) =>
      item.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.subject?.toLowerCase().includes(searchTerm.toLowerCase())
    );
  };

  const renderCampaignsTable = () => (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-12">
            <Checkbox
              checked={selectedItems.length === campaigns.length}
              onCheckedChange={(checked) => {
                setSelectedItems(checked ? campaigns.map(c => c.id) : []);
              }}
            />
          </TableHead>
          <TableHead>Campaign</TableHead>
          <TableHead>Type</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Sent</TableHead>
          <TableHead>Open Rate</TableHead>
          <TableHead>Click Rate</TableHead>
          <TableHead>Created</TableHead>
          <TableHead>Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {filteredData().map((campaign: Campaign) => (
          <TableRow key={campaign.id}>
            <TableCell>
              <Checkbox
                checked={selectedItems.includes(campaign.id)}
                onCheckedChange={(checked) => {
                  setSelectedItems(prev =>
                    checked
                      ? [...prev, campaign.id]
                      : prev.filter(id => id !== campaign.id)
                  );
                }}
              />
            </TableCell>
            <TableCell>
              <div>
                <div className="font-medium">{campaign.name}</div>
                <div className="text-sm text-gray-500">{campaign.subject}</div>
              </div>
            </TableCell>
            <TableCell>
              <Badge variant="outline">{campaign.type.toUpperCase()}</Badge>
            </TableCell>
            <TableCell>{getStatusBadge(campaign.status)}</TableCell>
            <TableCell>{campaign.sent_count.toLocaleString()}</TableCell>
            <TableCell>{campaign.open_rate.toFixed(1)}%</TableCell>
            <TableCell>{campaign.click_rate.toFixed(1)}%</TableCell>
            <TableCell>{new Date(campaign.created_at).toLocaleDateString()}</TableCell>
            <TableCell>
              <div className="flex space-x-2">
                {campaign.status === 'paused' || campaign.status === 'draft' ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleCampaignAction(campaign.id, 'play')}
                  >
                    <Play className="h-4 w-4" />
                  </Button>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleCampaignAction(campaign.id, 'pause')}
                  >
                    <Pause className="h-4 w-4" />
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSelectedCampaign(campaign);
                    setShowEmailDialog(true);
                  }}
                >
                  <Send className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleCampaignAction(campaign.id, 'delete')}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );

  const renderContactsTable = () => (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-12">
            <Checkbox
              checked={selectedItems.length === contacts.length}
              onCheckedChange={(checked) => {
                setSelectedItems(checked ? contacts.map(c => c.id) : []);
              }}
            />
          </TableHead>
          <TableHead>Contact</TableHead>
          <TableHead>Email</TableHead>
          <TableHead>Company</TableHead>
          <TableHead>Tags</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Last Activity</TableHead>
          <TableHead>Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {filteredData().map((contact: MarketingContact) => (
          <TableRow key={contact.id}>
            <TableCell>
              <Checkbox
                checked={selectedItems.includes(contact.id)}
                onCheckedChange={(checked) => {
                  setSelectedItems(prev =>
                    checked
                      ? [...prev, contact.id]
                      : prev.filter(id => id !== contact.id)
                  );
                }}
              />
            </TableCell>
            <TableCell>
              <div className="font-medium">
                {contact.first_name} {contact.last_name}
              </div>
            </TableCell>
            <TableCell>{contact.email}</TableCell>
            <TableCell>{contact.company || '-'}</TableCell>
            <TableCell>
              <div className="flex flex-wrap gap-1">
                {contact.tags.map(tag => (
                  <Badge key={tag} variant="secondary" className="text-xs">
                    {tag}
                  </Badge>
                ))}
              </div>
            </TableCell>
            <TableCell>
              <Badge className={contact.subscribed ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}>
                {contact.subscribed ? 'Subscribed' : 'Unsubscribed'}
              </Badge>
            </TableCell>
            <TableCell>
              {contact.last_activity ? new Date(contact.last_activity).toLocaleDateString() : '-'}
            </TableCell>
            <TableCell>
              <div className="flex space-x-2">
                <Button variant="ghost" size="sm">
                  <Eye className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="sm">
                  <Edit className="h-4 w-4" />
                </Button>
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">Marketing Management</h1>
        <div className="flex space-x-2">
          {selectedItems.length > 0 && (
            <Button
              onClick={() => setShowEmailDialog(true)}
              className="bg-blue-600 hover:bg-blue-700"
            >
              <Send className="h-4 w-4 mr-2" />
              Send Email ({selectedItems.length})
            </Button>
          )}
          <Button onClick={() => setShowCreateDialog(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Add {activeTab.slice(0, -1)}
          </Button>
        </div>
      </div>

      <div className="flex space-x-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
          <Input
            placeholder={`Search ${activeTab}...`}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        <Button variant="outline">
          <Filter className="h-4 w-4 mr-2" />
          Filter
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="campaigns">Campaigns</TabsTrigger>
          <TabsTrigger value="contacts">Contacts</TabsTrigger>
          <TabsTrigger value="templates">Templates</TabsTrigger>
        </TabsList>

        <TabsContent value="campaigns" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Email Campaigns</CardTitle>
              <CardDescription>Create and manage your marketing campaigns</CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="text-center py-8">Loading campaigns...</div>
              ) : (
                renderCampaignsTable()
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="contacts" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Marketing Contacts</CardTitle>
              <CardDescription>Manage your email subscribers and contacts</CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="text-center py-8">Loading contacts...</div>
              ) : (
                renderContactsTable()
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="templates" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Email Templates</CardTitle>
              <CardDescription>Create and manage reusable email templates</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8">Email templates coming soon...</div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Create Dialog */}
      <CreateItemDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        type={activeTab}
        onSubmit={activeTab === 'campaigns' ? handleCreateCampaign : handleCreateContact}
      />

      {/* Send Email Dialog */}
      <SendEmailDialog
        open={showEmailDialog}
        onOpenChange={setShowEmailDialog}
        selectedContacts={selectedItems}
        campaign={selectedCampaign}
        onSubmit={handleSendEmail}
      />
    </div>
  );
}

// Create Item Dialog Component
function CreateItemDialog({ open, onOpenChange, type, onSubmit }: any) {
  const [formData, setFormData] = useState<any>({});

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(formData);
    setFormData({});
  };

  const renderForm = () => {
    switch (type) {
      case 'campaigns':
        return (
          <div className="space-y-4">
            <div>
              <Label htmlFor="name">Campaign Name</Label>
              <Input
                id="name"
                value={formData.name || ''}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
              />
            </div>
            <div>
              <Label htmlFor="subject">Email Subject</Label>
              <Input
                id="subject"
                value={formData.subject || ''}
                onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                required
              />
            </div>
            <div>
              <Label htmlFor="type">Campaign Type</Label>
              <Select value={formData.type || 'email'} onValueChange={(value) => setFormData({ ...formData, type: value })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="email">Email</SelectItem>
                  <SelectItem value="sms">SMS</SelectItem>
                  <SelectItem value="push">Push Notification</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="content">Email Content</Label>
              <Textarea
                id="content"
                value={formData.content || ''}
                onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                rows={6}
              />
            </div>
            <div>
              <Label htmlFor="scheduled_at">Schedule Date (Optional)</Label>
              <Input
                id="scheduled_at"
                type="datetime-local"
                value={formData.scheduled_at || ''}
                onChange={(e) => setFormData({ ...formData, scheduled_at: e.target.value })}
              />
            </div>
          </div>
        );
      case 'contacts':
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="first_name">First Name</Label>
                <Input
                  id="first_name"
                  value={formData.first_name || ''}
                  onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="last_name">Last Name</Label>
                <Input
                  id="last_name"
                  value={formData.last_name || ''}
                  onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={formData.email || ''}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                required
              />
            </div>
            <div>
              <Label htmlFor="phone">Phone</Label>
              <Input
                id="phone"
                value={formData.phone || ''}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="company">Company</Label>
              <Input
                id="company"
                value={formData.company || ''}
                onChange={(e) => setFormData({ ...formData, company: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="tags">Tags (comma separated)</Label>
              <Input
                id="tags"
                value={formData.tags || ''}
                onChange={(e) => setFormData({ ...formData, tags: e.target.value.split(',').map((t: string) => t.trim()) })}
                placeholder="customer, premium, trial"
              />
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Create New {type.slice(0, -1)}</DialogTitle>
          <DialogDescription>
            Add a new {type.slice(0, -1)} to your marketing system.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          {renderForm()}
          <div className="flex justify-end space-x-2 mt-6">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">Create</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// Send Email Dialog Component
function SendEmailDialog({ open, onOpenChange, selectedContacts, campaign, onSubmit }: any) {
  const [emailData, setEmailData] = useState({
    subject: campaign?.subject || '',
    content: '',
    template: '',
    send_immediately: true
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(emailData);
    setEmailData({ subject: '', content: '', template: '', send_immediately: true });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Send Email Campaign</DialogTitle>
          <DialogDescription>
            Send email to {selectedContacts?.length || 0} selected contacts
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div>
              <Label htmlFor="subject">Email Subject</Label>
              <Input
                id="subject"
                value={emailData.subject}
                onChange={(e) => setEmailData({ ...emailData, subject: e.target.value })}
                required
              />
            </div>
            <div>
              <Label htmlFor="template">Email Template (Optional)</Label>
              <Select value={emailData.template} onValueChange={(value) => setEmailData({ ...emailData, template: value })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a template" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="welcome">Welcome Email</SelectItem>
                  <SelectItem value="newsletter">Newsletter</SelectItem>
                  <SelectItem value="promotional">Promotional</SelectItem>
                  <SelectItem value="follow-up">Follow-up</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="content">Email Content</Label>
              <Textarea
                id="content"
                value={emailData.content}
                onChange={(e) => setEmailData({ ...emailData, content: e.target.value })}
                rows={8}
                placeholder="Enter your email content here..."
                required
              />
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="send_immediately"
                checked={emailData.send_immediately}
                onCheckedChange={(checked) => setEmailData({ ...emailData, send_immediately: !!checked })}
              />
              <Label htmlFor="send_immediately">Send immediately</Label>
            </div>
          </div>
          <div className="flex justify-end space-x-2 mt-6">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" className="bg-blue-600 hover:bg-blue-700">
              <Send className="h-4 w-4 mr-2" />
              Send Email
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
