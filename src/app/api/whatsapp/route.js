import { NextRequest, NextResponse } from 'next/server';
import { MongoClient } from 'mongodb';
import twilio from 'twilio';
import { searchDiseases, formatDiseaseResponse, getDiseaseStats } from '@/lib/diseaseSearch';

// Initialize Twilio client
const twilioClient = twilio(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN
);

// MongoDB connection
const mongoClient = new MongoClient(process.env.MONGODB_URI);

// Language mappings for common languages
const languageGreetings = {
  'english': '🏥 Hello! I am MediAware, your AI health information assistant. I have access to comprehensive medical data to help answer your health questions.',
  'spanish': '🏥 ¡Hola! Soy MediAware, tu asistente de información de salud con IA.',
  'french': '🏥 Bonjour! Je suis MediAware, votre assistant IA d\'information santé.',
  'hindi': '🏥 नमस्ते! मैं MediAware हूँ, आपका AI स्वास्थ्य जानकारी सहायक।',
  'portuguese': '🏥 Olá! Eu sou MediAware, seu assistente de IA de informações de saúde.',
  'arabic': '🏥 مرحبا! أنا MediAware، مساعد معلومات الصحة بالذكاء الاصطناعي.',
  'chinese': '🏥 你好！我是 MediAware，您的AI健康信息助手。',
  'swahili': '🏥 Hujambo! Mimi ni MediAware, msaidizi wako wa habari za afya wa AI.'
};

// Function to generate response using comprehensive database
async function generateResponse(query, language = 'english') {
  const queryLower = query.toLowerCase();
  
  // Greeting detection
  if (queryLower.includes('hello') || queryLower.includes('hi') || queryLower.includes('start') || queryLower.includes('hey')) {
    return languageGreetings[language] || languageGreetings['english'] + '\n\nTry asking about symptoms like "fever and cough" or specific conditions like "diabetes".';
  }
  
  // Help command
  if (queryLower.includes('help') || queryLower.includes('commands')) {
    return `🤖 *MediAware Help*

I can help you with:
• Disease information based on symptoms
• Condition details (demographics, vitals)
• Medical knowledge from 349 records
• 115+ different medical conditions

*Try these examples:*
• "I have fever and cough"
• "Tell me about diabetes"
• "Breathing problems and fatigue"
• "High blood pressure symptoms"

⚠️ Always consult healthcare professionals for diagnosis!`;
  }

  // Stats command
  if (queryLower.includes('stats') || queryLower.includes('statistics')) {
    try {
      const stats = await getDiseaseStats();
      return `📊 *MediAware Database Stats*

Total Records: ${stats.totalRecords}
Unique Diseases: ${stats.uniqueDiseases}

Sample Conditions:
${stats.diseaseNames.slice(0, 8).map(name => `• ${name}`).join('\n')}

Symptom Coverage:
• Fever cases: ${stats.symptomStatistics.feverCases || 0}
• Cough cases: ${stats.symptomStatistics.coughCases || 0}
• Fatigue cases: ${stats.symptomStatistics.fatigueCases || 0}
• Breathing issues: ${stats.symptomStatistics.breathingCases || 0}`;
    } catch (error) {
      console.error('Stats error:', error);
      return 'Unable to retrieve statistics at this time.';
    }
  }
  
  // Disease/symptom query
  try {
    const searchResults = await searchDiseases(query);
    
    if (searchResults.results.length > 0) {
      let response = formatDiseaseResponse(searchResults.results, query);
      
      // Add symptom detection info
      if (searchResults.symptomsCount > 0) {
        const detectedList = Object.entries(searchResults.detectedSymptoms)
          .filter(([_, detected]) => detected)
          .map(([symptom, _]) => symptom.replace('_', ' '))
          .join(', ');
        response = `🔍 *Detected symptoms: ${detectedList}*\n\n${response}`;
      }
      
      return response;
    }
  } catch (error) {
    console.error('Disease search error:', error);
  }
  
  // Default response for unmatched queries
  return `🤔 I couldn't find specific information about "${query}".

*Try being more specific:*
• Describe symptoms: "fever, headache, cough"
• Ask about conditions: "what is asthma?"
• Use common terms: "high blood pressure" instead of medical jargon

*Quick suggestions:*
• Common Cold symptoms
• Diabetes information  
• High blood pressure
• Breathing problems

Type "help" for more guidance or "stats" to see database info.

⚠️ For urgent medical issues, contact emergency services!`;
}

