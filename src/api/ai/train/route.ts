import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const { tenantId, files } = await request.json();

    if (!tenantId || !files || !Array.isArray(files)) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // Send training request to AI orchestrator
    const response = await fetch(`${process.env.AI_ORCHESTRATOR_URL}/api/ai/train`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenantId,
        files,
        trainingType: 'knowledge_base_update',
        timestamp: new Date().toISOString()
      })
    });

    if (response.ok) {
      const result = await response.json();
      
      return NextResponse.json({
        success: true,
        trainingId: result.trainingId,
        message: 'AI training initiated successfully',
        estimatedTime: '5-10 minutes'
      });
    } else {
      throw new Error('Training request failed');
    }

  } catch (error) {
    console.error('AI training error:', error);
    return NextResponse.json({ 
      error: 'Training initiation failed',
      message: 'Please try again or contact support'
    }, { status: 500 });
  }
}
