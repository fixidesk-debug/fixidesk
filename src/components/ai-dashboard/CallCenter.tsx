import React, { useState, useEffect } from 'react';
import { Phone, PhoneCall, PhoneOff, Users, Clock, TrendingUp, AlertTriangle } from 'lucide-react';

interface CallMetrics {
  totalCalls: number;
  activeCalls: number;
  avgDuration: number;
  resolutionRate: number;
  escalationRate: number;
  callbackRate: number;
}

interface ActiveCall {
  callId: string;
  customerName?: string;
  customerPhone: string;
  duration: number;
  status: 'ringing' | 'active' | 'on_hold' | 'transferring';
  escalationScore: number;
  satisfactionScore: number;
  agent?: string;
}

const CallCenter: React.FC = () => {
  const [metrics, setMetrics] = useState<CallMetrics>({
    totalCalls: 0,
    activeCalls: 0,
    avgDuration: 0,
    resolutionRate: 0,
    escalationRate: 0,
    callbackRate: 0
  });
  
  const [activeCalls, setActiveCalls] = useState<ActiveCall[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchCallMetrics();
    fetchActiveCalls();
    
    // Set up real-time updates
    const interval = setInterval(() => {
      fetchActiveCalls();
    }, 5000);

    return () => clearInterval(interval);
  }, []);

  const fetchCallMetrics = async () => {
    try {
      const response = await fetch('/api/calls/analytics/current-tenant');
      const data = await response.json();
      setMetrics(data);
    } catch (error) {
      console.error('Error fetching call metrics:', error);
    }
  };

  const fetchActiveCalls = async () => {
    try {
      const response = await fetch('/api/calls/active');
      const data = await response.json();
      
      const formattedCalls = data.twilio.calls.map((call: any) => ({
        callId: call.callId,
        customerName: call.customerData?.name,
        customerPhone: call.phoneNumber,
        duration: Date.now() - call.startTime,
        status: call.status,
        escalationScore: call.escalationScore || 0,
        satisfactionScore: call.satisfactionScore || 5,
        agent: call.assignedAgent?.name
      }));
      
      setActiveCalls(formattedCalls);
      setIsLoading(false);
    } catch (error) {
      console.error('Error fetching active calls:', error);
      setIsLoading(false);
    }
  };

  const makeOutboundCall = async (customerPhone: string, customerId?: string) => {
    try {
      const response = await fetch('/api/calls/outbound', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tenantId: 'current-tenant', // Replace with actual tenant ID
          customerPhone,
          customerId,
          purpose: 'follow_up'
        })
      });
      
      const result = await response.json();
      if (result.success) {
        alert('Outbound call initiated successfully!');
        fetchActiveCalls();
      } else {
        alert('Failed to initiate call: ' + result.error);
      }
    } catch (error) {
      console.error('Error making outbound call:', error);
      alert('Error making outbound call');
    }
  };

  const escalateCall = async (callId: string) => {
    try {
      const response = await fetch(`/api/calls/${callId}/escalate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          reason: 'Manual escalation by supervisor'
        })
      });
      
      const result = await response.json();
      if (result.transferred) {
        alert(`Call escalated to ${result.agent?.name || 'available agent'}`);
        fetchActiveCalls();
      } else {
        alert('No agents available for escalation');
      }
    } catch (error) {
      console.error('Error escalating call:', error);
    }
  };

  const endCall = async (callId: string) => {
    try {
      const response = await fetch(`/api/calls/${callId}/end`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          reason: 'Manual termination'
        })
      });
      
      const result = await response.json();
      if (result.success) {
        fetchActiveCalls();
      }
    } catch (error) {
      console.error('Error ending call:', error);
    }
  };

  const formatDuration = (ms: number) => {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'ringing': return 'text-yellow-600';
      case 'active': return 'text-green-600';
      case 'on_hold': return 'text-blue-600';
      case 'transferring': return 'text-purple-600';
      default: return 'text-gray-600';
    }
  };

  const getEscalationColor = (score: number) => {
    if (score > 70) return 'text-red-600';
    if (score > 40) return 'text-yellow-600';
    return 'text-green-600';
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Call Metrics Dashboard */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="flex items-center">
            <Phone className="h-8 w-8 text-blue-600" />
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Total Calls Today</p>
              <p className="text-2xl font-bold text-gray-900">{metrics.totalCalls}</p>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="flex items-center">
            <PhoneCall className="h-8 w-8 text-green-600" />
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Active Calls</p>
              <p className="text-2xl font-bold text-gray-900">{metrics.activeCalls}</p>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="flex items-center">
            <Clock className="h-8 w-8 text-purple-600" />
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Avg Duration</p>
              <p className="text-2xl font-bold text-gray-900">{Math.round(metrics.avgDuration)}m</p>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="flex items-center">
            <TrendingUp className="h-8 w-8 text-indigo-600" />
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Resolution Rate</p>
              <p className="text-2xl font-bold text-gray-900">{Math.round(metrics.resolutionRate)}%</p>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-white p-6 rounded-lg shadow-sm border">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Quick Actions</h3>
        <div className="flex space-x-4">
          <button
            onClick={() => {
              const phone = prompt('Enter customer phone number:');
              if (phone) makeOutboundCall(phone);
            }}
            className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 flex items-center"
          >
            <Phone className="h-4 w-4 mr-2" />
            Make Outbound Call
          </button>
          
          <button
            onClick={() => window.open('/call-analytics', '_blank')}
            className="bg-gray-600 text-white px-4 py-2 rounded-md hover:bg-gray-700 flex items-center"
          >
            <TrendingUp className="h-4 w-4 mr-2" />
            View Analytics
          </button>
        </div>
      </div>

      {/* Active Calls List */}
      <div className="bg-white rounded-lg shadow-sm border">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900 flex items-center">
            <Users className="h-5 w-5 mr-2" />
            Active Calls ({activeCalls.length})
          </h3>
        </div>
        
        {activeCalls.length === 0 ? (
          <div className="p-6 text-center text-gray-500">
            No active calls at the moment
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {activeCalls.map((call) => (
              <div key={call.callId} className="p-6">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-4">
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          {call.customerName || 'Unknown Customer'}
                        </p>
                        <p className="text-sm text-gray-500">{call.customerPhone}</p>
                      </div>
                      
                      <div className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(call.status)}`}>
                        {call.status.replace('_', ' ').toUpperCase()}
                      </div>
                      
                      <div className="text-sm text-gray-500">
                        Duration: {formatDuration(call.duration)}
                      </div>
                      
                      {call.escalationScore > 0 && (
                        <div className={`flex items-center text-sm ${getEscalationColor(call.escalationScore)}`}>
                          <AlertTriangle className="h-4 w-4 mr-1" />
                          Risk: {call.escalationScore}%
                        </div>
                      )}
                    </div>
                    
                    {call.agent && (
                      <p className="text-sm text-gray-500 mt-1">
                        Assigned to: {call.agent}
                      </p>
                    )}
                  </div>
                  
                  <div className="flex space-x-2">
                    <button
                      onClick={() => escalateCall(call.callId)}
                      className="bg-yellow-600 text-white px-3 py-1 rounded text-sm hover:bg-yellow-700"
                    >
                      Escalate
                    </button>
                    
                    <button
                      onClick={() => endCall(call.callId)}
                      className="bg-red-600 text-white px-3 py-1 rounded text-sm hover:bg-red-700 flex items-center"
                    >
                      <PhoneOff className="h-3 w-3 mr-1" />
                      End
                    </button>
                  </div>
                </div>
                
                {/* Call Progress Bar */}
                <div className="mt-3">
                  <div className="flex justify-between text-xs text-gray-500 mb-1">
                    <span>Customer Satisfaction</span>
                    <span>{call.satisfactionScore}/10</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-blue-600 h-2 rounded-full"
                      style={{ width: `${(call.satisfactionScore / 10) * 100}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Performance Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <h4 className="text-sm font-medium text-gray-600 mb-2">Escalation Rate</h4>
          <p className="text-2xl font-bold text-red-600">{Math.round(metrics.escalationRate)}%</p>
          <p className="text-xs text-gray-500 mt-1">Calls escalated to humans</p>
        </div>
        
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <h4 className="text-sm font-medium text-gray-600 mb-2">Callback Rate</h4>
          <p className="text-2xl font-bold text-blue-600">{Math.round(metrics.callbackRate)}%</p>
          <p className="text-xs text-gray-500 mt-1">Calls requiring callbacks</p>
        </div>
        
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <h4 className="text-sm font-medium text-gray-600 mb-2">AI Resolution</h4>
          <p className="text-2xl font-bold text-green-600">
            {Math.round(100 - metrics.escalationRate)}%
          </p>
          <p className="text-xs text-gray-500 mt-1">Resolved by AI agent</p>
        </div>
      </div>
    </div>
  );
};

export default CallCenter;
