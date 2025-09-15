import { NextRequest, NextResponse } from 'next/server';
import { writeFile } from 'fs/promises';
import { join } from 'path';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const tenantId = formData.get('tenantId') as string;
    const category = formData.get('category') as string;
    const description = formData.get('description') as string;

    if (!file || !tenantId) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // Create unique filename
    const timestamp = Date.now();
    const filename = `${timestamp}-${file.name}`;
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Save file to uploads directory
    const uploadDir = join(process.cwd(), 'uploads', tenantId);
    const filePath = join(uploadDir, filename);
    
    // Ensure directory exists
    await writeFile(filePath, buffer);

    // Store file metadata in database
    const fileRecord = {
      id: `file_${timestamp}`,
      tenantId,
      originalName: file.name,
      filename,
      path: filePath,
      size: file.size,
      type: file.type,
      category,
      description,
      status: 'uploaded',
      uploadedAt: new Date().toISOString()
    };

    // In production, save to database
    console.log('File uploaded:', fileRecord);

    return NextResponse.json({
      success: true,
      fileId: fileRecord.id,
      message: 'File uploaded successfully'
    });

  } catch (error) {
    console.error('Upload error:', error);
    return NextResponse.json({ error: 'Upload failed' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const tenantId = searchParams.get('tenantId');

  if (!tenantId) {
    return NextResponse.json({ error: 'Tenant ID required' }, { status: 400 });
  }

  try {
    // In production, fetch from database
    const files = [
      {
        id: 'file_1',
        name: 'Product Documentation.pdf',
        size: 2048576,
        category: 'product',
        status: 'processed',
        uploadedAt: '2024-01-15T10:30:00Z'
      },
      {
        id: 'file_2',
        name: 'FAQ Database.docx',
        size: 1024000,
        category: 'faq',
        status: 'processed',
        uploadedAt: '2024-01-14T16:45:00Z'
      }
    ];

    return NextResponse.json({
      success: true,
      files
    });

  } catch (error) {
    console.error('Error fetching files:', error);
    return NextResponse.json({ error: 'Failed to fetch files' }, { status: 500 });
  }
}
