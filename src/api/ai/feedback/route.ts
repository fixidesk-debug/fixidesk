import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const { messageId, feedback, tenantId } = await request.json();

    if (!messageId || !feedback || !tenantId) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // Log feedback for AI improvement
    const feedbackRecord = {
      id: `feedback_${Date.now()}`,
      messageId,
      feedback,
      tenantId,
      timestamp: new Date().toISOString()
    };

    // In production, save to database
    console.log('Feedback recorded:', feedbackRecord);

    // Send to AI orchestrator for learning
    try {
      await fetch(`${process.env.AI_ORCHESTRATOR_URL}/api/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(feedbackRecord)
      });
    } catch (error) {
      console.error('Failed to send feedback to orchestrator:', error);
    }

    return NextResponse.json({
      success: true,
      message: 'Feedback recorded successfully'
    });

  } catch (error) {
    console.error('Feedback API error:', error);
    return NextResponse.json({ error: 'Failed to record feedback' }, { status: 500 });
  }
}
