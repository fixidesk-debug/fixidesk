import { NextRequest, NextResponse } from 'next/server';
import twilio from 'twilio';

const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const twilioPhoneNumber = process.env.TWILIO_PHONE_NUMBER;

const client = twilio(accountSid, authToken);

export async function POST(request: NextRequest) {
  try {
    const { action, ...data } = await request.json();

    switch (action) {
      case 'outbound':
        return await handleOutboundCall(data);
      case 'inbound':
        return await handleInboundCall(data);
      case 'transfer-ai':
        return await handleAITransfer(data);
      case 'end-call':
        return await handleEndCall(data);
      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }
  } catch (error) {
    console.error('Voice API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

async function handleOutboundCall(data: any) {
  const { tenantId, phoneNumber, customerId } = data;

  try {
    const call = await client.calls.create({
      twiml: `
        <Response>
          <Say voice="alice">Hello! This is an automated call from FixiDesk. Please hold while we connect you with our AI assistant.</Say>
          <Gather input="speech" timeout="10" speechTimeout="auto" action="/api/voice/process-speech">
            <Say voice="alice">How can we help you today?</Say>
          </Gather>
        </Response>
      `,
      to: phoneNumber,
      from: twilioPhoneNumber
    });

    // Store call data in database
    await fetch(`${process.env.AI_ORCHESTRATOR_URL}/api/calls`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        callId: call.sid,
        tenantId,
        customerId,
        phoneNumber,
        type: 'outbound',
        status: 'initiated'
      })
    });

    return NextResponse.json({
      success: true,
      callId: call.sid,
      status: call.status
    });
  } catch (error) {
    console.error('Outbound call error:', error);
    return NextResponse.json({ error: 'Failed to initiate call' }, { status: 500 });
  }
}

async function handleInboundCall(data: any) {
  const { From, CallSid, CallStatus } = data;

  try {
    // Look up customer by phone number
    const customerResponse = await fetch(`${process.env.AI_ORCHESTRATOR_URL}/api/customers/lookup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phoneNumber: From })
    });

    const customerData = await customerResponse.json();

    // Generate personalized greeting
    const greeting = customerData.found 
      ? `Hello ${customerData.name}, thank you for calling FixiDesk. I'm your AI assistant and I can see your account. How can I help you today?`
      : `Thank you for calling FixiDesk. I'm your AI assistant. May I have your phone number or email to better assist you?`;

    const twiml = `
      <Response>
        <Say voice="alice">${greeting}</Say>
        <Gather input="speech" timeout="10" speechTimeout="auto" action="/api/voice/process-speech">
          <Say voice="alice">Please tell me how I can help you.</Say>
        </Gather>
      </Response>
    `;

    return NextResponse.json({ twiml });
  } catch (error) {
    console.error('Inbound call error:', error);
    return NextResponse.json({
      twiml: `
        <Response>
          <Say voice="alice">Thank you for calling FixiDesk. Please hold while we connect you to an agent.</Say>
        </Response>
      `
    });
  }
}

async function handleAITransfer(data: any) {
  const { callId, tenantId } = data;

  try {
    // Transfer call to AI orchestrator
    const response = await fetch(`${process.env.AI_ORCHESTRATOR_URL}/api/calls/${callId}/transfer-ai`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId })
    });

    const result = await response.json();

    return NextResponse.json({
      success: true,
      message: 'Call transferred to AI successfully',
      data: result
    });
  } catch (error) {
    console.error('AI transfer error:', error);
    return NextResponse.json({ error: 'Failed to transfer to AI' }, { status: 500 });
  }
}

async function handleEndCall(data: any) {
  const { callId, reason } = data;

  try {
    await client.calls(callId).update({ status: 'completed' });

    return NextResponse.json({
      success: true,
      message: 'Call ended successfully'
    });
  } catch (error) {
    console.error('End call error:', error);
    return NextResponse.json({ error: 'Failed to end call' }, { status: 500 });
  }
}

// Handle Twilio webhooks
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get('action');

  if (action === 'webhook') {
    return NextResponse.json({
      message: 'Webhook endpoint ready'
    });
  }

  return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
}
