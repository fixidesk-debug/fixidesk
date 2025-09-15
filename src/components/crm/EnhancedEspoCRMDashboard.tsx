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
import { 
  Building, 
  Users, 
  Target, 
  Plus, 
  Edit, 
  Trash2, 
  Eye, 
  Mail, 
  Phone,
  Calendar,
  DollarSign,
  FileText
} from 'lucide-react';
import { toast } from 'sonner';

interface Account {
  id: string;
  name: string;
  website?: string;
  industry?: string;
  employees?: number;
  annualRevenue?: number;
  assignedUser?: string;
  createdAt: string;
}

interface Contact {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  title?: string;
  account?: string;
  assignedUser?: string;
}

interface Lead {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  company?: string;
  status: string;
  source?: string;
}

interface Opportunity {
  id: string;
  name: string;
  account?: string;
  amount: number;
  stage: string;
  probability: number;
  closeDate: string;
}

const EnhancedEspoCRMDashboard: React.FC = () => {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<any>(null);
  const [formData, setFormData] = useState<any>({});
  const [dialogOpen, setDialogOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('accounts');

  // Fetch data functions
  const fetchAccounts = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/espocrm/accounts');
      const data = await response.json();
      setAccounts(data.list || []);
    } catch (error) {
      toast.error('Failed to load accounts');
    } finally {
      setLoading(false);
    }
  };

  const fetchContacts = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/espocrm/contacts');
      const data = await response.json();
      setContacts(data.list || []);
    } catch (error) {
      toast.error('Failed to load contacts');
    } finally {
      setLoading(false);
    }
  };

  const fetchLeads = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/espocrm/leads');
      const data = await response.json();
      setLeads(data.list || []);
    } catch (error) {
      toast.error('Failed to load leads');
    } finally {
      setLoading(false);
    }
  };

  const fetchOpportunities = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/espocrm/opportunities');
      const data = await response.json();
      setOpportunities(data.list || []);
    } catch (error) {
      toast.error('Failed to load opportunities');
    } finally {
      setLoading(false);
    }
  };

  // CRUD operations
  const createRecord = async (type: string, data: any) => {
    try {
      const response = await fetch(`/api/espocrm/${type}`, {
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
      const response = await fetch(`/api/espocrm/${type}/${id}`, {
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
      const response = await fetch(`/api/espocrm/${type}/${id}`, {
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

  const refreshData = useCallback(() => {
    switch (activeTab) {
      case 'accounts': fetchAccounts(); break;
      case 'contacts': fetchContacts(); break;
      case 'leads': fetchLeads(); break;
      case 'opportunities': fetchOpportunities(); break;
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

  const AccountForm = () => (
    <div className="space-y-4">
      <div>
        <Label htmlFor="name">Account Name *</Label>
        <Input
          id="name"
          value={formData.name || ''}
          onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
          placeholder="Enter account name"
        />
      </div>
      <div>
        <Label htmlFor="website">Website</Label>
        <Input
          id="website"
          value={formData.website || ''}
          onChange={(e) => setFormData(prev => ({ ...prev, website: e.target.value }))}
          placeholder="https://example.com"
        />
      </div>
      <div>
        <Label htmlFor="industry">Industry</Label>
        <Select value={formData.industry || ''} onValueChange={(value) => setFormData(prev => ({ ...prev, industry: value }))}>
          <SelectTrigger>
            <SelectValue placeholder="Select industry" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="technology">Technology</SelectItem>
            <SelectItem value="finance">Finance</SelectItem>
            <SelectItem value="healthcare">Healthcare</SelectItem>
            <SelectItem value="retail">Retail</SelectItem>
            <SelectItem value="manufacturing">Manufacturing</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label htmlFor="employees">Number of Employees</Label>
        <Input
          id="employees"
          type="number"
          value={formData.employees || ''}
          onChange={(e) => setFormData(prev => ({ ...prev, employees: parseInt(e.target.value) }))}
        />
      </div>
      <div>
        <Label htmlFor="annualRevenue">Annual Revenue</Label>
        <Input
          id="annualRevenue"
          type="number"
          value={formData.annualRevenue || ''}
          onChange={(e) => setFormData(prev => ({ ...prev, annualRevenue: parseInt(e.target.value) }))}
        />
      </div>
    </div>
  );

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
        <Label htmlFor="title">Job Title</Label>
        <Input
          id="title"
          value={formData.title || ''}
          onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
        />
      </div>
    </div>
  );

  const LeadForm = () => (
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
        <Label htmlFor="company">Company</Label>
        <Input
          id="company"
          value={formData.company || ''}
          onChange={(e) => setFormData(prev => ({ ...prev, company: e.target.value }))}
        />
      </div>
      <div>
        <Label htmlFor="status">Status</Label>
        <Select value={formData.status || ''} onValueChange={(value) => setFormData(prev => ({ ...prev, status: value }))}>
          <SelectTrigger>
            <SelectValue placeholder="Select status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="New">New</SelectItem>
            <SelectItem value="Assigned">Assigned</SelectItem>
            <SelectItem value="In Process">In Process</SelectItem>
            <SelectItem value="Converted">Converted</SelectItem>
            <SelectItem value="Dead">Dead</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );

  const OpportunityForm = () => (
    <div className="space-y-4">
      <div>
        <Label htmlFor="name">Opportunity Name *</Label>
        <Input
          id="name"
          value={formData.name || ''}
          onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
        />
      </div>
      <div>
        <Label htmlFor="amount">Amount *</Label>
        <Input
          id="amount"
          type="number"
          value={formData.amount || ''}
          onChange={(e) => setFormData(prev => ({ ...prev, amount: parseFloat(e.target.value) }))}
        />
      </div>
      <div>
        <Label htmlFor="stage">Stage</Label>
        <Select value={formData.stage || ''} onValueChange={(value) => setFormData(prev => ({ ...prev, stage: value }))}>
          <SelectTrigger>
            <SelectValue placeholder="Select stage" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="Prospecting">Prospecting</SelectItem>
            <SelectItem value="Qualification">Qualification</SelectItem>
            <SelectItem value="Proposal">Proposal</SelectItem>
            <SelectItem value="Negotiation">Negotiation</SelectItem>
            <SelectItem value="Closed Won">Closed Won</SelectItem>
            <SelectItem value="Closed Lost">Closed Lost</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label htmlFor="probability">Probability (%)</Label>
        <Input
          id="probability"
          type="number"
          min="0"
          max="100"
          value={formData.probability || ''}
          onChange={(e) => setFormData(prev => ({ ...prev, probability: parseInt(e.target.value) }))}
        />
      </div>
      <div>
        <Label htmlFor="closeDate">Close Date</Label>
        <Input
          id="closeDate"
          type="date"
          value={formData.closeDate || ''}
          onChange={(e) => setFormData(prev => ({ ...prev, closeDate: e.target.value }))}
        />
      </div>
    </div>
  );

  const renderForm = () => {
    switch (activeTab) {
      case 'accounts': return <AccountForm />;
      case 'contacts': return <ContactForm />;
      case 'leads': return <LeadForm />;
      case 'opportunities': return <OpportunityForm />;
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
          <h1 className="text-3xl font-bold">EspoCRM Management</h1>
          <p className="text-muted-foreground">Manage your CRM data and relationships</p>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList>
          <TabsTrigger value="accounts">Accounts</TabsTrigger>
          <TabsTrigger value="contacts">Contacts</TabsTrigger>
          <TabsTrigger value="leads">Leads</TabsTrigger>
          <TabsTrigger value="opportunities">Opportunities</TabsTrigger>
        </TabsList>

        <TabsContent value="accounts">
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <Input placeholder="Search accounts..." className="w-64" />
              <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogTrigger asChild>
                  <Button onClick={() => openCreateDialog('accounts')}>
                    <Plus className="h-4 w-4 mr-2" />
                    Add Account
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>
                      {selectedRecord ? 'Edit Account' : 'Create Account'}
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
              {accounts.map((account) => (
                <Card key={account.id}>
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      <span>{account.name}</span>
                      <div className="flex space-x-2">
                        <Button variant="ghost" size="sm" onClick={() => openEditDialog(account)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => deleteRecord('accounts', account.id)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {account.website && (
                        <p className="text-sm text-muted-foreground">{account.website}</p>
                      )}
                      {account.industry && (
                        <p className="text-sm">Industry: {account.industry}</p>
                      )}
                      {account.annualRevenue && (
                        <p className="text-sm">Revenue: ${account.annualRevenue.toLocaleString()}</p>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="contacts">
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <Input placeholder="Search contacts..." className="w-64" />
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
                      {contact.phone && (
                        <p className="text-sm">{contact.phone}</p>
                      )}
                      {contact.title && (
                        <p className="text-sm">Title: {contact.title}</p>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="leads">
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <Input placeholder="Search leads..." className="w-64" />
              <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogTrigger asChild>
                  <Button onClick={() => openCreateDialog('leads')}>
                    <Plus className="h-4 w-4 mr-2" />
                    Add Lead
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>
                      {selectedRecord ? 'Edit Lead' : 'Create Lead'}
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
              {leads.map((lead) => (
                <Card key={lead.id}>
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      <span>{lead.firstName} {lead.lastName}</span>
                      <Badge variant={lead.status === 'New' ? 'default' : 'secondary'}>
                        {lead.status}
                      </Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      <p className="text-sm text-muted-foreground">{lead.email}</p>
                      {lead.company && (
                        <p className="text-sm">Company: {lead.company}</p>
                      )}
                      {lead.source && (
                        <p className="text-sm">Source: {lead.source}</p>
                      )}
                      <div className="flex space-x-2 pt-2">
                        <Button variant="ghost" size="sm" onClick={() => openEditDialog(lead)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => deleteRecord('leads', lead.id)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                        <Button size="sm">Convert</Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="opportunities">
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <Input placeholder="Search opportunities..." className="w-64" />
              <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogTrigger asChild>
                  <Button onClick={() => openCreateDialog('opportunities')}>
                    <Plus className="h-4 w-4 mr-2" />
                    Add Opportunity
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>
                      {selectedRecord ? 'Edit Opportunity' : 'Create Opportunity'}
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
              {opportunities.map((opportunity) => (
                <Card key={opportunity.id}>
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      <span>{opportunity.name}</span>
                      <Badge variant="outline">{opportunity.stage}</Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      <p className="text-lg font-semibold">${opportunity.amount.toLocaleString()}</p>
                      <p className="text-sm">Probability: {opportunity.probability}%</p>
                      <p className="text-sm">Close Date: {new Date(opportunity.closeDate).toLocaleDateString()}</p>
                      <div className="flex space-x-2 pt-2">
                        <Button variant="ghost" size="sm" onClick={() => openEditDialog(opportunity)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => deleteRecord('opportunities', opportunity.id)}>
                          <Trash2 className="h-4 w-4" />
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

export default EnhancedEspoCRMDashboard;