// Function to log query with enhanced data
async function logQuery(phoneNumber, query, response, searchResults = null) {
  try {
    await mongoClient.connect();
    const db = mongoClient.db('mediAware');
    const collection = db.collection('query_logs');
    
    await collection.insertOne({
      phoneNumber,
      query,
      response,
      searchResults: searchResults ? {
        symptomsDetected: searchResults.detectedSymptoms,
        symptomsCount: searchResults.symptomsCount,
        resultsCount: searchResults.total,
        matchedDiseases: searchResults.results?.slice(0, 3).map(r => r.disease) || []
      } : null,
      timestamp: new Date(),
      platform: 'whatsapp',
      responseLength: response.length
    });
    
    console.log(`📝 Logged query from ${phoneNumber}`);
  } catch (error) {
    console.error('Error logging query:', error);
  } finally {
    await mongoClient.close();
  }
}

// Function to send WhatsApp message
async function sendWhatsAppMessage(to, message) {
  try {
    // Split long messages if needed (WhatsApp has ~1600 char limit)
    const messages = [];
    if (message.length > 1500) {
      const parts = message.match(/[\s\S]{1,1500}/g) || [message];
      messages.push(...parts);
    } else {
      messages.push(message);
    }

    const responses = [];
    for (const msg of messages) {
      const response = await twilioClient.messages.create({
        body: msg,
        from: process.env.TWILIO_WHATSAPP_NUMBER || 'whatsapp:+14155238886',
        to: `whatsapp:${to}`
      });
      responses.push(response);
      
      // Small delay between messages to avoid rate limits
      if (messages.length > 1) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
    
    console.log(`✅ Message(s) sent to ${to}:`, responses.map(r => r.sid));
    return responses;
  } catch (error) {
    console.error('❌ Error sending WhatsApp message:', error);
    throw error;
  }
}

// Webhook verification (GET request)
export async function GET(request) {
  const url = new URL(request.url);
  const hub_mode = url.searchParams.get('hub.mode');
  const hub_challenge = url.searchParams.get('hub.challenge');
  const hub_verify_token = url.searchParams.get('hub.verify_token');
  
  console.log('🔐 Webhook verification attempt:', { hub_mode, hub_verify_token });
  
  // Verify webhook
  if (hub_mode === 'subscribe' && hub_verify_token === process.env.WEBHOOK_VERIFY_TOKEN) {
    console.log('✅ Webhook verified successfully');
    return new NextResponse(hub_challenge, { status: 200 });
  }
  
  console.log('❌ Webhook verification failed');
  return new NextResponse('Forbidden', { status: 403 });
}

// Handle incoming WhatsApp messages (POST request)
export async function POST(request) {
  let phoneNumber = null;
  
  try {
    console.log('🔥 POST request received to webhook');
    
    const body = await request.text();
    console.log('📄 Raw webhook body:', body);
    
    const params = new URLSearchParams(body);
    
    const from = params.get('From');
    const messageBody = params.get('Body');
    const messageId = params.get('MessageSid');
    const accountSid = params.get('AccountSid');
    
    console.log('📋 Parsed params:', {
      From: from,
      Body: messageBody,
      MessageSid: messageId,
      AccountSid: accountSid
    });
    
    // Extract phone number (remove whatsapp: prefix and clean up)
    phoneNumber = from?.replace('whatsapp:', '').trim();
    
    if (!phoneNumber || !messageBody) {
      console.log('❌ Missing required parameters:', { phoneNumber, messageBody });
      console.log('Available params:', Array.from(params.keys()));
      return new NextResponse('Missing required parameters', { status: 400 });
    }
    
    console.log(`📱 Processing message from ${phoneNumber}: "${messageBody}"`);
    
    // Generate response using comprehensive database
    console.log('🔍 Generating response...');
    const response = await generateResponse(messageBody);
    
    console.log(`🤖 Generated response (${response.length} chars): ${response.substring(0, 100)}...`);
    
    // Send response back to user
    console.log('📤 Sending WhatsApp response...');
    await sendWhatsAppMessage(phoneNumber, response);
    
    // Get search results for logging
    let searchResults = null;
    try {
      console.log('📊 Getting search results for logging...');
      searchResults = await searchDiseases(messageBody);
    } catch (error) {
      console.log('Search results not available for logging:', error.message);
    }
    
    // Log the interaction
    console.log('📝 Logging query...');
    await logQuery(phoneNumber, messageBody, response, searchResults);
    
    console.log('✅ Webhook processing completed successfully');
    
    // Return success response
    return new NextResponse('OK', {
      status: 200,
      headers: {
        'Content-Type': 'text/plain',
      },
    });
    
  } catch (error) {
    console.error('❌ Error processing WhatsApp message:', error);
    console.error('Stack trace:', error.stack);
    
    // Try to send error message to user (if we have their phone number)
    if (phoneNumber) {
      try {
        console.log('🚨 Sending error message to user:', phoneNumber);
        await sendWhatsAppMessage(phoneNumber, '⚠️ I encountered an error processing your request. Please try again later or contact support.');
      } catch (sendError) {
        console.error('Failed to send error message:', sendError.message);
      }
    }
    
    return new NextResponse('Internal Server Error', { status: 500 });
  }
}