import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  CreditCard, 
  TrendingUp, 
  Users, 
  Zap, 
  AlertTriangle, 
  CheckCircle,
  Clock,
  BarChart3
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { toast } from '@/hooks/use-toast';

interface UsageSummary {
  subscription: {
    plan: string;
    status: string;
    period_end: string;
  };
  usage: {
    api_calls?: number;
    tickets_created?: number;
    ai_requests?: number;
    storage_usage?: number;
  };
  limits: {
    api_calls_per_month?: number;
    tickets_per_month?: number;
    users?: number;
    storage_gb?: number;
  };
  period: {
    start: string;
    end: string;
  };
}

interface SubscriptionPlan {
  id: string;
  name: string;
  display_name: string;
  description: string;
  price_monthly: number;
  price_yearly: number;
  features: Record<string, boolean>;
  limits: Record<string, number>;
}

export default function BillingDashboard() {
  const [usageSummary, setUsageSummary] = useState<UsageSummary | null>(null);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [upgrading, setUpgrading] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<string>('');

  useEffect(() => {
    fetchUsageData();
    fetchPlans();
  }, []);

  const fetchUsageData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const response = await fetch('/api/billing/usage', {
        headers: {
          'Authorization': `Bearer ${user.access_token}`,
          'x-customer-id': user.id
        }
      });

      if (response.ok) {
        const data = await response.json();
        setUsageSummary(data);
      }
    } catch (error) {
      console.error('Failed to fetch usage data:', error);
      toast({
        title: 'Error',
        description: 'Failed to load usage data',
        variant: 'destructive'
      });
    }
  };

  const fetchPlans = async () => {
    try {
      const response = await fetch('/api/billing/plans');
      if (response.ok) {
        const data = await response.json();
        setPlans(data);
      }
    } catch (error) {
      console.error('Failed to fetch plans:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleUpgrade = async (planId: string) => {
    setUpgrading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const response = await fetch('/api/billing/subscribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${user.access_token}`
        },
        body: JSON.stringify({
          customer_id: user.id,
          plan_id: planId,
          billing_cycle: 'monthly'
        })
      });

      if (response.ok) {
        toast({
          title: 'Success',
          description: 'Subscription updated successfully'
        });
        fetchUsageData();
      } else {
        throw new Error('Failed to update subscription');
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to update subscription',
        variant: 'destructive'
      });
    } finally {
      setUpgrading(false);
    }
  };

  const getUsagePercentage = (used: number, limit: number) => {
    if (limit === -1) return 0; // Unlimited
    return Math.min((used / limit) * 100, 100);
  };

  const getUsageColor = (percentage: number) => {
    if (percentage >= 90) return 'text-red-600';
    if (percentage >= 75) return 'text-yellow-600';
    return 'text-green-600';
  };

  const formatNumber = (num: number) => {
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
    return num.toString();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Billing & Usage</h1>
          <p className="text-gray-600">Manage your subscription and monitor usage</p>
        </div>
        {usageSummary?.subscription && (
          <Badge 
            variant={usageSummary.subscription.status === 'active' ? 'default' : 'destructive'}
            className="text-sm px-3 py-1"
          >
            {usageSummary.subscription.status.toUpperCase()}
          </Badge>
        )}
      </div>

      {/* Current Subscription */}
      {usageSummary?.subscription && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5" />
              Current Subscription
            </CardTitle>
            <CardDescription>
              Your current plan and billing information
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <p className="text-sm text-gray-600">Plan</p>
                <p className="text-lg font-semibold capitalize">
                  {usageSummary.subscription.plan}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Status</p>
                <div className="flex items-center gap-2">
                  {usageSummary.subscription.status === 'active' ? (
                    <CheckCircle className="h-4 w-4 text-green-600" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-red-600" />
                  )}
                  <span className="capitalize">{usageSummary.subscription.status}</span>
                </div>
              </div>
              <div>
                <p className="text-sm text-gray-600">Next Billing</p>
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4" />
                  <span>{new Date(usageSummary.subscription.period_end).toLocaleDateString()}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="usage" className="space-y-4">
        <TabsList>
          <TabsTrigger value="usage">Usage Overview</TabsTrigger>
          <TabsTrigger value="plans">Available Plans</TabsTrigger>
        </TabsList>

        <TabsContent value="usage" className="space-y-4">
          {/* Usage Metrics */}
          {usageSummary && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* API Calls */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <Zap className="h-4 w-4" />
                    API Calls
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-2xl font-bold">
                        {formatNumber(usageSummary.usage.api_calls || 0)}
                      </span>
                      <span className="text-sm text-gray-600">
                        {usageSummary.limits.api_calls_per_month === -1 
                          ? '∞' 
                          : `/ ${formatNumber(usageSummary.limits.api_calls_per_month || 0)}`
                        }
                      </span>
                    </div>
                    {usageSummary.limits.api_calls_per_month !== -1 && (
                      <Progress 
                        value={getUsagePercentage(
                          usageSummary.usage.api_calls || 0, 
                          usageSummary.limits.api_calls_per_month || 0
                        )}
                        className="h-2"
                      />
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Tickets */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <BarChart3 className="h-4 w-4" />
                    Tickets Created
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-2xl font-bold">
                        {formatNumber(usageSummary.usage.tickets_created || 0)}
                      </span>
                      <span className="text-sm text-gray-600">
                        {usageSummary.limits.tickets_per_month === -1 
                          ? '∞' 
                          : `/ ${formatNumber(usageSummary.limits.tickets_per_month || 0)}`
                        }
                      </span>
                    </div>
                    {usageSummary.limits.tickets_per_month !== -1 && (
                      <Progress 
                        value={getUsagePercentage(
                          usageSummary.usage.tickets_created || 0, 
                          usageSummary.limits.tickets_per_month || 0
                        )}
                        className="h-2"
                      />
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* AI Requests */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <TrendingUp className="h-4 w-4" />
                    AI Requests
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-2xl font-bold">
                        {formatNumber(usageSummary.usage.ai_requests || 0)}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Storage */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <Users className="h-4 w-4" />
                    Storage Used
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-2xl font-bold">
                        {((usageSummary.usage.storage_usage || 0) / (1024 * 1024 * 1024)).toFixed(1)} GB
                      </span>
                      <span className="text-sm text-gray-600">
                        / {usageSummary.limits.storage_gb || 0} GB
                      </span>
                    </div>
                    <Progress 
                      value={getUsagePercentage(
                        (usageSummary.usage.storage_usage || 0) / (1024 * 1024 * 1024), 
                        usageSummary.limits.storage_gb || 0
                      )}
                      className="h-2"
                    />
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Usage Alerts */}
          {usageSummary && (
            <div className="space-y-2">
              {Object.entries(usageSummary.usage).map(([metric, usage]) => {
                const limit = usageSummary.limits[metric.replace('_per_month', '') + '_per_month'] || 
                             usageSummary.limits[metric];
                if (!limit || limit === -1) return null;
                
                const percentage = getUsagePercentage(usage, limit);
                if (percentage < 75) return null;

                return (
                  <Alert key={metric} variant={percentage >= 90 ? 'destructive' : 'default'}>
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>
                      You've used {percentage.toFixed(0)}% of your {metric.replace('_', ' ')} limit. 
                      {percentage >= 90 && ' Consider upgrading your plan.'}
                    </AlertDescription>
                  </Alert>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="plans" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {plans.map((plan) => (
              <Card key={plan.id} className="relative">
                <CardHeader>
                  <CardTitle className="flex justify-between items-center">
                    <span>{plan.display_name}</span>
                    {usageSummary?.subscription.plan === plan.name && (
                      <Badge variant="default">Current</Badge>
                    )}
                  </CardTitle>
                  <CardDescription>{plan.description}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="text-center">
                    <div className="text-3xl font-bold">${plan.price_monthly}</div>
                    <div className="text-sm text-gray-600">per month</div>
                  </div>

                  <div className="space-y-2">
                    <h4 className="font-semibold">Features:</h4>
                    <ul className="space-y-1 text-sm">
                      {Object.entries(plan.features).map(([feature, enabled]) => (
                        enabled && (
                          <li key={feature} className="flex items-center gap-2">
                            <CheckCircle className="h-3 w-3 text-green-600" />
                            {feature.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}
                          </li>
                        )
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-2">
                    <h4 className="font-semibold">Limits:</h4>
                    <ul className="space-y-1 text-sm">
                      {Object.entries(plan.limits).map(([limit, value]) => (
                        <li key={limit} className="flex justify-between">
                          <span>{limit.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}:</span>
                          <span className="font-medium">
                            {value === -1 ? 'Unlimited' : formatNumber(value)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {usageSummary?.subscription.plan !== plan.name && (
                    <Button 
                      className="w-full" 
                      onClick={() => handleUpgrade(plan.id)}
                      disabled={upgrading}
                    >
                      {upgrading ? 'Upgrading...' : 'Upgrade to this plan'}
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
