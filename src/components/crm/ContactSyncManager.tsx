import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { 
  Users, 
  RefreshCw, 
  CheckCircle2, 
  AlertTriangle,
  Sync,
  UserPlus,
  MessageSquare,
  Mail,
  Phone,
  Calendar,
  Search,
  Filter,
  ArrowUpDown
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { MarketingAPI } from '@/services/marketingApi';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface Contact {
  id: string;
  email: string;
  name: string;
  phone?: string;
  company?: string;
  lead_score: number;
  tags: string[];
  created_at: string;
  last_activity: string;
  source: 'chat' | 'marketing' | 'crm' | 'manual';
  sync_status: 'synced' | 'pending' | 'error';
  crm_id?: string;
  marketing_id?: string;
  chat_conversations: number;
}

interface SyncStats {
  total_contacts: number;
  synced_contacts: number;
  pending_sync: number;
  sync_errors: number;
  last_sync: string;
}

export function ContactSyncManager() {
  const { user } = useAuth();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [syncStats, setSyncStats] = useState<SyncStats>({
    total_contacts: 0,
    synced_contacts: 0,
    pending_sync: 0,
    sync_errors: 0,
    last_sync: ''
  });
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterSource, setFilterSource] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');

  useEffect(() => {
    if (user) {
      loadContacts();
      loadSyncStats();
      setupRealtimeSubscription();
    }
  }, [user]);

  const loadContacts = async () => {
    setLoading(true);
    try {
      // Load contacts from Supabase (chat contacts)
      const { data: chatContacts, error: chatError } = await supabase
        .from('contacts')
        .select(`
          *,
          conversations:conversations(count)
        `)
        .eq('user_id', user?.id);

      if (chatError) throw chatError;

      // Load contacts from Marketing API
      const marketingContacts = await MarketingAPI.getContacts();

      // Merge and deduplicate contacts
      const mergedContacts = mergeContacts(chatContacts || [], marketingContacts);
      setContacts(mergedContacts);

    } catch (error) {
      console.error('Error loading contacts:', error);
      toast.error('Failed to load contacts');
    } finally {
      setLoading(false);
    }
  };

  const loadSyncStats = async () => {
    try {
      const { data, error } = await supabase
        .from('sync_stats')
        .select('*')
        .eq('user_id', user?.id)
        .eq('type', 'contacts')
        .single();

      if (error && error.code !== 'PGRST116') throw error;

      if (data) {
        setSyncStats(data.stats);
      }
    } catch (error) {
      console.error('Error loading sync stats:', error);
    }
  };

  const mergeContacts = (chatContacts: any[], marketingContacts: any[]): Contact[] => {
    const contactMap = new Map<string, Contact>();

    // Process chat contacts
    chatContacts.forEach(contact => {
      contactMap.set(contact.email, {
        id: contact.id,
        email: contact.email,
        name: contact.name,
        phone: contact.phone,
        company: contact.company,
        lead_score: contact.lead_score || 0,
        tags: contact.tags || [],
        created_at: contact.created_at,
        last_activity: contact.last_activity || contact.created_at,
        source: 'chat',
        sync_status: contact.marketing_id ? 'synced' : 'pending',
        crm_id: contact.crm_id,
        marketing_id: contact.marketing_id,
        chat_conversations: contact.conversations?.length || 0
      });
    });

    // Process marketing contacts
    marketingContacts.forEach(contact => {
      const existing = contactMap.get(contact.email);
      if (existing) {
        // Merge data
        existing.marketing_id = contact.id;
        existing.lead_score = Math.max(existing.lead_score, contact.lead_score || 0);
        existing.tags = [...new Set([...existing.tags, ...(contact.tags || [])])];
        existing.sync_status = 'synced';
        if (contact.last_activity > existing.last_activity) {
          existing.last_activity = contact.last_activity;
        }
      } else {
        // Add as marketing-only contact
        contactMap.set(contact.email, {
          id: contact.id,
          email: contact.email,
          name: contact.name,
          phone: contact.phone,
          company: contact.company,
          lead_score: contact.lead_score || 0,
          tags: contact.tags || [],
          created_at: contact.created_at,
          last_activity: contact.last_activity || contact.created_at,
          source: 'marketing',
          sync_status: 'synced',
          marketing_id: contact.id,
          chat_conversations: 0
        });
      }
    });

    return Array.from(contactMap.values());
  };

  const setupRealtimeSubscription = () => {
    const channel = supabase
      .channel('contact-sync')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'contacts' },
        () => loadContacts()
      )
      .subscribe();

    return () => supabase.removeChannel(channel);
  };

  const syncAllContacts = async () => {
    setSyncing(true);
    try {
      let syncedCount = 0;
      let errorCount = 0;

      for (const contact of contacts) {
        try {
          if (contact.sync_status === 'pending' || contact.sync_status === 'error') {
            await syncContact(contact);
            syncedCount++;
          }
        } catch (error) {
          console.error(`Error syncing contact ${contact.email}:`, error);
          errorCount++;
        }
      }

      // Update sync stats
      const newStats = {
        total_contacts: contacts.length,
        synced_contacts: contacts.filter(c => c.sync_status === 'synced').length + syncedCount,
        pending_sync: Math.max(0, contacts.filter(c => c.sync_status === 'pending').length - syncedCount),
        sync_errors: errorCount,
        last_sync: new Date().toISOString()
      };

      await supabase
        .from('sync_stats')
        .upsert([{
          user_id: user?.id,
          type: 'contacts',
          stats: newStats
        }]);

      setSyncStats(newStats);
      loadContacts();

      toast.success(`Synced ${syncedCount} contacts successfully`);
      if (errorCount > 0) {
        toast.warning(`${errorCount} contacts failed to sync`);
      }

    } catch (error) {
      console.error('Error during bulk sync:', error);
      toast.error('Failed to sync contacts');
    } finally {
      setSyncing(false);
    }
  };

  const syncContact = async (contact: Contact) => {
    try {
      // Sync to marketing system if not already synced
      if (!contact.marketing_id) {
        const marketingContact = await MarketingAPI.createContact({
          email: contact.email,
          name: contact.name,
          phone: contact.phone,
          company: contact.company,
          lead_score: contact.lead_score,
          tags: contact.tags,
          source: 'chat'
        });

        // Update local contact with marketing ID
        await supabase
          .from('contacts')
          .update({ 
            marketing_id: marketingContact.id,
            sync_status: 'synced'
          })
          .eq('id', contact.id);
      }

      // Sync chat conversations to marketing system
      if (contact.chat_conversations > 0) {
        const { data: conversations } = await supabase
          .from('conversations')
          .select('*')
          .eq('contact_id', contact.id);

        for (const conversation of conversations || []) {
          await MarketingAPI.trackEvent(contact.marketing_id || contact.id, 'chat_conversation', {
            conversation_id: conversation.id,
            messages_count: conversation.messages_count,
            status: conversation.status,
            created_at: conversation.created_at
          });
        }
      }

    } catch (error) {
      // Mark contact as sync error
      await supabase
        .from('contacts')
        .update({ sync_status: 'error' })
        .eq('id', contact.id);
      
      throw error;
    }
  };

  const createContactFromChat = async (conversationId: string) => {
    try {
      const { data: conversation } = await supabase
        .from('conversations')
        .select('*')
        .eq('id', conversationId)
        .single();

      if (!conversation || conversation.contact_id) return;

      // Extract contact info from conversation metadata
      const contactData = {
        email: conversation.visitor_email,
        name: conversation.visitor_name || 'Chat Visitor',
        phone: conversation.visitor_phone,
        user_id: user?.id,
        source: 'chat',
        lead_score: 10, // Initial score for chat engagement
        tags: ['chat-visitor'],
        sync_status: 'pending'
      };

      const { data: contact, error } = await supabase
        .from('contacts')
        .insert([contactData])
        .select()
        .single();

      if (error) throw error;

      // Update conversation with contact ID
      await supabase
        .from('conversations')
        .update({ contact_id: contact.id })
        .eq('id', conversationId);

      // Trigger sync
      await syncContact(contact);
      loadContacts();

      toast.success('Contact created and synced successfully');

    } catch (error) {
      console.error('Error creating contact from chat:', error);
      toast.error('Failed to create contact');
    }
  };

  const filteredContacts = contacts.filter(contact => {
    const matchesSearch = contact.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         contact.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         contact.company?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesSource = filterSource === 'all' || contact.source === filterSource;
    const matchesStatus = filterStatus === 'all' || contact.sync_status === filterStatus;

    return matchesSearch && matchesSource && matchesStatus;
  });

  const getSyncStatusColor = (status: string) => {
    const colors = {
      synced: 'bg-green-100 text-green-800',
      pending: 'bg-yellow-100 text-yellow-800',
      error: 'bg-red-100 text-red-800'
    };
    return colors[status as keyof typeof colors] || colors.pending;
  };

  const getSourceIcon = (source: string) => {
    const icons = {
      chat: MessageSquare,
      marketing: Mail,
      crm: Users,
      manual: UserPlus
    };
    const Icon = icons[source as keyof typeof icons] || Users;
    return <Icon className="h-4 w-4" />;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Contact Sync Manager</h2>
          <p className="text-muted-foreground">
            Synchronize contacts across chat, CRM, and marketing systems
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={loadContacts} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button onClick={syncAllContacts} disabled={syncing}>
            <Sync className={`h-4 w-4 mr-2 ${syncing ? 'animate-spin' : ''}`} />
            Sync All
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Contacts</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{syncStats.total_contacts}</div>
            <p className="text-xs text-muted-foreground">
              Across all systems
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Synced</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{syncStats.synced_contacts}</div>
            <p className="text-xs text-muted-foreground">
              Successfully synced
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending</CardTitle>
            <RefreshCw className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">{syncStats.pending_sync}</div>
            <p className="text-xs text-muted-foreground">
              Awaiting sync
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Errors</CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{syncStats.sync_errors}</div>
            <p className="text-xs text-muted-foreground">
              Sync failures
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Contacts</CardTitle>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search contacts..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-8 w-64"
                />
              </div>
              <select
                value={filterSource}
                onChange={(e) => setFilterSource(e.target.value)}
                className="px-3 py-2 border rounded-md text-sm"
              >
                <option value="all">All Sources</option>
                <option value="chat">Chat</option>
                <option value="marketing">Marketing</option>
                <option value="crm">CRM</option>
                <option value="manual">Manual</option>
              </select>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="px-3 py-2 border rounded-md text-sm"
              >
                <option value="all">All Status</option>
                <option value="synced">Synced</option>
                <option value="pending">Pending</option>
                <option value="error">Error</option>
              </select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {filteredContacts.map((contact) => (
              <div key={contact.id} className="flex items-center justify-between p-4 border rounded-lg">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
                    <span className="text-white font-medium">
                      {contact.name.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div>
                    <div className="font-medium">{contact.name}</div>
                    <div className="text-sm text-muted-foreground">{contact.email}</div>
                    {contact.company && (
                      <div className="text-sm text-muted-foreground">{contact.company}</div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <div className="flex items-center gap-2">
                      {getSourceIcon(contact.source)}
                      <span className="text-sm capitalize">{contact.source}</span>
                    </div>
                    <div className="text-sm text-muted-foreground">
                      Score: {contact.lead_score}
                    </div>
                  </div>

                  <div className="text-center">
                    <div className="text-sm font-medium">{contact.chat_conversations}</div>
                    <div className="text-xs text-muted-foreground">Chats</div>
                  </div>

                  <Badge className={getSyncStatusColor(contact.sync_status)}>
                    {contact.sync_status}
                  </Badge>

                  {contact.sync_status === 'pending' && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => syncContact(contact)}
                    >
                      <Sync className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

