import { NextRequest, NextResponse } from 'next/server';
import { readFile } from 'fs/promises';

export async function POST(request: NextRequest) {
  try {
    const { fileId, tenantId } = await request.json();

    if (!fileId || !tenantId) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // In production, fetch file details from database
    const fileRecord = {
      id: fileId,
      tenantId,
      path: `/uploads/${tenantId}/${fileId}`,
      type: 'application/pdf'
    };

    // Process file content based on type
    let extractedContent = '';
    
    if (fileRecord.type.includes('pdf')) {
      extractedContent = await processPDF(fileRecord.path);
    } else if (fileRecord.type.includes('text')) {
      extractedContent = await processText(fileRecord.path);
    } else if (fileRecord.type.includes('word') || fileRecord.type.includes('document')) {
      extractedContent = await processDocument(fileRecord.path);
    }

    // Send to AI orchestrator for knowledge base integration
    const response = await fetch(`${process.env.AI_ORCHESTRATOR_URL}/api/knowledge/ingest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenantId,
        fileId,
        content: extractedContent,
        metadata: {
          filename: fileRecord.id,
          type: fileRecord.type,
          processedAt: new Date().toISOString()
        }
      })
    });

    if (response.ok) {
      return NextResponse.json({
        success: true,
        message: 'File processed and added to knowledge base'
      });
    } else {
      throw new Error('Failed to add to knowledge base');
    }

  } catch (error) {
    console.error('Processing error:', error);
    return NextResponse.json({ error: 'Processing failed' }, { status: 500 });
  }
}

async function processPDF(filePath: string): Promise<string> {
  // Mock PDF processing - in production, use pdf-parse or similar
  return `This is extracted content from PDF file at ${filePath}. 
  
  Sample content:
  - Product features and specifications
  - Installation instructions
  - Troubleshooting guide
  - Frequently asked questions
  - Contact information`;
}

async function processText(filePath: string): Promise<string> {
  try {
    const content = await readFile(filePath, 'utf-8');
    return content;
  } catch (error) {
    console.error('Error reading text file:', error);
    return 'Error reading file content';
  }
}

async function processDocument(filePath: string): Promise<string> {
  // Mock document processing - in production, use mammoth for DOCX
  return `This is extracted content from document file at ${filePath}.
  
  Sample content:
  - Company policies and procedures
  - Employee handbook sections
  - Training materials
  - Standard operating procedures
  - Best practices guide`;
}
