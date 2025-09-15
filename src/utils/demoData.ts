// Demo data for testing the unified FixiDesk platform
export interface DemoCustomer {
  id: string;
  name: string;
  email: string;
  phone: string;
  company: string;
  status: 'lead' | 'prospect' | 'customer' | 'churned';
  value: number;
  tier: 'basic' | 'premium' | 'enterprise';
  lastContact: string;
  nextAction: string;
  tags: string[];
  interactions: DemoInteraction[];
  campaigns: string[];
  aiScore: number;
}

export interface DemoInteraction {
  id: string;
  type: 'call' | 'email' | 'chat' | 'meeting' | 'note' | 'campaign';
  direction: 'inbound' | 'outbound';
  timestamp: string;
  title: string;
  description: string;
  outcome: string;
  duration?: number;
  agent: string;
  automated: boolean;
  sentiment?: 'positive' | 'neutral' | 'negative';
  nextAction?: {
    type: string;
    description: string;
    dueDate: string;
  };
}

export interface DemoCampaign {
  id: string;
  name: string;
  type: 'email' | 'sms' | 'call' | 'social';
  status: 'active' | 'paused' | 'completed' | 'draft';
  sent: number;
  opened: number;
  clicked: number;
  converted: number;
  startDate: string;
  endDate?: string;
  targetSegment: string;
  budget: number;
}

export interface DemoWorkflow {
  id: string;
  name: string;
  description: string;
  status: 'active' | 'paused' | 'draft';
  trigger: string;
  steps: number;
  executions: number;
  successRate: number;
  lastRun?: string;
}

