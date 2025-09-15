import React, { useState, useCallback, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { 
  Upload, 
  File, 
  FileText, 
  Image, 
  Video, 
  X, 
  CheckCircle, 
  AlertCircle,
  Loader2,
  Database,
  Brain,
  Zap,
  FileSpreadsheet
} from 'lucide-react';
import { useDropzone } from 'react-dropzone';
import { CSVUploadModal } from './CSVUploadModal';
import { PDFUploadModal } from './PDFUploadModal';

interface UploadedFile {
  id: string;
  name: string;
  size: number;
  type: string;
  status: 'uploading' | 'processing' | 'completed' | 'error';
  progress: number;
  error?: string;
}

interface KnowledgeBaseStats {
  total_entries: number;
  total_size: number;
  content_types: Record<string, number>;
  last_updated: string | null;
}

interface KnowledgeBaseUploadProps {
  tenantId: string;
  onUploadComplete?: (files: UploadedFile[]) => void;
}

const KnowledgeBaseUpload: React.FC<KnowledgeBaseUploadProps> = ({
  tenantId,
  onUploadComplete
}) => {
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadCategory, setUploadCategory] = useState('general');
  const [description, setDescription] = useState('');
  const [stats, setStats] = useState<KnowledgeBaseStats>({
    total_entries: 0,
    total_size: 0,
    content_types: {},
    last_updated: null
  });
  const [loadingStats, setLoadingStats] = useState(true);

  const fetchStats = useCallback(async () => {
    try {
      const response = await fetch('/api/kb/stats', {
        headers: {
          'x-tenant-id': tenantId
        }
      });
      
      if (response.ok) {
        const result = await response.json();
        setStats(result.stats);
      }
    } catch (error) {
      console.error('Error fetching stats:', error);
    } finally {
      setLoadingStats(false);
    }
  }, [tenantId]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const uploadFile = useCallback(async (fileInfo: UploadedFile, file: File) => {
    try {
      const formData = new FormData();
      formData.append('files', file);
      const metadata = JSON.stringify({
        category: uploadCategory,
        description: description,
        originalName: file.name
      });
      formData.append('metadata', metadata);

      // Simulate upload progress
      const progressInterval = setInterval(() => {
        setFiles(prev => prev.map(f => 
          f.id === fileInfo.id && f.progress < 90
            ? { ...f, progress: f.progress + 10 }
            : f
        ));
      }, 200);

      const response = await fetch('/api/kb/upload', {
        method: 'POST',
        headers: {
          'x-tenant-id': tenantId
        },
        body: formData
      });

      clearInterval(progressInterval);

      if (response.ok) {
        const result = await response.json();
        
        setFiles(prev => prev.map(f => 
          f.id === fileInfo.id
            ? { ...f, status: 'completed', progress: 100 }
            : f
        ));

        console.log('Upload successful:', result);
        // Refresh stats after successful upload
        fetchStats();
      } else {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Upload failed');
      }
    } catch (error) {
      console.error('Upload error:', error);
      setFiles(prev => prev.map(f => 
        f.id === fileInfo.id
          ? { ...f, status: 'error', error: error instanceof Error ? error.message : 'Upload failed' }
          : f
      ));
    }
  }, [tenantId, uploadCategory, description, fetchStats]);

  const handleFileDrop = useCallback((acceptedFiles: File[]) => {
    const newFiles: UploadedFile[] = acceptedFiles.map(file => ({
      id: `${Date.now()}-${file.name}`,
      name: file.name,
      size: file.size,
      type: file.type,
      status: 'uploading',
      progress: 0
    }));

    setFiles(prev => [...prev, ...newFiles]);
    
    // Start upload process for each file
    newFiles.forEach(fileInfo => {
      const originalFile = acceptedFiles.find(f => f.name === fileInfo.name);
      if (originalFile) {
        uploadFile(fileInfo, originalFile);
      }
    });
  }, [uploadFile]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: handleFileDrop,
    accept: {
      'text/plain': ['.txt'],
      'application/pdf': ['.pdf'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
      'application/msword': ['.doc'],
      'text/csv': ['.csv'],
      'application/json': ['.json'],
      'text/markdown': ['.md'],
      'text/html': ['.html']
    },
    maxSize: 10 * 1024 * 1024, // 10MB
    multiple: true
  });

  const removeFile = (fileId: string) => {
    setFiles(prev => prev.filter(f => f.id !== fileId));
  };

  const getFileIcon = (type: string) => {
    if (type.includes('pdf')) return <FileText className="h-5 w-5 text-red-500" />;
    if (type.includes('word') || type.includes('document')) return <FileText className="h-5 w-5 text-blue-500" />;
    if (type.includes('text') || type.includes('plain')) return <File className="h-5 w-5 text-gray-500" />;
    if (type.includes('image')) return <Image className="h-5 w-5 text-green-500" />;
    if (type.includes('video')) return <Video className="h-5 w-5 text-purple-500" />;
    return <File className="h-5 w-5 text-gray-500" />;
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'uploading':
      case 'processing':
        return <Loader2 className="h-4 w-4 animate-spin text-blue-500" />;
      case 'completed':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'error':
        return <AlertCircle className="h-4 w-4 text-red-500" />;
      default:
        return null;
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const trainAI = async () => {
    setIsProcessing(true);
    try {
      const response = await fetch('/api/kb/train-conversations', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'x-tenant-id': tenantId
        },
        body: JSON.stringify({
          limit: 1000
        })
      });

      if (response.ok) {
        const result = await response.json();
        console.log('AI training successful:', result);
        onUploadComplete?.(files.filter(f => f.status === 'completed'));
      } else {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Training failed');
      }
    } catch (error) {
      console.error('Training failed:', error);
    } finally {
      setIsProcessing(false);
    }
  };

  const completedFiles = files.filter(f => f.status === 'completed').length;
  const totalFiles = files.length;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-5 w-5" />
            Knowledge Base Upload
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Upload Options */}
          <div className="flex items-center justify-between mb-4">
            <div className="space-y-1">
              <h4 className="font-medium">Upload Methods</h4>
              <p className="text-sm text-gray-500">Choose how you want to add content to your knowledge base</p>
            </div>
            <div className="flex gap-2">
              <CSVUploadModal 
                tenantId={tenantId} 
                onUploadComplete={(results) => {
                  fetchStats();
                  onUploadComplete?.(files.filter(f => f.status === 'completed'));
                }} 
              />
              <PDFUploadModal 
                tenantId={tenantId} 
                onUploadComplete={(results) => {
                  fetchStats();
                  onUploadComplete?.(files.filter(f => f.status === 'completed'));
                }} 
              />
            </div>
          </div>

          {/* Upload Configuration */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="category">Category</Label>
              <Select value={uploadCategory} onValueChange={setUploadCategory}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="general">General Knowledge</SelectItem>
                  <SelectItem value="product">Product Documentation</SelectItem>
                  <SelectItem value="support">Support Articles</SelectItem>
                  <SelectItem value="faq">FAQ</SelectItem>
                  <SelectItem value="policies">Policies & Procedures</SelectItem>
                  <SelectItem value="training">Training Materials</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description (Optional)</Label>
              <Input
                id="description"
                placeholder="Brief description of the content"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>

          {/* File Drop Zone */}
          <div
            {...getRootProps()}
            className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
              isDragActive 
                ? 'border-blue-500 bg-blue-50' 
                : 'border-gray-300 hover:border-gray-400'
            }`}
          >
            <input {...getInputProps()} />
            <Upload className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            {isDragActive ? (
              <p className="text-blue-600">Drop the files here...</p>
            ) : (
              <div>
                <p className="text-gray-600 mb-2">
                  Drag & drop files here, or click to select files
                </p>
                <p className="text-sm text-gray-500">
                  Supports: PDF, DOCX, TXT, CSV, JSON, MD, HTML (Max 10MB each)
                </p>
              </div>
            )}
          </div>

          {/* Uploaded Files */}
          {files.length > 0 && (
            <div className="space-y-3">
              <h4 className="font-medium">Uploaded Files ({completedFiles}/{totalFiles})</h4>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {files.map((file) => (
                  <div key={file.id} className="flex items-center gap-3 p-3 border rounded-lg">
                    {getFileIcon(file.type)}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium truncate">{file.name}</p>
                        <div className="flex items-center gap-2">
                          {getStatusIcon(file.status)}
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-6 w-6 p-0"
                            onClick={() => removeFile(file.id)}
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                      <div className="flex items-center justify-between mt-1">
                        <p className="text-xs text-gray-500">{formatFileSize(file.size)}</p>
                        <Badge variant={
                          file.status === 'completed' ? 'default' :
                          file.status === 'error' ? 'destructive' : 'secondary'
                        }>
                          {file.status}
                        </Badge>
                      </div>
                      {(file.status === 'uploading' || file.status === 'processing') && (
                        <Progress value={file.progress} className="mt-2 h-1" />
                      )}
                      {file.error && (
                        <p className="text-xs text-red-500 mt-1">{file.error}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Train AI Button */}
          {completedFiles > 0 && (
            <div className="flex justify-end">
              <Button
                onClick={trainAI}
                disabled={isProcessing}
                className="flex items-center gap-2"
              >
                {isProcessing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Brain className="h-4 w-4" />
                )}
                {isProcessing ? 'Training AI...' : 'Train AI with New Knowledge'}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Knowledge Base Stats */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Zap className="h-5 w-5" />
            Knowledge Base Statistics
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loadingStats ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin" />
              <span className="ml-2">Loading statistics...</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-600">{stats.total_entries.toLocaleString()}</div>
                <div className="text-sm text-gray-500">Total Documents</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">
                  {Object.keys(stats.content_types).length}
                </div>
                <div className="text-sm text-gray-500">Content Types</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-purple-600">
                  {formatFileSize(stats.total_size)}
                </div>
                <div className="text-sm text-gray-500">Storage Used</div>
              </div>
            </div>
          )}
          {stats.last_updated && (
            <div className="mt-4 text-xs text-gray-500 text-center">
              Last updated: {new Date(stats.last_updated).toLocaleString()}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default KnowledgeBaseUpload;
