import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { 
  Users, 
  Building, 
  Target, 
  CheckCircle, 
  Calendar,
  Mail,
  FileText,
  Plus, 
  Search, 
  Filter,
  Eye,
  Edit,
  Trash2,
  Phone,
  DollarSign,
  TrendingUp,
  Activity
} from 'lucide-react';
import { toast } from 'sonner';

interface Account {
  id: string;
  name: string;
  website?: string;
  industry?: string;
  employees?: number;
  annualRevenue?: number;
  billingAddress?: string;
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
  createdAt: string;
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
  assignedUser?: string;
  createdAt: string;
}

interface Opportunity {
  id: string;
  name: string;
  account?: string;
  amount: number;
  stage: string;
  probability: number;
  closeDate: string;
  assignedUser?: string;
  createdAt: string;
}

interface Task {
  id: string;
  name: string;
  status: string;
  priority: string;
  dateStart: string;
  dateEnd?: string;
  assignedUser?: string;
  parent?: string;
  parentType?: string;
}

const EspoCRMDashboard: React.FC = () => {
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(false);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [dashboardData, setDashboardData] = useState<any>({});
  const [searchTerm, setSearchTerm] = useState('');

  // API calls
  const fetchDashboardData = useCallback(async () => {
    try {
      const response = await fetch('/api/espocrm/dashboard');
      const data = await response.json();
      setDashboardData(data);
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
    }
  }, []);

  const fetchAccounts = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/espocrm/accounts');
      const data = await response.json();
      setAccounts(data.list || []);
    } catch (error) {
      console.error('Failed to fetch accounts:', error);
      toast.error('Failed to load accounts');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchContacts = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/espocrm/contacts');
      const data = await response.json();
      setContacts(data.list || []);
    } catch (error) {
      console.error('Failed to fetch contacts:', error);
      toast.error('Failed to load contacts');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchLeads = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/espocrm/leads');
      const data = await response.json();
      setLeads(data.list || []);
    } catch (error) {
      console.error('Failed to fetch leads:', error);
      toast.error('Failed to load leads');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchOpportunities = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/espocrm/opportunities');
      const data = await response.json();
      setOpportunities(data.list || []);
    } catch (error) {
      console.error('Failed to fetch opportunities:', error);
      toast.error('Failed to load opportunities');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchTasks = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/espocrm/tasks');
      const data = await response.json();
      setTasks(data.list || []);
    } catch (error) {
      console.error('Failed to fetch tasks:', error);
      toast.error('Failed to load tasks');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
    if (activeTab === 'accounts') fetchAccounts();
    if (activeTab === 'contacts') fetchContacts();
    if (activeTab === 'leads') fetchLeads();
    if (activeTab === 'opportunities') fetchOpportunities();
    if (activeTab === 'tasks') fetchTasks();
  }, [activeTab, fetchDashboardData, fetchAccounts, fetchContacts, fetchLeads, fetchOpportunities, fetchTasks]);

  const OverviewTab = () => (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Total Accounts</CardTitle>
          <Building className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{dashboardData.summary?.totalAccounts || 0}</div>
          <p className="text-xs text-muted-foreground">
            Active business accounts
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
            Individual contacts
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Open Opportunities</CardTitle>
          <Target className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{dashboardData.summary?.totalOpportunities || 0}</div>
          <p className="text-xs text-muted-foreground">
            Active sales opportunities
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Pending Tasks</CardTitle>
          <CheckCircle className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{dashboardData.summary?.totalTasks || 0}</div>
          <p className="text-xs text-muted-foreground">
            Tasks to complete
          </p>
        </CardContent>
      </Card>

      <Card className="col-span-full">
        <CardHeader>
          <CardTitle>Recent Activities</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {dashboardData.recentAccounts?.slice(0, 5).map((account: Account) => (
              <div key={account.id} className="flex items-center space-x-4">
                <Building className="h-4 w-4 text-muted-foreground" />
                <div className="flex-1">
                  <p className="text-sm font-medium">New account: {account.name}</p>
                  <p className="text-xs text-muted-foreground">{new Date(account.createdAt).toLocaleDateString()}</p>
                </div>
              </div>
            )) || <p className="text-muted-foreground">No recent activities</p>}
          </div>
        </CardContent>
      </Card>
    </div>
  );

  const AccountsTab = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div className="flex items-center space-x-2">
          <Input
            placeholder="Search accounts..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-64"
          />
          <Button variant="outline" size="icon">
            <Search className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon">
            <Filter className="h-4 w-4" />
          </Button>
        </div>
        <Button size="sm">
          <Plus className="h-4 w-4 mr-2" />
          Add Account
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b">
                <tr>
                  <th className="text-left p-4">Name</th>
                  <th className="text-left p-4">Website</th>
                  <th className="text-left p-4">Industry</th>
                  <th className="text-left p-4">Revenue</th>
                  <th className="text-left p-4">Assigned User</th>
                  <th className="text-left p-4">Created</th>
                  <th className="text-left p-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {accounts.filter(account => 
                  account.name.toLowerCase().includes(searchTerm.toLowerCase())
                ).map((account) => (
                  <tr key={account.id} className="border-b hover:bg-muted/50">
                    <td className="p-4 font-medium">{account.name}</td>
                    <td className="p-4">{account.website || '-'}</td>
                    <td className="p-4">{account.industry || '-'}</td>
                    <td className="p-4">
                      {account.annualRevenue ? `$${account.annualRevenue.toLocaleString()}` : '-'}
                    </td>
                    <td className="p-4">{account.assignedUser || '-'}</td>
                    <td className="p-4 text-sm text-muted-foreground">
                      {new Date(account.createdAt).toLocaleDateString()}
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
                          <Trash2 className="h-4 w-4" />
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
                  <th className="text-left p-4">Name</th>
                  <th className="text-left p-4">Email</th>
                  <th className="text-left p-4">Phone</th>
                  <th className="text-left p-4">Title</th>
                  <th className="text-left p-4">Account</th>
                  <th className="text-left p-4">Assigned User</th>
                  <th className="text-left p-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {contacts.filter(contact => 
                  contact.firstName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                  contact.lastName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                  contact.email.toLowerCase().includes(searchTerm.toLowerCase())
                ).map((contact) => (
                  <tr key={contact.id} className="border-b hover:bg-muted/50">
                    <td className="p-4">
                      <div>
                        <p className="font-medium">{contact.firstName} {contact.lastName}</p>
                      </div>
                    </td>
                    <td className="p-4">{contact.email}</td>
                    <td className="p-4">{contact.phone || '-'}</td>
                    <td className="p-4">{contact.title || '-'}</td>
                    <td className="p-4">{contact.account || '-'}</td>
                    <td className="p-4">{contact.assignedUser || '-'}</td>
                    <td className="p-4">
                      <div className="flex items-center space-x-2">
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

  const LeadsTab = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div className="flex items-center space-x-2">
          <Input
            placeholder="Search leads..."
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
          Add Lead
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {leads.map((lead) => (
          <Card key={lead.id}>
            <CardHeader>
              <div className="flex justify-between items-start">
                <div>
                  <CardTitle className="text-lg">{lead.firstName} {lead.lastName}</CardTitle>
                  <CardDescription>{lead.company}</CardDescription>
                </div>
                <Badge variant={lead.status === 'New' ? 'default' : 'secondary'}>
                  {lead.status}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <Mail className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">{lead.email}</span>
                </div>
                {lead.phone && (
                  <div className="flex items-center space-x-2">
                    <Phone className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">{lead.phone}</span>
                  </div>
                )}
                <div className="flex items-center space-x-2">
                  <Activity className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">{lead.source || 'Unknown source'}</span>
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
                  <Button size="sm">
                    Convert
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );

  const OpportunitiesTab = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div className="flex items-center space-x-2">
          <Input
            placeholder="Search opportunities..."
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
          Add Opportunity
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b">
                <tr>
                  <th className="text-left p-4">Name</th>
                  <th className="text-left p-4">Account</th>
                  <th className="text-left p-4">Amount</th>
                  <th className="text-left p-4">Stage</th>
                  <th className="text-left p-4">Probability</th>
                  <th className="text-left p-4">Close Date</th>
                  <th className="text-left p-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {opportunities.filter(opp => 
                  opp.name.toLowerCase().includes(searchTerm.toLowerCase())
                ).map((opportunity) => (
                  <tr key={opportunity.id} className="border-b hover:bg-muted/50">
                    <td className="p-4 font-medium">{opportunity.name}</td>
                    <td className="p-4">{opportunity.account || '-'}</td>
                    <td className="p-4">
                      <div className="flex items-center space-x-1">
                        <DollarSign className="h-4 w-4 text-muted-foreground" />
                        <span>{opportunity.amount.toLocaleString()}</span>
                      </div>
                    </td>
                    <td className="p-4">
                      <Badge variant="outline">{opportunity.stage}</Badge>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center space-x-2">
                        <Progress value={opportunity.probability} className="w-16" />
                        <span className="text-sm">{opportunity.probability}%</span>
                      </div>
                    </td>
                    <td className="p-4 text-sm">
                      {new Date(opportunity.closeDate).toLocaleDateString()}
                    </td>
                    <td className="p-4">
                      <div className="flex items-center space-x-2">
                        <Button variant="ghost" size="sm">
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="sm">
                          <Edit className="h-4 w-4" />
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

  const TasksTab = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div className="flex items-center space-x-2">
          <Input
            placeholder="Search tasks..."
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
          Add Task
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {tasks.map((task) => (
          <Card key={task.id}>
            <CardHeader>
              <div className="flex justify-between items-start">
                <CardTitle className="text-lg">{task.name}</CardTitle>
                <Badge variant={task.status === 'Completed' ? 'default' : 'secondary'}>
                  {task.status}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Priority</span>
                  <Badge variant={task.priority === 'High' ? 'destructive' : 'outline'}>
                    {task.priority}
                  </Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Start Date</span>
                  <span className="text-sm">{new Date(task.dateStart).toLocaleDateString()}</span>
                </div>
                {task.dateEnd && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">End Date</span>
                    <span className="text-sm">{new Date(task.dateEnd).toLocaleDateString()}</span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Assigned To</span>
                  <span className="text-sm">{task.assignedUser || 'Unassigned'}</span>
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
                  <Button size="sm" variant={task.status === 'Completed' ? 'outline' : 'default'}>
                    {task.status === 'Completed' ? 'Reopen' : 'Complete'}
                  </Button>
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
          <h1 className="text-3xl font-bold">EspoCRM Dashboard</h1>
          <p className="text-muted-foreground">Manage your customer relationships and sales pipeline</p>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-6">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="accounts">Accounts</TabsTrigger>
          <TabsTrigger value="contacts">Contacts</TabsTrigger>
          <TabsTrigger value="leads">Leads</TabsTrigger>
          <TabsTrigger value="opportunities">Opportunities</TabsTrigger>
          <TabsTrigger value="tasks">Tasks</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-6">
          <OverviewTab />
        </TabsContent>

        <TabsContent value="accounts" className="mt-6">
          <AccountsTab />
        </TabsContent>

        <TabsContent value="contacts" className="mt-6">
          <ContactsTab />
        </TabsContent>

        <TabsContent value="leads" className="mt-6">
          <LeadsTab />
        </TabsContent>

        <TabsContent value="opportunities" className="mt-6">
          <OpportunitiesTab />
        </TabsContent>

        <TabsContent value="tasks" className="mt-6">
          <TasksTab />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default EspoCRMDashboard;