// Demo customers with rich interaction history
export const demoCustomers: DemoCustomer[] = [
  {
    id: 'cust_001',
    name: 'John Smith',
    email: 'john.smith@acmecorp.com',
    phone: '+1-555-0123',
    company: 'Acme Corporation',
    status: 'prospect',
    value: 45000,
    tier: 'enterprise',
    lastContact: '2024-01-10T14:30:00Z',
    nextAction: 'Demo scheduled for Friday',
    tags: ['hot-lead', 'enterprise', 'decision-maker'],
    aiScore: 92,
    campaigns: ['enterprise-nurture', 'product-demo'],
    interactions: [
      {
        id: 'int_001',
        type: 'call',
        direction: 'outbound',
        timestamp: '2024-01-10T14:30:00Z',
        title: 'Discovery Call',
        description: 'Discussed current pain points with their existing CRM system. Company has 500+ employees and needs enterprise-grade solution.',
        outcome: 'Very interested - requested product demo',
        duration: 35,
        agent: 'Sarah Johnson',
        automated: false,
        sentiment: 'positive',
        nextAction: {
          type: 'meeting',
          description: 'Product demo with technical team',
          dueDate: '2024-01-12T15:00:00Z'
        }
      },
      {
        id: 'int_002',
        type: 'email',
        direction: 'outbound',
        timestamp: '2024-01-09T16:45:00Z',
        title: 'Follow-up Email',
        description: 'Sent enterprise pricing sheet and ROI calculator as requested.',
        outcome: 'Opened within 2 hours, downloaded ROI calculator',
        agent: 'Marketing Automation',
        automated: true,
        sentiment: 'positive'
      },
      {
        id: 'int_003',
        type: 'chat',
        direction: 'inbound',
        timestamp: '2024-01-08T11:20:00Z',
        title: 'Website Chat Inquiry',
        description: 'Asked about integration capabilities with Salesforce and custom API endpoints.',
        outcome: 'Provided technical documentation, scheduled call',
        agent: 'AI Assistant',
        automated: true,
        sentiment: 'neutral'
      }
    ]
  },
  {
    id: 'cust_002',
    name: 'Maria Garcia',
    email: 'maria@techstartup.io',
    phone: '+1-555-0456',
    company: 'TechStartup Inc',
    status: 'customer',
    value: 12000,
    tier: 'premium',
    lastContact: '2024-01-09T10:15:00Z',
    nextAction: 'Quarterly business review',
    tags: ['customer', 'satisfied', 'expansion-opportunity'],
    aiScore: 78,
    campaigns: ['customer-success', 'upsell-features'],
    interactions: [
      {
        id: 'int_004',
        type: 'chat',
        direction: 'inbound',
        timestamp: '2024-01-09T10:15:00Z',
        title: 'Support Question',
        description: 'Asked how to set up automated workflows for lead scoring.',
        outcome: 'Provided step-by-step guide, very satisfied',
        agent: 'AI Assistant',
        automated: true,
        sentiment: 'positive'
      },
      {
        id: 'int_005',
        type: 'email',
        direction: 'outbound',
        timestamp: '2024-01-05T09:00:00Z',
        title: 'Feature Update Notification',
        description: 'Informed about new AI chat capabilities and voice calling features.',
        outcome: 'Opened and clicked upgrade link',
        agent: 'Product Team',
        automated: true,
        sentiment: 'positive'
      }
    ]
  },
  {
    id: 'cust_003',
    name: 'David Chen',
    email: 'david.chen@globaltech.com',
    phone: '+1-555-0789',
    company: 'GlobalTech Solutions',
    status: 'lead',
    value: 0,
    tier: 'basic',
    lastContact: '2024-01-10T16:20:00Z',
    nextAction: 'Follow-up call needed',
    tags: ['new-lead', 'warm', 'referral'],
    aiScore: 65,
    campaigns: ['lead-nurture', 'demo-request'],
    interactions: [
      {
        id: 'int_006',
        type: 'campaign',
        direction: 'outbound',
        timestamp: '2024-01-10T16:20:00Z',
        title: 'Welcome Email Sequence',
        description: 'Automatically enrolled in 5-part welcome email series.',
        outcome: 'First email opened, clicked pricing link',
        agent: 'Marketing Automation',
        automated: true,
        sentiment: 'neutral'
      }
    ]
  },
  {
    id: 'cust_004',
    name: 'Lisa Thompson',
    email: 'lisa@retailplus.com',
    phone: '+1-555-0321',
    company: 'RetailPlus',
    status: 'churned',
    value: 8000,
    tier: 'basic',
    lastContact: '2024-01-05T14:00:00Z',
    nextAction: 'Win-back campaign',
    tags: ['churned', 'price-sensitive', 'win-back'],
    aiScore: 35,
    campaigns: ['win-back', 'retention'],
    interactions: [
      {
        id: 'int_007',
        type: 'call',
        direction: 'outbound',
        timestamp: '2024-01-05T14:00:00Z',
        title: 'Retention Call',
        description: 'Attempted to understand reasons for cancellation and offer retention incentives.',
        outcome: 'Price was main concern, offered 20% discount',
        duration: 15,
        agent: 'Mike Rodriguez',
        automated: false,
        sentiment: 'negative'
      }
    ]
  }
];

// Demo campaigns
export const demoCampaigns: DemoCampaign[] = [
  {
    id: 'camp_001',
    name: 'Q1 Product Launch',
    type: 'email',
    status: 'active',
    sent: 2500,
    opened: 875,
    clicked: 210,
    converted: 28,
    startDate: '2024-01-01T00:00:00Z',
    targetSegment: 'All prospects',
    budget: 5000
  },
  {
    id: 'camp_002',
    name: 'Enterprise Outreach',
    type: 'call',
    status: 'active',
    sent: 150,
    opened: 0,
    clicked: 0,
    converted: 12,
    startDate: '2024-01-05T00:00:00Z',
    targetSegment: 'Enterprise prospects',
    budget: 8000
  },
  {
    id: 'camp_003',
    name: 'Customer Success Check-in',
    type: 'email',
    status: 'active',
    sent: 450,
    opened: 380,
    clicked: 95,
    converted: 15,
    startDate: '2024-01-08T00:00:00Z',
    targetSegment: 'Existing customers',
    budget: 2000
  }
];

