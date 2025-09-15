const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const pdfParse = require('pdf-parse');

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../uploads/knowledge-base');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['.pdf', '.docx', '.doc', '.txt', '.csv', '.json', '.md', '.html'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedTypes.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type'), false);
    }
  }
});

// Middleware for authentication (implement as needed)
const authenticateRequest = (req, res, next) => {
  // Add authentication logic here
  next();
};

// Apply authentication to all routes
router.use(authenticateRequest);

// Upload single knowledge base entry (for CSV processing)
router.post('/upload-entry', async (req, res) => {
  try {
    const tenantId = req.headers['x-tenant-id'] || 'default';
    const entry = req.body;

    // Validate required fields
    if (!entry.title || !entry.content) {
      return res.status(400).json({
        success: false,
        error: 'Title and content are required fields'
      });
    }

    // Create knowledge base entry object
    const kbEntry = {
      id: `kb_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      title: entry.title,
      content: entry.content,
      category: entry.category || 'general',
      tags: entry.tags ? entry.tags.split(',').map(tag => tag.trim()) : [],
      source: entry.source || 'csv_upload',
      author: entry.author || 'system',
      url: entry.url || null,
      description: entry.description || '',
      tenant_id: tenantId,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      metadata: {
        source_file: entry.source_file || 'csv_upload',
        upload_method: 'csv',
        processed_at: new Date().toISOString()
      }
    };

    // In a real implementation, save to database
    // For now, simulate successful save
    console.log('Knowledge base entry created:', kbEntry.id);

    res.json({
      success: true,
      entry: kbEntry,
      message: 'Knowledge base entry created successfully'
    });

  } catch (error) {
    console.error('Upload entry error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to create knowledge base entry'
    });
  }
});

// Bulk upload multiple entries
router.post('/upload-bulk', async (req, res) => {
  try {
    const tenantId = req.headers['x-tenant-id'] || 'default';
    const entries = req.body.entries || [];

    if (!Array.isArray(entries) || entries.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Entries array is required and must not be empty'
      });
    }

    const results = {
      total: entries.length,
      processed: 0,
      failed: 0,
      entries: [],
      errors: []
    };

    for (const entry of entries) {
      try {
        // Validate required fields
        if (!entry.title || !entry.content) {
          results.failed++;
          results.errors.push({
            entry: entry.title || 'Unknown',
            error: 'Title and content are required'
          });
          continue;
        }

        // Create knowledge base entry
        const kbEntry = {
          id: `kb_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          title: entry.title,
          content: entry.content,
          category: entry.category || 'general',
          tags: entry.tags ? entry.tags.split(',').map(tag => tag.trim()) : [],
          source: entry.source || 'bulk_upload',
          author: entry.author || 'system',
          url: entry.url || null,
          description: entry.description || '',
          tenant_id: tenantId,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          metadata: {
            source_file: entry.source_file || 'bulk_upload',
            upload_method: 'bulk',
            processed_at: new Date().toISOString()
          }
        };

        // In a real implementation, save to database
        results.processed++;
        results.entries.push(kbEntry);

      } catch (error) {
        results.failed++;
        results.errors.push({
          entry: entry.title || 'Unknown',
          error: error.message
        });
      }
    }

    res.json({
      success: true,
      results,
      message: `Processed ${results.processed} of ${results.total} entries successfully`
    });

  } catch (error) {
    console.error('Bulk upload error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to process bulk upload'
    });
  }
});

