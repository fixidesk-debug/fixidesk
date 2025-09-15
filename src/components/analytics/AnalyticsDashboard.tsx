import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  LineChart, Line, PieChart, Pie, Cell, AreaChart, Area
} from 'recharts';
import { useDropzone } from 'react-dropzone';
import { 
  Upload, Download, FileText, TrendingUp, TrendingDown, 
  Shield, AlertTriangle, CheckCircle, Clock, Users, 
  Activity, Database, Zap
} from 'lucide-react';
import axios from 'axios';

interface AnalyticsData {
  customer: any;
  performance: any;
  security: any;
  business: any;
  predictive: any;
  realtime: any;
  dataQuality: any;
}

interface CSVData {
  id: string;
  filename: string;
  rows: number;
  columns: number;
  uploadedAt: string;
  processed: boolean;
}

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8'];

export const AnalyticsDashboard: React.FC = () => {
  const [analyticsData, setAnalyticsData] = useState<AnalyticsData | null>(null);
  const [csvFiles, setCsvFiles] = useState<CSVData[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);

  // CSV Upload with Dropzone
  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('csv', file);

    try {
      setLoading(true);
      const response = await axios.post('/api/analytics/csv/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      
      const newFile: CSVData = {
        id: response.data.id,
        filename: file.name,
        rows: response.data.rows,
        columns: response.data.columns,
        uploadedAt: new Date().toISOString(),
        processed: true
      };
      
      setCsvFiles(prev => [...prev, newFile]);
      setSelectedFile(newFile.id);
      await loadAnalytics(newFile.id);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to upload CSV');
    } finally {
      setLoading(false);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'text/csv': ['.csv'] },
    multiple: false
  });

  // Load Analytics Data
  const loadAnalytics = async (fileId?: string) => {
    try {
      setLoading(true);
      const endpoints = [
        '/api/analytics/dashboard/customer',
        '/api/analytics/dashboard/performance', 
        '/api/analytics/dashboard/security',
        '/api/analytics/dashboard/business',
        '/api/analytics/dashboard/predictive',
        '/api/analytics/dashboard/realtime',
        '/api/analytics/data-quality'
      ];

      const responses = await Promise.all(
        endpoints.map(endpoint => 
          axios.get(endpoint, { params: fileId ? { fileId } : {} })
        )
      );

      setAnalyticsData({
        customer: responses[0].data,
        performance: responses[1].data,
        security: responses[2].data,
        business: responses[3].data,
        predictive: responses[4].data,
        realtime: responses[5].data,
        dataQuality: responses[6].data
      });
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load analytics');
    } finally {
      setLoading(false);
    }
  };

  // Security Scan
  const runSecurityScan = async () => {
    try {
      setLoading(true);
      await axios.post('/api/analytics/security/scan', {
        target: 'localhost:3217',
        scanType: 'comprehensive'
      });
      await loadAnalytics(selectedFile || undefined);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Security scan failed');
    } finally {
      setLoading(false);
    }
  };

  // Export Data
  const exportData = async (type: string) => {
    try {
      const response = await axios.get(`/api/analytics/export/${type}`, {
        responseType: 'blob',
        params: selectedFile ? { fileId: selectedFile } : {}
      });
      
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${type}-analytics.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Export failed');
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, []);

  if (loading && !analyticsData) {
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
          <h2 className="text-2xl font-bold">Analytics Dashboard</h2>
          <p className="text-gray-600">Advanced data insights and security analytics</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={runSecurityScan} variant="outline" disabled={loading}>
            <Shield className="w-4 h-4 mr-2" />
            Security Scan
          </Button>
          <Button onClick={() => exportData('comprehensive')} variant="outline">
            <Download className="w-4 h-4 mr-2" />
            Export Data
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* CSV Upload */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Upload className="w-5 h-5" />
            Data Upload
          </CardTitle>
          <CardDescription>Upload CSV files for advanced analytics</CardDescription>
        </CardHeader>
        <CardContent>
          <div
            {...getRootProps()}
            className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
              isDragActive ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-gray-400'
            }`}
          >
            <input {...getInputProps()} />
            <FileText className="w-12 h-12 mx-auto mb-4 text-gray-400" />
            {isDragActive ? (
              <p>Drop the CSV file here...</p>
            ) : (
              <div>
                <p className="text-lg mb-2">Drag & drop a CSV file here, or click to select</p>
                <p className="text-sm text-gray-500">Supports .csv files up to 10MB</p>
              </div>
            )}
          </div>
          
          {csvFiles.length > 0 && (
            <div className="mt-4">
              <h4 className="font-medium mb-2">Uploaded Files:</h4>
              <div className="space-y-2">
                {csvFiles.map((file) => (
                  <div
                    key={file.id}
                    className={`flex items-center justify-between p-3 border rounded-lg cursor-pointer ${
                      selectedFile === file.id ? 'border-blue-500 bg-blue-50' : 'border-gray-200'
                    }`}
                    onClick={() => setSelectedFile(file.id)}
                  >
                    <div className="flex items-center gap-3">
                      <FileText className="w-4 h-4" />
                      <div>
                        <p className="font-medium">{file.filename}</p>
                        <p className="text-sm text-gray-500">
                          {file.rows} rows, {file.columns} columns
                        </p>
                      </div>
                    </div>
                    <Badge variant={file.processed ? "default" : "secondary"}>
                      {file.processed ? "Processed" : "Processing"}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Analytics Tabs */}
      {analyticsData && (
        <Tabs defaultValue="overview" className="space-y-4">
          <TabsList className="grid w-full grid-cols-6">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="performance">Performance</TabsTrigger>
            <TabsTrigger value="customer">Customer</TabsTrigger>
            <TabsTrigger value="security">Security</TabsTrigger>
            <TabsTrigger value="predictive">Predictive</TabsTrigger>
            <TabsTrigger value="realtime">Real-time</TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Total Tickets</p>
                      <p className="text-2xl font-bold">{analyticsData.customer?.totalTickets || 0}</p>
                    </div>
                    <Users className="w-8 h-8 text-blue-500" />
                  </div>
                </CardContent>
              </Card>
              
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Avg Resolution Time</p>
                      <p className="text-2xl font-bold">{analyticsData.performance?.avgResolutionTime || 0}m</p>
                    </div>
                    <Clock className="w-8 h-8 text-green-500" />
                  </div>
                </CardContent>
              </Card>
              
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Security Score</p>
                      <p className="text-2xl font-bold">{analyticsData.security?.overallScore || 0}/100</p>
                    </div>
                    <Shield className="w-8 h-8 text-red-500" />
                  </div>
                </CardContent>
              </Card>
              
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Data Quality</p>
                      <p className="text-2xl font-bold">{analyticsData.dataQuality?.overallScore || 0}%</p>
                    </div>
                    <Database className="w-8 h-8 text-purple-500" />
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Ticket Volume Trend</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={analyticsData.performance?.ticketTrends || []}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="date" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Line type="monotone" dataKey="tickets" stroke="#8884d8" strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Channel Distribution</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={analyticsData.customer?.channelDistribution || []}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {(analyticsData.customer?.channelDistribution || []).map((entry: any, index: number) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Performance Tab */}
          <TabsContent value="performance" className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Response Time Analysis</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={analyticsData.performance?.responseTimeAnalysis || []}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="timeRange" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="count" fill="#8884d8" />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Agent Performance</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {(analyticsData.performance?.agentMetrics || []).map((agent: any, index: number) => (
                      <div key={index} className="flex items-center justify-between">
                        <div>
                          <p className="font-medium">{agent.name}</p>
                          <p className="text-sm text-gray-500">{agent.ticketsResolved} tickets resolved</p>
                        </div>
                        <div className="text-right">
                          <p className="font-medium">{agent.avgRating}/5.0</p>
                          <Progress value={agent.avgRating * 20} className="w-20" />
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Security Tab */}
          <TabsContent value="security" className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5 text-red-500" />
                    Critical Vulnerabilities
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-red-600">
                    {analyticsData.security?.vulnerabilities?.critical || 0}
                  </div>
                  <p className="text-sm text-gray-500">Require immediate attention</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Shield className="w-5 h-5 text-yellow-500" />
                    Medium Risk
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-yellow-600">
                    {analyticsData.security?.vulnerabilities?.medium || 0}
                  </div>
                  <p className="text-sm text-gray-500">Should be addressed soon</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <CheckCircle className="w-5 h-5 text-green-500" />
                    Low Risk
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-green-600">
                    {analyticsData.security?.vulnerabilities?.low || 0}
                  </div>
                  <p className="text-sm text-gray-500">Monitor and plan fixes</p>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Security Scan Results</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {(analyticsData.security?.scanResults || []).map((result: any, index: number) => (
                    <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className={`w-3 h-3 rounded-full ${
                          result.severity === 'critical' ? 'bg-red-500' :
                          result.severity === 'medium' ? 'bg-yellow-500' : 'bg-green-500'
                        }`} />
                        <div>
                          <p className="font-medium">{result.vulnerability}</p>
                          <p className="text-sm text-gray-500">{result.description}</p>
                        </div>
                      </div>
                      <Badge variant={result.severity === 'critical' ? 'destructive' : 'secondary'}>
                        {result.severity}
                      </Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Real-time Tab */}
          <TabsContent value="realtime" className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Activity className="w-5 h-5" />
                    Live Metrics
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex justify-between items-center">
                      <span>Active Sessions</span>
                      <span className="font-bold">{analyticsData.realtime?.activeSessions || 0}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span>Pending Tickets</span>
                      <span className="font-bold">{analyticsData.realtime?.pendingTickets || 0}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span>Response Rate</span>
                      <span className="font-bold">{analyticsData.realtime?.responseRate || 0}%</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>System Health</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span>API Response Time</span>
                      <Badge variant="default">{analyticsData.realtime?.apiResponseTime || 0}ms</Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Database Health</span>
                      <Badge variant="default">Healthy</Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Cache Hit Rate</span>
                      <Badge variant="default">{analyticsData.realtime?.cacheHitRate || 0}%</Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
};
