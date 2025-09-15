import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Share2, MessageSquare, AlertTriangle, TrendingUp, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';

interface SocialStats {
  platforms: number;
  messages: number;
  complaints: number;
  responseRate: number;
}

interface PlatformStatus {
  connected: boolean;
  configured: boolean;
}

interface SocialPlatforms {
  facebook: PlatformStatus;
  instagram: PlatformStatus;
  twitter: PlatformStatus;
  whatsapp: PlatformStatus;
  ai: PlatformStatus;
}

export default function SocialMediaWidget() {
  const [stats, setStats] = useState<SocialStats>({
    platforms: 4,
    messages: 0,
    complaints: 0,
    responseRate: 0
  });
  
  const [platforms, setPlatforms] = useState<SocialPlatforms>({
    facebook: { connected: false, configured: false },
    instagram: { connected: false, configured: false },
    twitter: { connected: false, configured: false },
    whatsapp: { connected: false, configured: false },
    ai: { connected: false, configured: false }
  });

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSocialStats();
  }, []);

  const fetchSocialStats = async () => {
    try {
      setLoading(true);
      
      // Fetch platform status
      const statusResponse = await fetch('/api/social/status', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`
        }
      });
      
      if (statusResponse.ok) {
        const statusData = await statusResponse.json();
        setPlatforms(statusData.platforms);
        
        // Calculate connected platforms
        const connectedCount = Object.values(statusData.platforms).filter(
          (platform: any) => platform.connected
        ).length;
        
        setStats(prev => ({
          ...prev,
          platforms: connectedCount
        }));
      }

      // Mock data for demo - replace with real API calls
      setStats(prev => ({
        ...prev,
        messages: Math.floor(Math.random() * 50) + 10,
        complaints: Math.floor(Math.random() * 5),
        responseRate: Math.floor(Math.random() * 30) + 70
      }));

    } catch (error) {
      console.error('Failed to fetch social media stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const getPlatformIcon = (platform: string) => {
    switch (platform) {
      case 'facebook': return '📘';
      case 'instagram': return '📷';
      case 'twitter': return '🐦';
      case 'whatsapp': return '💬';
      case 'ai': return '🤖';
      default: return '💬';
    }
  };

  const getStatusBadge = (status: PlatformStatus) => {
    if (status.connected && status.configured) {
      return <Badge className="bg-green-500 text-white">Connected</Badge>;
    } else if (status.connected) {
      return <Badge className="bg-yellow-500 text-white">Partial</Badge>;
    } else {
      return <Badge className="bg-red-500 text-white">Disconnected</Badge>;
    }
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Share2 className="h-5 w-5" />
            Social Media
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-4">
            <div className="h-4 bg-gray-200 rounded w-3/4"></div>
            <div className="h-4 bg-gray-200 rounded w-1/2"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Share2 className="h-5 w-5" />
            Social Media
          </div>
          <Link to="/dashboard/social">
            <Button variant="ghost" size="sm">
              <ExternalLink className="h-4 w-4" />
            </Button>
          </Link>
        </CardTitle>
        <CardDescription>
          AI-powered social media management
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Quick Stats */}
        <div className="grid grid-cols-2 gap-4">
          <div className="text-center">
            <div className="text-2xl font-bold text-blue-600">{stats.platforms}</div>
            <div className="text-sm text-gray-600">Connected</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-green-600">{stats.messages}</div>
            <div className="text-sm text-gray-600">Messages Today</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-red-600">{stats.complaints}</div>
            <div className="text-sm text-gray-600">Complaints</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-purple-600">{stats.responseRate}%</div>
            <div className="text-sm text-gray-600">Response Rate</div>
          </div>
        </div>

        {/* Platform Status */}
        <div className="space-y-2">
          <h4 className="text-sm font-medium">Platform Status</h4>
          <div className="space-y-2">
            {Object.entries(platforms).map(([platform, status]) => (
              <div key={platform} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-lg">{getPlatformIcon(platform)}</span>
                  <span className="text-sm capitalize">{platform}</span>
                </div>
                {getStatusBadge(status)}
              </div>
            ))}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="space-y-2">
          <Link to="/dashboard/social" className="w-full">
            <Button variant="outline" className="w-full">
              <MessageSquare className="h-4 w-4 mr-2" />
              Manage Social Media
            </Button>
          </Link>
        </div>

        {/* Recent Activity Indicator */}
        {stats.complaints > 0 && (
          <div className="flex items-center gap-2 p-2 bg-red-50 rounded-lg">
            <AlertTriangle className="h-4 w-4 text-red-500" />
            <span className="text-sm text-red-700">
              {stats.complaints} complaint{stats.complaints > 1 ? 's' : ''} need attention
            </span>
          </div>
        )}

        {stats.responseRate > 90 && (
          <div className="flex items-center gap-2 p-2 bg-green-50 rounded-lg">
            <TrendingUp className="h-4 w-4 text-green-500" />
            <span className="text-sm text-green-700">
              Excellent response rate today!
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
