// Chat API endpoint for AI responses

interface ChatRequest {
  tenantId: string;
  customerId?: string;
  message: string;
  conversationHistory?: Array<{
    id: string;
    type: 'user' | 'ai';
    content: string;
    timestamp: string;
  }>;
}

interface ChatResponse {
  success: boolean;
  response?: string;
  confidence?: number;
  error?: string;
  conversationId?: string;
  messageId?: string;
}

export default async function handler(
  req: any,
  res: any
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    const { tenantId, customerId, message, conversationHistory }: ChatRequest = req.body;

    if (!tenantId || !message) {
      return res.status(400).json({ 
        success: false, 
        error: 'Tenant ID and message are required' 
      });
    }

    // Call AI Orchestrator for chat processing
    const orchestratorResponse = await fetch('http://localhost:8787/api/ai/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-tenant-id': tenantId
      },
      body: JSON.stringify({
        message,
        customerId,
        conversationHistory: conversationHistory?.slice(-10) // Last 10 messages for context
      })
    });

    if (!orchestratorResponse.ok) {
      throw new Error(`AI Orchestrator error: ${orchestratorResponse.statusText}`);
    }

    const aiResult = await orchestratorResponse.json();

    if (!aiResult.success) {
      throw new Error(aiResult.error || 'AI processing failed');
    }

    // Return AI response
    res.status(200).json({
      success: true,
      response: aiResult.response,
      confidence: aiResult.confidence || 0.8,
      conversationId: aiResult.conversationId,
      messageId: aiResult.messageId
    });

  } catch (error) {
    console.error('AI Chat API error:', error);
    
    // Fallback response
    res.status(200).json({
      success: true,
      response: "I apologize, but I'm experiencing technical difficulties. Please try again or contact our support team for assistance.",
      confidence: 0.1
    });
  }
}
