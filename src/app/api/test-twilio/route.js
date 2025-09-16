import { NextResponse } from 'next/server';
import twilio from 'twilio';

export async function GET() {
  try {
    // Initialize Twilio client with your credentials
    const client = twilio(
      process.env.TWILIO_ACCOUNT_SID,
      process.env.TWILIO_AUTH_TOKEN
    );

    // Test message to your phone number
    const message = await client.messages.create({
      from: 'whatsapp:+14155238886',
      to: 'whatsapp:+919030257617', // Your phone number
      body: '🏥 **MediAware Test Message**\n\nHello! This is a test from your MediAware chatbot.\n\nIf you receive this, your Twilio integration is working perfectly!\n\nTry sending a message back to test the chatbot.'
    });

    console.log('✅ Test message sent successfully:', message.sid);

    return NextResponse.json({
      success: true,
      message: 'Test WhatsApp message sent successfully!',
      messageSid: message.sid,
      from: 'whatsapp:+14155238886',
      to: 'whatsapp:+919030257617',
      accountSid: process.env.TWILIO_ACCOUNT_SID,
      nextSteps: [
        '1. Check your WhatsApp for the test message',
        '2. If received, your Twilio setup is working',
        '3. Next, set up ngrok for webhook testing',
        '4. Configure webhook URL in Twilio console'
      ]
    });

  } catch (error) {
    console.error('❌ Twilio test error:', error);

    return NextResponse.json({
      success: false,
      error: error.message,
      code: error.code || 'UNKNOWN_ERROR',
      suggestions: [
        'Verify your Twilio Account SID and Auth Token',
        'Make sure your phone number is verified in Twilio',
        'Check if you have WhatsApp sandbox access',
        'Ensure you have sufficient Twilio balance'
      ]
    }, { status: 500 });
  }
}

export async function POST() {
  return NextResponse.json({
    message: 'Use GET request to send test message',
    testUrl: '/api/test-twilio'
  });
}