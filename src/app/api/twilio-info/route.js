import { NextResponse } from 'next/server';
import twilio from 'twilio';

export async function GET() {
  try {
    // Initialize Twilio client with your credentials
    const client = twilio(
      process.env.TWILIO_ACCOUNT_SID,
      process.env.TWILIO_AUTH_TOKEN
    );

    // Get account info
    const account = await client.api.accounts(process.env.TWILIO_ACCOUNT_SID).fetch();
    
    // Try to get phone numbers (including sandbox)
    const phoneNumbers = await client.incomingPhoneNumbers.list({ limit: 20 });
    
    return NextResponse.json({
      success: true,
      accountSid: account.sid,
      accountFriendlyName: account.friendlyName,
      status: account.status,
      phoneNumbers: phoneNumbers.map(number => ({
        phoneNumber: number.phoneNumber,
        friendlyName: number.friendlyName,
        capabilities: number.capabilities
      })),
      instructions: {
        message: "To find your WhatsApp sandbox name:",
        steps: [
          "1. Visit: https://console.twilio.com/us1/develop/sms/try-it-out/whatsapp-learn",
          "2. Look for 'Send this message to join your sandbox'",
          "3. You'll see: 'join YOUR-SANDBOX-NAME'",
          "4. Or message +1 415 523 8886 and send 'help'"
        ]
      }
    });

  } catch (error) {
    console.error('❌ Twilio API error:', error);

    return NextResponse.json({
      success: false,
      error: error.message,
      code: error.code || 'UNKNOWN_ERROR',
      instructions: {
        message: "Get your sandbox name manually:",
        steps: [
          "1. Login to https://console.twilio.com/",
          "2. Go to Messaging > Try it out > WhatsApp",
          "3. Find your sandbox join code",
          "4. Update the WhatsApp link with your code"
        ]
      }
    }, { status: 500 });
  }
}