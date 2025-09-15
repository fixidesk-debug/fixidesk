import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

export async function POST(request: NextRequest) {
  try {
    const { tenantId, customerId, message, conversationHistory } = await request.json();

    // Get tenant-specific AI settings and knowledge base
    const [tenantSettings, customerData, knowledgeContext] = await Promise.all([
      getTenantSettings(tenantId),
      customerId ? getCustomerData(customerId, tenantId) : null,
      searchKnowledgeBase(message, tenantId)
    ]);

    const model = genAI.getGenerativeModel({ 
      model: 'gemini-pro',
      generationConfig: {
        temperature: tenantSettings.temperature || 0.7,
        maxOutputTokens: tenantSettings.maxTokens || 1000,
      }
    });

    // Build context-aware prompt
    const prompt = buildChatPrompt(message, conversationHistory, customerData, knowledgeContext, tenantSettings);

    const result = await model.generateContent(prompt);
    const response = result.response.text();

    // Analyze response quality and determine if escalation is needed
    const analysis = await analyzeResponse(message, response, customerData);

    // Log interaction for learning
    await logInteraction(tenantId, customerId, message, response, analysis);

    return NextResponse.json({
      success: true,
      response,
      confidence: analysis.confidence,
      shouldEscalate: analysis.shouldEscalate,
      suggestedActions: analysis.suggestedActions,
      knowledgeUsed: knowledgeContext.length > 0
    });

  } catch (error) {
    console.error('AI Chat error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to generate response',
      response: "I apologize, but I'm experiencing technical difficulties. Please try again or contact our support team for immediate assistance."
    }, { status: 500 });
  }
}

function buildChatPrompt(message: string, history: any[], customerData: any, knowledge: any[], tenantSettings: any) {
  const companyName = tenantSettings.companyName || 'our company';
  const systemPrompt = tenantSettings.systemPrompt || 'You are a helpful customer service AI assistant.';
  
  let prompt = `${systemPrompt}

Company: ${companyName}
Current time: ${new Date().toISOString()}

`;

  // Add customer context if available
  if (customerData) {
    prompt += `Customer Information:
- Name: ${customerData.name}
- Email: ${customerData.email}
- Account Status: ${customerData.status}
- Customer Tier: ${customerData.tier}
- Previous Issues: ${customerData.previousIssues?.join(', ') || 'None'}

`;
  }

  // Add knowledge base context
  if (knowledge.length > 0) {
    prompt += `Relevant Knowledge Base Information:
${knowledge.map(k => `- ${k.content}`).join('\n')}

`;
  }

  // Add conversation history
  if (history && history.length > 0) {
    prompt += `Recent Conversation:
${history.slice(-5).map(h => `${h.type === 'user' ? 'Customer' : 'Assistant'}: ${h.content}`).join('\n')}

`;
  }

  prompt += `Current Customer Message: "${message}"

Instructions:
- Be helpful, professional, and empathetic
- Use the knowledge base information when relevant
- Keep responses concise but complete
- If you cannot help with something, clearly explain limitations
- Suggest next steps when appropriate
- If the issue seems complex or urgent, recommend human assistance

Response:`;

  return prompt;
}

async function analyzeResponse(customerMessage: string, aiResponse: string, customerData: any) {
  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-pro' });

    const analysisPrompt = `Analyze this customer service interaction:

Customer: "${customerMessage}"
AI Response: "${aiResponse}"
Customer Tier: ${customerData?.tier || 'Standard'}

Evaluate:
1. Response quality and helpfulness (0-1)
2. Whether escalation to human is needed
3. Suggested follow-up actions

Consider escalation if:
- Complex technical issues
- Billing/payment disputes
- Customer frustration/anger
- Legal/compliance matters
- AI uncertainty

Respond with JSON:
{
  "confidence": 0.85,
  "shouldEscalate": false,
  "escalationReason": "",
  "suggestedActions": ["action1", "action2"],
  "sentiment": "positive|neutral|negative",
  "urgency": "low|medium|high"
}`;

    const result = await model.generateContent(analysisPrompt);
    return JSON.parse(result.response.text());
  } catch (error) {
    console.error('Response analysis error:', error);
    return {
      confidence: 0.7,
      shouldEscalate: false,
      suggestedActions: [],
      sentiment: 'neutral',
      urgency: 'medium'
    };
  }
}

async function getTenantSettings(tenantId: string) {
  try {
    // In production, fetch from database
    return {
      companyName: 'FixiDesk',
      temperature: 0.7,
      maxTokens: 1000,
      systemPrompt: 'You are a helpful customer service AI assistant for FixiDesk. Be professional, empathetic, and provide accurate information.',
      escalationThreshold: 0.3
    };
  } catch (error) {
    console.error('Error fetching tenant settings:', error);
    return {};
  }
}

async function getCustomerData(customerId: string, tenantId: string) {
  try {
    // In production, fetch from database
    return {
      id: customerId,
      name: 'John Doe',
      email: 'john@example.com',
      status: 'Active',
      tier: 'Premium',
      previousIssues: ['Login problem', 'Billing question'],
      lastContact: new Date().toISOString()
    };
  } catch (error) {
    console.error('Error fetching customer data:', error);
    return null;
  }
}

async function searchKnowledgeBase(query: string, tenantId: string) {
  try {
    const response = await fetch(`${process.env.AI_ORCHESTRATOR_URL}/api/knowledge/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenantId,
        query,
        limit: 3
      })
    });

    if (response.ok) {
      const data = await response.json();
      return data.results || [];
    }
    
    return [];
  } catch (error) {
    console.error('Knowledge base search error:', error);
    return [];
  }
}

async function logInteraction(tenantId: string, customerId: string | undefined, message: string, response: string, analysis: any) {
  try {
    await fetch(`${process.env.AI_ORCHESTRATOR_URL}/api/interactions/log`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenantId,
        customerId,
        channel: 'chat',
        customerMessage: message,
        aiResponse: response,
        confidence: analysis.confidence,
        sentiment: analysis.sentiment,
        escalated: analysis.shouldEscalate,
        timestamp: new Date().toISOString()
      })
    });
  } catch (error) {
    console.error('Error logging interaction:', error);
  }
}