// Demo workflows
export const demoWorkflows: DemoWorkflow[] = [
  {
    id: 'wf_001',
    name: 'Lead Nurture Sequence',
    description: 'Automated 7-step email sequence for new leads',
    status: 'active',
    trigger: 'New lead created',
    steps: 7,
    executions: 156,
    successRate: 23.5,
    lastRun: '2024-01-10T16:30:00Z'
  },
  {
    id: 'wf_002',
    name: 'Customer Onboarding',
    description: 'Welcome sequence and setup assistance for new customers',
    status: 'active',
    trigger: 'Deal closed won',
    steps: 5,
    executions: 42,
    successRate: 89.3,
    lastRun: '2024-01-10T11:15:00Z'
  },
  {
    id: 'wf_003',
    name: 'Churn Prevention',
    description: 'Identify and re-engage at-risk customers',
    status: 'active',
    trigger: 'Low engagement score',
    steps: 4,
    executions: 28,
    successRate: 67.8,
    lastRun: '2024-01-09T14:45:00Z'
  }
];

// Demo notifications
export const demoNotifications = [
  {
    id: 'notif_001',
    type: 'call',
    priority: 'urgent',
    title: 'Missed Call from VIP Customer',
    message: 'John Smith (Acme Corp) called 5 minutes ago. No voicemail left.',
    timestamp: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
    read: false,
    actionRequired: true,
    source: 'Voice System',
    relatedEntity: {
      type: 'customer',
      id: 'cust_001',
      name: 'John Smith'
    },
    actions: [
      { label: 'Call Back', action: 'call_back', variant: 'default' },
      { label: 'Send SMS', action: 'send_sms', variant: 'outline' }
    ]
  },
  {
    id: 'notif_002',
    type: 'campaign',
    priority: 'high',
    title: 'Campaign Performance Alert',
    message: 'Enterprise Outreach campaign conversion rate dropped to 8%',
    timestamp: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
    read: false,
    actionRequired: true,
    source: 'Marketing Automation',
    actions: [
      { label: 'View Campaign', action: 'view_campaign', variant: 'default' },
      { label: 'Optimize', action: 'optimize_campaign', variant: 'outline' }
    ]
  }
];

// Demo analytics data
export const demoAnalytics = {
  overview: {
    totalCustomers: 2847,
    activeCalls: 3,
    unreadChats: 12,
    campaignsRunning: 8,
    todayRevenue: 15420,
    conversionRate: 12.8,
    customerSatisfaction: 4.7,
    avgResponseTime: 1.2
  },
  channelPerformance: {
    voice: { successRate: 87, volume: 145 },
    email: { openRate: 34, clickRate: 8.5 },
    chat: { resolutionRate: 92, avgTime: 3.2 },
    sms: { responseRate: 45, deliveryRate: 98 }
  },
  integrationHealth: {
    twilio: 'healthy',
    gemini: 'healthy',
    email: 'healthy',
    crm: 'healthy',
    overall: 'healthy'
  }
};

// Test scenarios for different user workflows
export const testScenarios = [
  {
    id: 'scenario_001',
    name: 'New Lead to Customer Journey',
    description: 'Complete workflow from lead capture to customer conversion',
    steps: [
      'Lead fills out website form',
      'Automatic lead scoring and segmentation',
      'Welcome email sequence triggered',
      'AI chat engagement on website',
      'Sales call scheduled automatically',
      'Demo conducted and follow-up',
      'Deal closed and onboarding initiated'
    ]
  },
  {
    id: 'scenario_002',
    name: 'Customer Support Escalation',
    description: 'AI chat escalation to human agent with full context',
    steps: [
      'Customer starts chat with complex question',
      'AI attempts resolution with knowledge base',
      'AI determines escalation needed',
      'Human agent receives full context',
      'Issue resolved with customer satisfaction'
    ]
  },
  {
    id: 'scenario_003',
    name: 'Cross-Channel Campaign',
    description: 'Multi-channel marketing campaign with voice follow-up',
    steps: [
      'Email campaign launched to prospects',
      'Email engagement tracked and scored',
      'High-engagement prospects tagged for calls',
      'Automated call scheduling',
      'Personalized calls with email context',
      'Outcomes tracked and campaigns optimized'
    ]
  }
];

export default {
  customers: demoCustomers,
  campaigns: demoCampaigns,
  workflows: demoWorkflows,
  notifications: demoNotifications,
  analytics: demoAnalytics,
  scenarios: testScenarios
};
