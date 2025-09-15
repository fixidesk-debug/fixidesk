import React, { useState, useCallback } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { 
  FileText, 
  Upload, 
  Eye, 
  CheckCircle, 
  AlertCircle,
  Loader2,
  X,
  ArrowRight,
  BookOpen,
  Brain
} from 'lucide-react';
import { useDropzone } from 'react-dropzone';

interface PDFFile {
  id: string;
  name: string;
  size: number;
  file: File;
  status: 'uploaded' | 'extracting' | 'processing' | 'completed' | 'error';
  progress: number;
  extractedText?: string;
  pages?: number;
  error?: string;
}

interface PDFUploadModalProps {
  tenantId: string;
  onUploadComplete?: (results: any) => void;
}

const PDFUploadModal: React.FC<PDFUploadModalProps> = ({
  tenantId,
  onUploadComplete
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [pdfFiles, setPdfFiles] = useState<PDFFile[]>([]);
  const [step, setStep] = useState<'upload' | 'preview' | 'processing'>('upload');
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingResults, setProcessingResults] = useState<any>(null);
  const [category, setCategory] = useState('general');
  const [description, setDescription] = useState('');
  const [extractionMethod, setExtractionMethod] = useState('full');

  const extractTextFromPDF = useCallback(async (pdfFile: PDFFile) => {
    setPdfFiles(prev => prev.map(f => 
      f.id === pdfFile.id 
        ? { ...f, status: 'extracting', progress: 10 }
        : f
    ));

    try {
      const formData = new FormData();
      formData.append('pdf', pdfFile.file);
      formData.append('method', extractionMethod);

      const response = await fetch('/api/kb/extract-pdf', {
        method: 'POST',
        headers: {
          'x-tenant-id': tenantId
        },
        body: formData
      });

      if (response.ok) {
        const result = await response.json();
        
        setPdfFiles(prev => prev.map(f => 
          f.id === pdfFile.id 
            ? { 
                ...f, 
                status: 'completed', 
                progress: 100,
                extractedText: result.text,
                pages: result.pages
              }
            : f
        ));
      } else {
        throw new Error('PDF extraction failed');
      }
    } catch (error) {
      console.error('PDF extraction error:', error);
      setPdfFiles(prev => prev.map(f => 
        f.id === pdfFile.id 
          ? { 
              ...f, 
              status: 'error', 
              error: error instanceof Error ? error.message : 'Extraction failed'
            }
          : f
      ));
    }
  }, [tenantId, extractionMethod]);

  const handleFileDrop = useCallback((acceptedFiles: File[]) => {
    const newPdfFiles: PDFFile[] = acceptedFiles
      .filter(file => file.type === 'application/pdf')
      .map(file => ({
        id: `pdf_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        name: file.name,
        size: file.size,
        file,
        status: 'uploaded',
        progress: 0
      }));

    setPdfFiles(prev => [...prev, ...newPdfFiles]);
    
    if (newPdfFiles.length > 0) {
      setStep('preview');
      // Start text extraction for each PDF
      newPdfFiles.forEach(pdfFile => extractTextFromPDF(pdfFile));
    }
  }, [extractTextFromPDF]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: handleFileDrop,
    accept: {
      'application/pdf': ['.pdf']
    },
    maxFiles: 5,
    multiple: true
  });

  const extractTextFromPDF = async (pdfFile: PDFFile) => {
    setPdfFiles(prev => prev.map(f => 
      f.id === pdfFile.id 
        ? { ...f, status: 'extracting', progress: 10 }
        : f
    ));

    try {
      const formData = new FormData();
      formData.append('pdf', pdfFile.file);
      formData.append('method', extractionMethod);

      const response = await fetch('/api/kb/extract-pdf', {
        method: 'POST',
        headers: {
          'x-tenant-id': tenantId
        },
        body: formData
      });

      if (response.ok) {
        const result = await response.json();
        
        setPdfFiles(prev => prev.map(f => 
          f.id === pdfFile.id 
            ? { 
                ...f, 
                status: 'completed', 
                progress: 100,
                extractedText: result.text,
                pages: result.pages
              }
            : f
        ));
      } else {
        throw new Error('PDF extraction failed');
      }
    } catch (error) {
      console.error('PDF extraction error:', error);
      setPdfFiles(prev => prev.map(f => 
        f.id === pdfFile.id 
          ? { 
              ...f, 
              status: 'error', 
              error: error instanceof Error ? error.message : 'Extraction failed'
            }
          : f
      ));
    }
  };

  const processPDFFiles = async () => {
    const completedFiles = pdfFiles.filter(f => f.status === 'completed' && f.extractedText);
    
    if (completedFiles.length === 0) {
      return;
    }

    setStep('processing');
    setIsProcessing(true);

    try {
      const processedEntries = [];
      let processed = 0;

      for (const pdfFile of completedFiles) {
        // Split text into chunks if it's too large
        const chunks = splitTextIntoChunks(pdfFile.extractedText!, 2000);
        
        for (let i = 0; i < chunks.length; i++) {
          const entry = {
            title: chunks.length > 1 
              ? `${pdfFile.name} - Part ${i + 1}` 
              : pdfFile.name.replace('.pdf', ''),
            content: chunks[i],
            category,
            description: `${description} (Extracted from PDF: ${pdfFile.name})`,
            source: pdfFile.name,
            source_file: pdfFile.name,
            metadata: {
              original_file: pdfFile.name,
              file_size: pdfFile.size,
              pages: pdfFile.pages,
              chunk_index: i,
              total_chunks: chunks.length,
              extraction_method: extractionMethod,
              upload_method: 'pdf_extraction'
            }
          };

          try {
            const response = await fetch('/api/kb/upload-entry', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-tenant-id': tenantId
              },
              body: JSON.stringify(entry)
            });

            if (response.ok) {
              processedEntries.push(entry);
              processed++;
            }
          } catch (error) {
            console.error('Entry upload error:', error);
          }
        }
      }

      setProcessingResults({
        total: completedFiles.length,
        processed: processedEntries.length,
        chunks: processed,
        failed: completedFiles.length - processedEntries.length
      });

      onUploadComplete?.({
        total: completedFiles.length,
        processed: processedEntries.length,
        type: 'pdf'
      });

    } catch (error) {
      console.error('PDF processing error:', error);
    } finally {
      setIsProcessing(false);
    }
  };

  const splitTextIntoChunks = (text: string, maxLength: number): string[] => {
    const chunks: string[] = [];
    const sentences = text.split(/[.!?]+/);
    let currentChunk = '';

    for (const sentence of sentences) {
      if (currentChunk.length + sentence.length > maxLength && currentChunk) {
        chunks.push(currentChunk.trim());
        currentChunk = sentence;
      } else {
        currentChunk += sentence + '.';
      }
    }

    if (currentChunk.trim()) {
      chunks.push(currentChunk.trim());
    }

    return chunks.filter(chunk => chunk.length > 50); // Filter out very short chunks
  };

  const removePDF = (fileId: string) => {
    setPdfFiles(prev => prev.filter(f => f.id !== fileId));
  };

  const resetModal = () => {
    setPdfFiles([]);
    setStep('upload');
    setIsProcessing(false);
    setProcessingResults(null);
    setCategory('general');
    setDescription('');
    setExtractionMethod('full');
  };

  const closeModal = () => {
    setIsOpen(false);
    setTimeout(resetModal, 300);
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'extracting':
      case 'processing':
        return <Loader2 className="h-4 w-4 animate-spin text-blue-500" />;
      case 'completed':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'error':
        return <AlertCircle className="h-4 w-4 text-red-500" />;
      default:
        return <FileText className="h-4 w-4 text-gray-500" />;
    }
  };

  const renderUploadStep = () => (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="pdf-category">Category</Label>
          <Select value={category} onValueChange={setCategory}>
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
              <SelectItem value="manuals">User Manuals</SelectItem>
              <SelectItem value="research">Research Papers</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="extraction-method">Extraction Method</Label>
          <Select value={extractionMethod} onValueChange={setExtractionMethod}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="full">Full Text Extraction</SelectItem>
              <SelectItem value="structured">Structured Content Only</SelectItem>
              <SelectItem value="smart">Smart Extraction (AI-Enhanced)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="pdf-description">Description</Label>
        <Textarea
          id="pdf-description"
          placeholder="Brief description of the PDF content and its purpose"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
        />
      </div>

      <div
        {...getRootProps()}
        className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
          isDragActive 
            ? 'border-blue-500 bg-blue-50' 
            : 'border-gray-300 hover:border-gray-400'
        }`}
      >
        <input {...getInputProps()} />
        <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
        {isDragActive ? (
          <p className="text-blue-600">Drop the PDF files here...</p>
        ) : (
          <div>
            <p className="text-gray-600 mb-2">
              Drag & drop PDF files here, or click to select
            </p>
            <p className="text-sm text-gray-500">
              Supports multiple PDF files (Max 10MB each, up to 5 files)
            </p>
          </div>
        )}
      </div>
    </div>
  );

  const renderPreviewStep = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="font-medium">PDF Processing Status</h4>
          <p className="text-sm text-gray-500">
            {pdfFiles.length} files • {pdfFiles.filter(f => f.status === 'completed').length} extracted
          </p>
        </div>
      </div>

      <div className="space-y-3 max-h-96 overflow-y-auto">
        {pdfFiles.map((pdfFile) => (
          <Card key={pdfFile.id} className="p-4">
            <div className="flex items-start gap-3">
              <FileText className="h-5 w-5 text-red-500 mt-1" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <h5 className="font-medium truncate">{pdfFile.name}</h5>
                  <div className="flex items-center gap-2">
                    {getStatusIcon(pdfFile.status)}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 w-6 p-0"
                      onClick={() => removePDF(pdfFile.id)}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
                
                <div className="flex items-center gap-4 mt-1 text-xs text-gray-500">
                  <span>{formatFileSize(pdfFile.size)}</span>
                  {pdfFile.pages && <span>{pdfFile.pages} pages</span>}
                </div>

                <Badge variant={
                  pdfFile.status === 'completed' ? 'default' :
                  pdfFile.status === 'error' ? 'destructive' : 'secondary'
                } className="mt-2">
                  {pdfFile.status}
                </Badge>

                {(pdfFile.status === 'extracting' || pdfFile.status === 'processing') && (
                  <Progress value={pdfFile.progress} className="mt-2 h-1" />
                )}

                {pdfFile.error && (
                  <p className="text-xs text-red-500 mt-1">{pdfFile.error}</p>
                )}

                {pdfFile.extractedText && (
                  <div className="mt-3 p-3 bg-gray-50 rounded border">
                    <div className="flex items-center gap-2 mb-2">
                      <Eye className="h-4 w-4" />
                      <span className="text-sm font-medium">Extracted Text Preview</span>
                    </div>
                    <p className="text-xs text-gray-600 line-clamp-3">
                      {pdfFile.extractedText.substring(0, 200)}...
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      {pdfFile.extractedText.length} characters extracted
                    </p>
                  </div>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>

      <div className="flex justify-between">
        <Button variant="outline" onClick={() => setStep('upload')}>
          Back
        </Button>
        <Button 
          onClick={processPDFFiles} 
          disabled={pdfFiles.filter(f => f.status === 'completed').length === 0}
        >
          Process {pdfFiles.filter(f => f.status === 'completed').length} PDFs
          <ArrowRight className="h-4 w-4 ml-2" />
        </Button>
      </div>
    </div>
  );

  const renderProcessingStep = () => (
    <div className="space-y-4 text-center">
      {isProcessing ? (
        <>
          <Loader2 className="h-12 w-12 animate-spin text-blue-500 mx-auto" />
          <div>
            <h4 className="font-medium">Processing PDF Content</h4>
            <p className="text-sm text-gray-500">
              Converting extracted text to knowledge base entries...
            </p>
          </div>
        </>
      ) : (
        <>
          <CheckCircle className="h-12 w-12 text-green-500 mx-auto" />
          <div>
            <h4 className="font-medium">PDF Processing Complete!</h4>
            {processingResults && (
              <div className="mt-4 space-y-2">
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div>
                    <div className="text-2xl font-bold text-blue-600">
                      {processingResults.total}
                    </div>
                    <div className="text-xs text-gray-500">PDFs</div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-green-600">
                      {processingResults.chunks}
                    </div>
                    <div className="text-xs text-gray-500">Entries</div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-purple-600">
                      {processingResults.processed}
                    </div>
                    <div className="text-xs text-gray-500">Processed</div>
                  </div>
                </div>
                <p className="text-sm text-gray-600 mt-2">
                  Content has been extracted and added to the knowledge base for AI training
                </p>
              </div>
            )}
          </div>
          <Button onClick={closeModal}>
            Done
          </Button>
        </>
      )}
    </div>
  );

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="flex items-center gap-2">
          <BookOpen className="h-4 w-4" />
          Upload PDF Documents
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BookOpen className="h-5 w-5" />
            PDF Document Upload & Text Extraction
          </DialogTitle>
        </DialogHeader>
        
        <div className="mt-4">
          {step === 'upload' && renderUploadStep()}
          {step === 'preview' && renderPreviewStep()}
          {step === 'processing' && renderProcessingStep()}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default PDFUploadModal;
