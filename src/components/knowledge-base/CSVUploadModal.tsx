import React, { useState, useCallback, useMemo } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { 
  FileSpreadsheet, 
  Upload, 
  Eye, 
  Settings, 
  CheckCircle, 
  AlertCircle,
  Loader2,
  Download,
  X,
  ArrowRight
} from 'lucide-react';
import { useDropzone } from 'react-dropzone';
import Papa from 'papaparse';

interface CSVRow {
  [key: string]: string;
}

interface ColumnMapping {
  csvColumn: string;
  kbField: string;
  required: boolean;
}

interface CSVUploadModalProps {
  tenantId: string;
  onUploadComplete?: (results: any) => void;
}

const CSVUploadModal: React.FC<CSVUploadModalProps> = ({
  tenantId,
  onUploadComplete
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvData, setCsvData] = useState<CSVRow[]>([]);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [step, setStep] = useState<'upload' | 'preview' | 'mapping' | 'processing'>('upload');
  const [columnMappings, setColumnMappings] = useState<ColumnMapping[]>([]);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingResults, setProcessingResults] = useState<any>(null);
  const [selectedRows, setSelectedRows] = useState<Set<number>>(new Set());
  const [category, setCategory] = useState('general');
  const [description, setDescription] = useState('');

  // Knowledge base field options
  const kbFields = [
    { value: 'title', label: 'Title', required: true },
    { value: 'content', label: 'Content', required: true },
    { value: 'category', label: 'Category', required: false },
    { value: 'tags', label: 'Tags', required: false },
    { value: 'source', label: 'Source', required: false },
    { value: 'author', label: 'Author', required: false },
    { value: 'url', label: 'URL', required: false },
    { value: 'description', label: 'Description', required: false }
  ];

  const handleFileDrop = useCallback((acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (file && file.type === 'text/csv') {
      setCsvFile(file);
      
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          if (results.data && results.data.length > 0) {
            setCsvData(results.data as CSVRow[]);
            setCsvHeaders(Object.keys(results.data[0] as CSVRow));
            setSelectedRows(new Set(Array.from({ length: results.data.length }, (_, i) => i)));
            setStep('preview');
            
            // Auto-generate column mappings based on common field names
            const autoMappings: ColumnMapping[] = [];
            const headers = Object.keys(results.data[0] as CSVRow);
            
            headers.forEach(header => {
              const lowerHeader = header.toLowerCase();
              let kbField = '';
              
              if (lowerHeader.includes('title') || lowerHeader.includes('name')) {
                kbField = 'title';
              } else if (lowerHeader.includes('content') || lowerHeader.includes('description') || lowerHeader.includes('text')) {
                kbField = 'content';
              } else if (lowerHeader.includes('category') || lowerHeader.includes('type')) {
                kbField = 'category';
              } else if (lowerHeader.includes('tag')) {
                kbField = 'tags';
              } else if (lowerHeader.includes('source') || lowerHeader.includes('origin')) {
                kbField = 'source';
              } else if (lowerHeader.includes('author') || lowerHeader.includes('creator')) {
                kbField = 'author';
              } else if (lowerHeader.includes('url') || lowerHeader.includes('link')) {
                kbField = 'url';
              }
              
              autoMappings.push({
                csvColumn: header,
                kbField,
                required: kbField === 'title' || kbField === 'content'
              });
            });
            
            setColumnMappings(autoMappings);
          }
        },
        error: (error) => {
          console.error('CSV parsing error:', error);
        }
      });
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: handleFileDrop,
    accept: {
      'text/csv': ['.csv']
    },
    maxFiles: 1,
    multiple: false
  });

  const toggleRowSelection = (rowIndex: number) => {
    const newSelection = new Set(selectedRows);
    if (newSelection.has(rowIndex)) {
      newSelection.delete(rowIndex);
    } else {
      newSelection.add(rowIndex);
    }
    setSelectedRows(newSelection);
  };

  const toggleAllRows = () => {
    if (selectedRows.size === csvData.length) {
      setSelectedRows(new Set());
    } else {
      setSelectedRows(new Set(Array.from({ length: csvData.length }, (_, i) => i)));
    }
  };

  const updateColumnMapping = (csvColumn: string, kbField: string) => {
    setColumnMappings(prev => prev.map(mapping => 
      mapping.csvColumn === csvColumn 
        ? { ...mapping, kbField }
        : mapping
    ));
  };

  const validateMappings = () => {
    const requiredFields = kbFields.filter(field => field.required).map(field => field.value);
    const mappedFields = columnMappings.filter(mapping => mapping.kbField).map(mapping => mapping.kbField);
    
    return requiredFields.every(field => mappedFields.includes(field));
  };

  const processCSVData = async () => {
    if (!validateMappings()) {
      return;
    }

    setStep('processing');
    setIsProcessing(true);
    setUploadProgress(0);

    try {
      const selectedData = csvData.filter((_, index) => selectedRows.has(index));
      const processedData = selectedData.map(row => {
        const kbEntry: any = {
          category,
          description,
          source_file: csvFile?.name || 'csv_upload'
        };

        columnMappings.forEach(mapping => {
          if (mapping.kbField && row[mapping.csvColumn]) {
            kbEntry[mapping.kbField] = row[mapping.csvColumn];
          }
        });

        return kbEntry;
      });

      // Simulate processing progress
      const totalEntries = processedData.length;
      let processed = 0;

      for (const entry of processedData) {
        // Simulate API call to upload each entry
        await new Promise(resolve => setTimeout(resolve, 100));
        
        try {
          const response = await fetch('/api/kb/upload-entry', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-tenant-id': tenantId
            },
            body: JSON.stringify(entry)
          });

          if (!response.ok) {
            throw new Error(`Failed to upload entry: ${entry.title || 'Unknown'}`);
          }

          processed++;
          setUploadProgress((processed / totalEntries) * 100);
        } catch (error) {
          console.error('Entry upload error:', error);
        }
      }

      setProcessingResults({
        total: totalEntries,
        processed,
        failed: totalEntries - processed
      });

      onUploadComplete?.({
        total: totalEntries,
        processed,
        failed: totalEntries - processed
      });

    } catch (error) {
      console.error('CSV processing error:', error);
    } finally {
      setIsProcessing(false);
    }
  };

  const resetModal = () => {
    setCsvFile(null);
    setCsvData([]);
    setCsvHeaders([]);
    setStep('upload');
    setColumnMappings([]);
    setUploadProgress(0);
    setIsProcessing(false);
    setProcessingResults(null);
    setSelectedRows(new Set());
    setCategory('general');
    setDescription('');
  };

  const closeModal = () => {
    setIsOpen(false);
    setTimeout(resetModal, 300); // Reset after modal close animation
  };

  const previewData = useMemo(() => {
    return csvData.slice(0, 5); // Show first 5 rows for preview
  }, [csvData]);

  const renderUploadStep = () => (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="csv-category">Category</Label>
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
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="csv-description">Description</Label>
          <Input
            id="csv-description"
            placeholder="Brief description of the CSV data"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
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
        <FileSpreadsheet className="h-12 w-12 text-gray-400 mx-auto mb-4" />
        {isDragActive ? (
          <p className="text-blue-600">Drop the CSV file here...</p>
        ) : (
          <div>
            <p className="text-gray-600 mb-2">
              Drag & drop a CSV file here, or click to select
            </p>
            <p className="text-sm text-gray-500">
              Supports CSV files with headers (Max 10MB)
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
          <h4 className="font-medium">CSV Preview</h4>
          <p className="text-sm text-gray-500">
            {csvData.length} rows found • {selectedRows.size} selected
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Checkbox
            checked={selectedRows.size === csvData.length}
            onCheckedChange={toggleAllRows}
          />
          <Label>Select All</Label>
        </div>
      </div>

      <div className="border rounded-lg overflow-hidden">
        <div className="overflow-x-auto max-h-64">
          <table className="w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="p-2 text-left">Select</th>
                {csvHeaders.map(header => (
                  <th key={header} className="p-2 text-left font-medium">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {previewData.map((row, index) => (
                <tr key={index} className="border-t">
                  <td className="p-2">
                    <Checkbox
                      checked={selectedRows.has(index)}
                      onCheckedChange={() => toggleRowSelection(index)}
                    />
                  </td>
                  {csvHeaders.map(header => (
                    <td key={header} className="p-2 max-w-32 truncate">
                      {row[header]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex justify-between">
        <Button variant="outline" onClick={() => setStep('upload')}>
          Back
        </Button>
        <Button onClick={() => setStep('mapping')} disabled={selectedRows.size === 0}>
          Configure Mapping
          <ArrowRight className="h-4 w-4 ml-2" />
        </Button>
      </div>
    </div>
  );

  const renderMappingStep = () => (
    <div className="space-y-4">
      <div>
        <h4 className="font-medium mb-2">Column Mapping</h4>
        <p className="text-sm text-gray-500">
          Map your CSV columns to knowledge base fields
        </p>
      </div>

      <div className="space-y-3">
        {columnMappings.map(mapping => (
          <div key={mapping.csvColumn} className="flex items-center gap-4 p-3 border rounded-lg">
            <div className="flex-1">
              <div className="font-medium text-sm">{mapping.csvColumn}</div>
              <div className="text-xs text-gray-500">CSV Column</div>
            </div>
            <ArrowRight className="h-4 w-4 text-gray-400" />
            <div className="flex-1">
              <Select
                value={mapping.kbField}
                onValueChange={(value) => updateColumnMapping(mapping.csvColumn, value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select field..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Skip this column</SelectItem>
                  {kbFields.map(field => (
                    <SelectItem key={field.value} value={field.value}>
                      {field.label}
                      {field.required && <Badge variant="destructive" className="ml-2">Required</Badge>}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        ))}
      </div>

      {!validateMappings() && (
        <div className="flex items-center gap-2 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
          <AlertCircle className="h-4 w-4 text-yellow-600" />
          <p className="text-sm text-yellow-800">
            Please map all required fields (Title and Content) to continue.
          </p>
        </div>
      )}

      <div className="flex justify-between">
        <Button variant="outline" onClick={() => setStep('preview')}>
          Back
        </Button>
        <Button 
          onClick={processCSVData} 
          disabled={!validateMappings() || selectedRows.size === 0}
        >
          Process {selectedRows.size} Entries
          <Upload className="h-4 w-4 ml-2" />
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
            <h4 className="font-medium">Processing CSV Data</h4>
            <p className="text-sm text-gray-500">
              Uploading entries to knowledge base...
            </p>
          </div>
          <Progress value={uploadProgress} className="w-full" />
          <p className="text-sm text-gray-600">
            {Math.round(uploadProgress)}% complete
          </p>
        </>
      ) : (
        <>
          <CheckCircle className="h-12 w-12 text-green-500 mx-auto" />
          <div>
            <h4 className="font-medium">Upload Complete!</h4>
            {processingResults && (
              <div className="mt-4 space-y-2">
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div>
                    <div className="text-2xl font-bold text-blue-600">
                      {processingResults.total}
                    </div>
                    <div className="text-xs text-gray-500">Total</div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-green-600">
                      {processingResults.processed}
                    </div>
                    <div className="text-xs text-gray-500">Processed</div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-red-600">
                      {processingResults.failed}
                    </div>
                    <div className="text-xs text-gray-500">Failed</div>
                  </div>
                </div>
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
          <FileSpreadsheet className="h-4 w-4" />
          Upload CSV Data
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5" />
            CSV Knowledge Base Upload
          </DialogTitle>
        </DialogHeader>
        
        <div className="mt-4">
          {step === 'upload' && renderUploadStep()}
          {step === 'preview' && renderPreviewStep()}
          {step === 'mapping' && renderMappingStep()}
          {step === 'processing' && renderProcessingStep()}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default CSVUploadModal;