// File upload endpoint (existing functionality)
router.post('/upload', upload.array('files', 10), async (req, res) => {
  try {
    const tenantId = req.headers['x-tenant-id'] || 'default';
    const files = req.files;
    const metadata = req.body.metadata ? JSON.parse(req.body.metadata) : {};

    if (!files || files.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'No files uploaded'
      });
    }

    const results = [];

    for (const file of files) {
      try {
        // Process file based on type
        let content = '';
        const ext = path.extname(file.originalname).toLowerCase();

        if (ext === '.txt' || ext === '.md') {
          content = fs.readFileSync(file.path, 'utf8');
        } else if (ext === '.csv') {
          // For CSV files, we'll just store the file path for now
          // The CSV processing is handled by the CSV upload modal
          content = `CSV file: ${file.originalname}`;
        } else {
          content = `File uploaded: ${file.originalname}`;
        }

        const kbEntry = {
          id: `kb_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          title: metadata.originalName || file.originalname,
          content: content,
          category: metadata.category || 'general',
          source: file.originalname,
          tenant_id: tenantId,
          created_at: new Date().toISOString(),
          metadata: {
            ...metadata,
            file_path: file.path,
            file_size: file.size,
            mime_type: file.mimetype,
            upload_method: 'file'
          }
        };

        results.push(kbEntry);

      } catch (error) {
        console.error('File processing error:', error);
      }
    }

    res.json({
      success: true,
      results,
      message: `Processed ${results.length} files successfully`
    });

  } catch (error) {
    console.error('File upload error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to upload files'
    });
  }
});

// Get knowledge base statistics
router.get('/stats', async (req, res) => {
  try {
    const tenantId = req.headers['x-tenant-id'] || 'default';

    // Mock statistics - in a real implementation, query from database
    const stats = {
      total_entries: 247,
      total_size: 15728640, // ~15MB
      content_types: {
        'text/plain': 45,
        'application/pdf': 32,
        'text/csv': 28,
        'application/json': 15,
        'text/markdown': 12,
        'other': 115
      },
      last_updated: new Date().toISOString(),
      categories: {
        'general': 89,
        'product': 67,
        'support': 45,
        'faq': 23,
        'policies': 15,
        'training': 8
      }
    };

    res.json({
      success: true,
      stats
    });

  } catch (error) {
    console.error('Stats error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to fetch statistics'
    });
  }
});

// Search knowledge base entries
router.get('/search', async (req, res) => {
  try {
    const tenantId = req.headers['x-tenant-id'] || 'default';
    const query = req.query.q || '';
    const topK = parseInt(req.query.topK) || 10;

    if (!query.trim()) {
      return res.json({
        success: true,
        results: []
      });
    }

    // Mock search results - in a real implementation, use vector search
    const mockResults = [
      {
        id: 'kb_1',
        title: 'Getting Started Guide',
        meta: {
          summary: 'Complete guide to getting started with our platform including setup, configuration, and first steps.',
          category: 'product',
          score: 0.95
        },
        source_url: 'getting-started.pdf'
      },
      {
        id: 'kb_2',
        title: 'Troubleshooting Common Issues',
        meta: {
          summary: 'Solutions to frequently encountered problems and their step-by-step resolution process.',
          category: 'support',
          score: 0.87
        },
        source_url: 'troubleshooting.md'
      },
      {
        id: 'kb_3',
        title: 'API Documentation',
        meta: {
          summary: 'Comprehensive API reference with examples, authentication, and best practices.',
          category: 'product',
          score: 0.82
        },
        source_url: 'api-docs.html'
      }
    ].filter(result => 
      result.title.toLowerCase().includes(query.toLowerCase()) ||
      result.meta.summary.toLowerCase().includes(query.toLowerCase())
    ).slice(0, topK);

    res.json({
      success: true,
      results: mockResults,
      query,
      total: mockResults.length
    });

  } catch (error) {
    console.error('Search error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Search failed'
    });
  }
});

// Delete knowledge base entry
router.delete('/entry/:id', async (req, res) => {
  try {
    const tenantId = req.headers['x-tenant-id'] || 'default';
    const entryId = req.params.id;

    // In a real implementation, delete from database
    console.log(`Deleting knowledge base entry: ${entryId} for tenant: ${tenantId}`);

    res.json({
      success: true,
      message: 'Knowledge base entry deleted successfully'
    });

  } catch (error) {
    console.error('Delete error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to delete entry'
    });
  }
});

// Train AI with knowledge base content
router.post('/train-conversations', async (req, res) => {
  try {
    const tenantId = req.headers['x-tenant-id'] || 'default';
    const limit = req.body.limit || 1000;

    // Mock training process
    console.log(`Training AI with knowledge base content for tenant: ${tenantId}, limit: ${limit}`);

    // Simulate training delay
    await new Promise(resolve => setTimeout(resolve, 2000));

    res.json({
      success: true,
      message: 'AI training completed successfully',
      processed_entries: Math.min(limit, 247),
      training_time: '2.3s'
    });

  } catch (error) {
    console.error('Training error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'AI training failed'
    });
  }
});

// PDF text extraction endpoint
router.post('/extract-pdf', upload.single('pdf'), async (req, res) => {
  try {
    const tenantId = req.headers['x-tenant-id'] || 'default';
    const method = req.body.method || 'full';
    
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'No PDF file uploaded'
      });
    }

    const pdfBuffer = fs.readFileSync(req.file.path);
    
    // Extract text from PDF
    const pdfData = await pdfParse(pdfBuffer, {
      // PDF parsing options based on method
      max: method === 'structured' ? 50 : undefined, // Limit pages for structured extraction
      version: 'v1.10.100'
    });

    let extractedText = pdfData.text;
    
    // Apply different extraction methods
    if (method === 'structured') {
      // Extract only structured content (headings, lists, etc.)
      extractedText = extractStructuredContent(pdfData.text);
    } else if (method === 'smart') {
      // AI-enhanced extraction (placeholder for future AI processing)
      extractedText = enhanceTextExtraction(pdfData.text);
    }

    // Clean up uploaded file
    fs.unlinkSync(req.file.path);

    res.json({
      success: true,
      text: extractedText,
      pages: pdfData.numpages,
      info: pdfData.info,
      metadata: {
        extraction_method: method,
        file_size: req.file.size,
        original_name: req.file.originalname,
        extracted_at: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('PDF extraction error:', error);
    
    // Clean up file on error
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    
    res.status(500).json({
      success: false,
      error: error.message || 'PDF text extraction failed'
    });
  }
});

// Helper function to extract structured content
function extractStructuredContent(text) {
  const lines = text.split('\n');
  const structuredLines = [];
  
  for (const line of lines) {
    const trimmed = line.trim();
    
    // Keep headings, bullet points, numbered lists, and substantial content
    if (
      trimmed.length > 10 && (
        /^[A-Z][^.]*$/.test(trimmed) || // Potential headings
        /^[\d\w]\.|^[-•*]/.test(trimmed) || // Lists
        /^[A-Z].*[.!?]$/.test(trimmed) // Complete sentences
      )
    ) {
      structuredLines.push(trimmed);
    }
  }
  
  return structuredLines.join('\n');
}

// Helper function for AI-enhanced extraction
function enhanceTextExtraction(text) {
  // Remove excessive whitespace and clean up formatting
  let enhanced = text
    .replace(/\s+/g, ' ') // Multiple spaces to single space
    .replace(/\n\s*\n/g, '\n\n') // Multiple newlines to double newline
    .replace(/([.!?])\s*([A-Z])/g, '$1\n\n$2') // Add paragraph breaks after sentences
    .trim();
  
  // Remove common PDF artifacts
  enhanced = enhanced
    .replace(/Page \d+ of \d+/gi, '') // Page numbers
    .replace(/\d{1,2}\/\d{1,2}\/\d{2,4}/g, '') // Dates that might be headers/footers
    .replace(/^\s*\d+\s*$/gm, '') // Standalone page numbers
    .trim();
  
  return enhanced;
}

// Health check
router.get('/health', (req, res) => {
  res.json({
    success: true,
    status: 'healthy',
    service: 'knowledge-base-api',
    timestamp: new Date().toISOString()
  });
});

module.exports = router;
