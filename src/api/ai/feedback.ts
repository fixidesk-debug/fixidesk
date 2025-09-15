// Feedback API endpoint for AI chat responses

interface FeedbackRequest {
  messageId: string;
  feedback: 'positive' | 'negative';
  tenantId: string;
  comment?: string;
}

interface FeedbackResponse {
  success: boolean;
  error?: string;
}

export default async function handler(
  req: any,
  res: any
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    const { messageId, feedback, tenantId, comment }: FeedbackRequest = req.body;

    if (!messageId || !feedback || !tenantId) {
      return res.status(400).json({ 
        success: false, 
        error: 'Message ID, feedback, and tenant ID are required' 
      });
    }

    // Send feedback to AI Orchestrator
    const orchestratorResponse = await fetch('http://localhost:8787/api/ai/feedback', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-tenant-id': tenantId
      },
      body: JSON.stringify({
        messageId,
        feedback,
        comment,
        timestamp: new Date().toISOString()
      })
    });

    if (!orchestratorResponse.ok) {
      throw new Error(`AI Orchestrator error: ${orchestratorResponse.statusText}`);
    }

    const result = await orchestratorResponse.json();

    res.status(200).json({
      success: result.success || true
    });

  } catch (error) {
    console.error('AI Feedback API error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to record feedback'
    });
  }
}
