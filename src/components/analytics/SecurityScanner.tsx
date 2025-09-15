import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { 
  Shield, AlertTriangle, CheckCircle, Play, Square, 
  Eye, Bug, Lock, Globe, Database, Server
} from 'lucide-react';
import axios from 'axios';

interface Vulnerability {
  id: string;
  type: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  description: string;
  impact: string;
  recommendation: string;
  cve?: string;
  cvss?: number;
}

interface ScanResult {
  id: string;
  target: string;
  status: 'running' | 'completed' | 'failed';
  progress: number;
  vulnerabilities: Vulnerability[];
  startTime: string;
  endTime?: string;
  scanType: string;
}

interface PenTestResult {
  id: string;
  phase: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  findings: string[];
  recommendations: string[];
}

const severityColors = {
  critical: 'bg-red-500',
  high: 'bg-orange-500', 
  medium: 'bg-yellow-500',
  low: 'bg-blue-500'
};

const severityIcons = {
  critical: <AlertTriangle className="w-4 h-4" />,
  high: <AlertTriangle className="w-4 h-4" />,
  medium: <Eye className="w-4 h-4" />,
  low: <CheckCircle className="w-4 h-4" />
};

export const SecurityScanner: React.FC = () => {
  const [scans, setScans] = useState<ScanResult[]>([]);
  const [penTests, setPenTests] = useState<PenTestResult[]>([]);
  const [activeScans, setActiveScans] = useState<string[]>([]);
  const [scanTarget, setScanTarget] = useState('localhost:3217');
  const [scanType, setScanType] = useState('comprehensive');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Start Vulnerability Scan
  const startVulnerabilityScan = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await axios.post('/api/analytics/security/scan', {
        target: scanTarget,
        scanType: scanType
      });

      const newScan: ScanResult = {
        id: response.data.scanId,
        target: scanTarget,
        status: 'running',
        progress: 0,
        vulnerabilities: [],
        startTime: new Date().toISOString(),
        scanType: scanType
      };

      setScans(prev => [newScan, ...prev]);
      setActiveScans(prev => [...prev, newScan.id]);
      
      // Poll for scan progress
      pollScanProgress(newScan.id);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to start scan');
    } finally {
      setLoading(false);
    }
  };

  // Start Penetration Test
  const startPenetrationTest = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await axios.post('/api/analytics/security/pentest', {
        target: scanTarget,
        scope: ['web', 'network', 'api']
      });

      const phases = ['reconnaissance', 'scanning', 'enumeration', 'exploitation', 'reporting'];
      const newPenTests = phases.map((phase, index) => ({
        id: `${response.data.testId}-${phase}`,
        phase,
        status: index === 0 ? 'running' : 'pending' as const,
        findings: [],
        recommendations: []
      }));

      setPenTests(newPenTests);
      
      // Simulate penetration test phases
      simulatePenTestPhases(response.data.testId, phases);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to start penetration test');
    } finally {
      setLoading(false);
    }
  };

  // Poll scan progress
  const pollScanProgress = async (scanId: string) => {
    const interval = setInterval(async () => {
      try {
        const response = await axios.get(`/api/analytics/security/scan/${scanId}/status`);
        const scanData = response.data;

        setScans(prev => prev.map(scan => 
          scan.id === scanId 
            ? {
                ...scan,
                status: scanData.status,
                progress: scanData.progress,
                vulnerabilities: scanData.vulnerabilities || [],
                endTime: scanData.status === 'completed' ? new Date().toISOString() : undefined
              }
            : scan
        ));

        if (scanData.status === 'completed' || scanData.status === 'failed') {
          setActiveScans(prev => prev.filter(id => id !== scanId));
          clearInterval(interval);
        }
      } catch (error) {
        console.error('Failed to poll scan progress:', error);
        clearInterval(interval);
      }
    }, 2000);
  };

  // Simulate penetration test phases
  const simulatePenTestPhases = async (testId: string, phases: string[]) => {
    for (let i = 0; i < phases.length; i++) {
      const phase = phases[i];
      
      // Update current phase to running
      setPenTests(prev => prev.map(test => 
        test.id === `${testId}-${phase}` 
          ? { ...test, status: 'running' }
          : test
      ));

      // Simulate phase duration
      await new Promise(resolve => setTimeout(resolve, 3000 + Math.random() * 2000));

      // Complete current phase and start next
      setPenTests(prev => prev.map(test => {
        if (test.id === `${testId}-${phase}`) {
          return {
            ...test,
            status: 'completed',
            findings: generateMockFindings(phase),
            recommendations: generateMockRecommendations(phase)
          };
        }
        if (i < phases.length - 1 && test.id === `${testId}-${phases[i + 1]}`) {
          return { ...test, status: 'running' };
        }
        return test;
      }));
    }
  };

  // Generate mock findings for demo
  const generateMockFindings = (phase: string): string[] => {
    const findings = {
      reconnaissance: [
        'Target domain information gathered',
        'Subdomain enumeration completed',
        'Technology stack identified'
      ],
      scanning: [
        'Open ports: 80, 443, 3217, 5432',
        'Service versions detected',
        'Potential entry points identified'
      ],
      enumeration: [
        'Directory structure mapped',
        'API endpoints discovered',
        'User enumeration attempted'
      ],
      exploitation: [
        'SQL injection attempt failed',
        'XSS vulnerability found in contact form',
        'Authentication bypass unsuccessful'
      ],
      reporting: [
        'Vulnerability assessment completed',
        'Risk analysis generated',
        'Remediation plan created'
      ]
    };
    return findings[phase as keyof typeof findings] || [];
  };

  const generateMockRecommendations = (phase: string): string[] => {
    const recommendations = {
      reconnaissance: [
        'Implement proper DNS security',
        'Review public information exposure'
      ],
      scanning: [
        'Close unnecessary ports',
        'Update service versions',
        'Implement port security'
      ],
      enumeration: [
        'Restrict directory browsing',
        'Secure API endpoints',
        'Implement rate limiting'
      ],
      exploitation: [
        'Fix XSS vulnerability in contact form',
        'Implement input validation',
        'Add CSRF protection'
      ],
      reporting: [
        'Regular security assessments',
        'Security awareness training',
        'Incident response plan'
      ]
    };
    return recommendations[phase as keyof typeof recommendations] || [];
  };

  // Stop active scan
  const stopScan = async (scanId: string) => {
    try {
      await axios.post(`/api/analytics/security/scan/${scanId}/stop`);
      setScans(prev => prev.map(scan => 
        scan.id === scanId ? { ...scan, status: 'failed' } : scan
      ));
      setActiveScans(prev => prev.filter(id => id !== scanId));
    } catch (error) {
      console.error('Failed to stop scan:', error);
    }
  };

  const getSeverityCount = (vulnerabilities: Vulnerability[], severity: string) => {
    return vulnerabilities.filter(v => v.severity === severity).length;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <Shield className="w-5 h-5" />
            Security Scanner
          </h3>
          <p className="text-sm text-gray-600">Vulnerability assessment and penetration testing</p>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Scan Configuration */}
      <Card>
        <CardHeader>
          <CardTitle>Scan Configuration</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="target">Target</Label>
              <Input
                id="target"
                value={scanTarget}
                onChange={(e) => setScanTarget(e.target.value)}
                placeholder="localhost:3217"
              />
            </div>
            <div>
              <Label htmlFor="scanType">Scan Type</Label>
              <select
                id="scanType"
                value={scanType}
                onChange={(e) => setScanType(e.target.value)}
                className="w-full p-2 border rounded-md"
                title="Select scan type"
              >
                <option value="quick">Quick Scan</option>
                <option value="comprehensive">Comprehensive Scan</option>
                <option value="deep">Deep Scan</option>
              </select>
            </div>
          </div>
          
          <div className="flex gap-2">
            <Button 
              onClick={startVulnerabilityScan} 
              disabled={loading || activeScans.length > 0}
              className="flex items-center gap-2"
            >
              <Play className="w-4 h-4" />
              Start Vulnerability Scan
            </Button>
            <Button 
              onClick={startPenetrationTest} 
              disabled={loading || penTests.some(t => t.status === 'running')}
              variant="outline"
              className="flex items-center gap-2"
            >
              <Bug className="w-4 h-4" />
              Start Penetration Test
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Active Scans */}
      {scans.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Vulnerability Scans</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {scans.map((scan) => (
                <div key={scan.id} className="border rounded-lg p-4">
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <h4 className="font-medium">{scan.target}</h4>
                      <p className="text-sm text-gray-500">
                        {scan.scanType} scan • Started {new Date(scan.startTime).toLocaleTimeString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={
                        scan.status === 'completed' ? 'default' :
                        scan.status === 'running' ? 'secondary' : 'destructive'
                      }>
                        {scan.status}
                      </Badge>
                      {scan.status === 'running' && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => stopScan(scan.id)}
                        >
                          <Square className="w-3 h-3" />
                        </Button>
                      )}
                    </div>
                  </div>

                  {scan.status === 'running' && (
                    <div className="mb-3">
                      <Progress value={scan.progress} className="w-full" />
                      <p className="text-xs text-gray-500 mt-1">{scan.progress}% complete</p>
                    </div>
                  )}

                  {scan.vulnerabilities.length > 0 && (
                    <div>
                      <div className="flex gap-4 mb-3">
                        <div className="flex items-center gap-1">
                          <div className="w-3 h-3 bg-red-500 rounded-full"></div>
                          <span className="text-sm">Critical: {getSeverityCount(scan.vulnerabilities, 'critical')}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <div className="w-3 h-3 bg-orange-500 rounded-full"></div>
                          <span className="text-sm">High: {getSeverityCount(scan.vulnerabilities, 'high')}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <div className="w-3 h-3 bg-yellow-500 rounded-full"></div>
                          <span className="text-sm">Medium: {getSeverityCount(scan.vulnerabilities, 'medium')}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
                          <span className="text-sm">Low: {getSeverityCount(scan.vulnerabilities, 'low')}</span>
                        </div>
                      </div>

                      <div className="space-y-2 max-h-40 overflow-y-auto">
                        {scan.vulnerabilities.map((vuln) => (
                          <div key={vuln.id} className="flex items-start gap-3 p-2 bg-gray-50 rounded">
                            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-white ${severityColors[vuln.severity]}`}>
                              {severityIcons[vuln.severity]}
                            </div>
                            <div className="flex-1">
                              <p className="font-medium text-sm">{vuln.type}</p>
                              <p className="text-xs text-gray-600">{vuln.description}</p>
                              {vuln.cve && (
                                <Badge variant="outline" className="text-xs mt-1">
                                  {vuln.cve}
                                </Badge>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Penetration Test Results */}
      {penTests.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Penetration Test</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {penTests.map((test) => (
                <div key={test.id} className="border rounded-lg p-4">
                  <div className="flex justify-between items-center mb-3">
                    <h4 className="font-medium capitalize">{test.phase}</h4>
                    <Badge variant={
                      test.status === 'completed' ? 'default' :
                      test.status === 'running' ? 'secondary' :
                      test.status === 'failed' ? 'destructive' : 'outline'
                    }>
                      {test.status}
                    </Badge>
                  </div>

                  {test.status === 'running' && (
                    <div className="mb-3">
                      <div className="flex items-center gap-2">
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                        <span className="text-sm">Running {test.phase} phase...</span>
                      </div>
                    </div>
                  )}

                  {test.findings.length > 0 && (
                    <div className="mb-3">
                      <h5 className="font-medium text-sm mb-2">Findings:</h5>
                      <ul className="text-sm space-y-1">
                        {test.findings.map((finding, index) => (
                          <li key={index} className="flex items-start gap-2">
                            <CheckCircle className="w-3 h-3 text-green-500 mt-0.5 flex-shrink-0" />
                            {finding}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {test.recommendations.length > 0 && (
                    <div>
                      <h5 className="font-medium text-sm mb-2">Recommendations:</h5>
                      <ul className="text-sm space-y-1">
                        {test.recommendations.map((rec, index) => (
                          <li key={index} className="flex items-start gap-2">
                            <AlertTriangle className="w-3 h-3 text-orange-500 mt-0.5 flex-shrink-0" />
                            {rec}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
