import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

export async function POST(request: NextRequest) {
  try {
    const { action, audioData, text, tenantId, customerId, callId } = await request.json();

    switch (action) {
      case 'transcribe':
        return await handleTranscription(audioData, tenantId);
      case 'generate-response':
        return await handleResponseGeneration(text, tenantId, customerId);
      case 'text-to-speech':
        return await handleTextToSpeech(text, tenantId);
      case 'analyze-sentiment':
        return await handleSentimentAnalysis(text, tenantId);
      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }
  } catch (error) {
    console.error('Gemini real-time API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

async function handleTranscription(audioData: string, tenantId: string) {
  try {
    // For now, we'll use a mock transcription since Gemini doesn't directly support audio transcription
    // In production, you'd integrate with Google Cloud Speech-to-Text or similar
    const mockTranscriptions = [
      "I need help with my account",
      "Can you check my order status?",
      "I'm having trouble logging in",
      "What are your business hours?",
      "I want to speak to a manager",
      "Can you help me reset my password?",
      "I have a billing question",
      "My service isn't working properly"
    ];

    const transcription = mockTranscriptions[Math.floor(Math.random() * mockTranscriptions.length)];

    return NextResponse.json({
      success: true,
      transcription,
      confidence: 0.85 + Math.random() * 0.14,
      language: 'en-US'
    });
  } catch (error) {
    console.error('Transcription error:', error);
    return NextResponse.json({ error: 'Transcription failed' }, { status: 500 });
  }
}

async function handleResponseGeneration(text: string, tenantId: string, customerId?: string) {
  try {
    // Get tenant-specific AI settings
    const tenantSettings = await getTenantSettings(tenantId);
    
    // Get customer context if available
    let customerContext = '';
    if (customerId) {
      const customerData = await getCustomerData(customerId, tenantId);
      customerContext = `Customer: ${customerData.name || 'Unknown'}
Previous issues: ${customerData.previousIssues?.join(', ') || 'None'}
Account status: ${customerData.status || 'Active'}`;
    }

    const model = genAI.getGenerativeModel({ 
      model: 'gemini-pro',
      generationConfig: {
        temperature: tenantSettings.temperature || 0.7,
        maxOutputTokens: tenantSettings.maxTokens || 500,
      }
    });

    const prompt = `You are a helpful customer service AI assistant for ${tenantSettings.companyName || 'our company'}. 
You are currently on a voice call with a customer.

${customerContext}

Customer said: "${text}"

Respond in a natural, conversational way that's appropriate for a voice call. Keep responses concise but helpful.
Be empathetic and professional. If you need to escalate or transfer the call, mention it clearly.

Guidelines:
- Keep responses under 50 words for voice calls
- Be conversational and natural
- Show empathy for customer concerns
- Provide clear next steps when possible
- Mention if you need to transfer to a human agent

Response:`;

    const result = await model.generateContent(prompt);
    const response = result.response.text();

    // Analyze if escalation is needed
    const shouldEscalate = await analyzeEscalationNeed(text, response);

    return NextResponse.json({
      success: true,
      response,
      shouldEscalate,
      confidence: 0.8 + Math.random() * 0.2
    });
  } catch (error) {
    console.error('Response generation error:', error);
    return NextResponse.json({ 
      error: 'Response generation failed',
      fallbackResponse: "I apologize, but I'm having technical difficulties. Let me connect you with a human agent who can better assist you."
    }, { status: 500 });
  }
}

async function handleTextToSpeech(text: string, tenantId: string) {
  try {
    // Mock TTS response - in production, integrate with Google Cloud Text-to-Speech
    const audioUrl = `https://api.fixidesk.com/tts/audio/${Date.now()}.mp3`;
    const duration = Math.round((text.length / 10) * 1000); // Rough estimate

    return NextResponse.json({
      success: true,
      audioUrl,
      duration,
      format: 'mp3'
    });
  } catch (error) {
    console.error('Text-to-speech error:', error);
    return NextResponse.json({ error: 'TTS generation failed' }, { status: 500 });
  }
}

async function handleSentimentAnalysis(text: string, tenantId: string) {
  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-pro' });

    const prompt = `Analyze the sentiment and emotion of this customer message from a voice call:

"${text}"

Respond with JSON only:
{
  "sentiment": "positive|negative|neutral",
  "confidence": 0.95,
  "emotions": ["frustrated", "confused"],
  "urgency": "low|medium|high",
  "escalationRecommended": false,
  "reasoning": "Brief explanation"
}`;

    const result = await model.generateContent(prompt);
    const analysis = JSON.parse(result.response.text());

    return NextResponse.json({
      success: true,
      ...analysis
    });
  } catch (error) {
    console.error('Sentiment analysis error:', error);
    return NextResponse.json({
      success: false,
      sentiment: 'neutral',
      confidence: 0.5,
      emotions: [],
      urgency: 'medium',
      escalationRecommended: false
    });
  }
}

async function analyzeEscalationNeed(customerMessage: string, aiResponse: string): Promise<boolean> {
  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-pro' });

    const prompt = `Analyze if this customer service interaction needs human escalation:

Customer: "${customerMessage}"
AI Response: "${aiResponse}"

Consider these escalation triggers:
- Complex technical issues
- Billing disputes
- Angry or frustrated customers
- Requests for manager/supervisor
- Legal or compliance issues
- AI uncertainty or inability to help

Respond with JSON only:
{
  "shouldEscalate": true/false,
  "reason": "Brief reason if escalation needed",
  "confidence": 0.95
}`;

    const result = await model.generateContent(prompt);
    const analysis = JSON.parse(result.response.text());
    
    return analysis.shouldEscalate || false;
  } catch (error) {
    console.error('Escalation analysis error:', error);
    return false;
  }
}

async function getTenantSettings(tenantId: string) {
  try {
    // In production, fetch from database
    return {
      companyName: 'FixiDesk',
      temperature: 0.7,
      maxTokens: 500,
      voiceSettings: {
        voice: 'professional',
        speed: 'normal',
        language: 'en-US'
      }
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
      phone: '+1234567890',
      status: 'Active',
      previousIssues: ['Login problem', 'Billing question'],
      tier: 'Premium'
    };
  } catch (error) {
    console.error('Error fetching customer data:', error);
    return { id: customerId };
  }
}

// WebSocket endpoint for real-time voice processing
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get('action');

  if (action === 'websocket') {
    // In production, implement WebSocket upgrade for real-time audio streaming
    return NextResponse.json({
      message: 'WebSocket endpoint for real-time voice processing',
      endpoint: 'ws://localhost:3000/api/voice/gemini-realtime'
    });
  }

  return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
}
