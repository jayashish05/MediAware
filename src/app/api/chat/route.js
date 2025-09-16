import { NextResponse } from 'next/server';
import twilio from 'twilio';
import Fuse from 'fuse.js';
import connectToDatabase from '../../../lib/mongodb.js';
import Disease from '../../../models/Disease.js';
import QueryLog from '../../../models/QueryLog.js';
import { detectLanguage, translateText } from '../../../lib/translate.js';

const MessagingResponse = twilio.twiml.MessagingResponse;

// Fuzzy search configuration for disease matching
const fuseOptions = {
  keys: [
    { name: 'name', weight: 0.7 },
    { name: 'aliases', weight: 0.3 },
    { name: 'symptoms', weight: 0.2 }
  ],
  threshold: 0.4, // Lower means more strict matching
  distance: 100,
  includeScore: true,
  minMatchCharLength: 2
};

/**
 * Find disease using fuzzy search
 * @param {string} query - User query
 * @param {Array} diseases - Array of diseases
 * @returns {Object|null} - Matched disease with confidence score
 */
function findDiseaseMatch(query, diseases) {
  if (!query || !diseases || diseases.length === 0) {
    return null;
  }

  const fuse = new Fuse(diseases, fuseOptions);
  const results = fuse.search(query);

  if (results.length > 0) {
    const match = results[0];
    const confidence = 1 - match.score; // Convert Fuse.js score to confidence (0-1)
    
    // Only return matches with reasonable confidence
    if (confidence >= 0.3) {
      return {
        disease: match.item,
        confidence: confidence
      };
    }
  }

  return null;
}

/**
 * Format disease information for WhatsApp message
 * @param {Object} disease - Disease object
 * @param {string} language - Target language
 * @returns {string} - Formatted message
 */
async function formatDiseaseInfo(disease, language = 'en') {
  try {
    let message = `🏥 *${disease.name}*\n\n`;

    if (disease.symptoms && disease.symptoms.length > 0) {
      message += `😷 *Symptoms:*\n`;
      for (const symptom of disease.symptoms.slice(0, 5)) { // Limit to 5 symptoms
        message += `• ${symptom}\n`;
      }
      message += '\n';
    }

    if (disease.prevention && disease.prevention.length > 0) {
      message += `🛡️ *Prevention:*\n`;
      for (const prevention of disease.prevention.slice(0, 3)) { // Limit to 3 prevention tips
        message += `• ${prevention}\n`;
      }
      message += '\n';
    }

    if (disease.vaccination && disease.vaccination.available) {
      message += `💉 *Vaccination:* Available\n`;
      if (disease.vaccination.details) {
        message += `${disease.vaccination.details}\n`;
      }
      message += '\n';
    }

    if (disease.notes) {
      message += `📝 *Important Notes:*\n${disease.notes}\n\n`;
    }

    message += `⚠️ *Disclaimer:* This information is for educational purposes only. Please consult a healthcare professional for proper diagnosis and treatment.`;

    // Translate if not English
    if (language !== 'en') {
      message = await translateText(message, language);
    }

    return message;
  } catch (error) {
    console.error('Error formatting disease info:', error);
    return language === 'en' 
      ? 'Sorry, I encountered an error while formatting the information.'
      : await translateText('Sorry, I encountered an error while formatting the information.', language);
  }
}

/**
 * Generate default response for unmatched queries
 * @param {string} language - Target language
 * @returns {string} - Default response message
 */
async function getDefaultResponse(language = 'en') {
  const defaultMessage = `👋 Hello! I'm MediAware, your health information assistant.

I can help you learn about various diseases, their symptoms, prevention methods, and vaccination information.

Try asking me about:
• Common diseases (flu, diabetes, hypertension)
• Symptoms you're experiencing
• Prevention tips
• Vaccination information

Example: "Tell me about diabetes" or "What are flu symptoms?"

⚠️ Remember: I provide educational information only. Always consult healthcare professionals for medical advice.`;

  if (language !== 'en') {
    return await translateText(defaultMessage, language);
  }
  
  return defaultMessage;
}

/**
 * Log query to database
 * @param {Object} logData - Query log data
 */
async function logQuery(logData) {
  try {
    await connectToDatabase();
    const queryLog = new QueryLog(logData);
    await queryLog.save();
  } catch (error) {
    console.error('Error logging query:', error);
  }
}

/**
 * Main POST handler for both Twilio webhook and web chat
 */
export async function POST(request) {
  const startTime = Date.now();
  
  try {
    const contentType = request.headers.get('content-type');
    let body = '';
    let from = '';
    let to = '';
    let isWebChat = false;

    // Handle different content types
    if (contentType?.includes('application/json')) {
      // Web chat interface
      const jsonData = await request.json();
      body = jsonData.message?.trim() || '';
      from = 'web-chat';
      to = 'mediaware-bot';
      isWebChat = true;
    } else {
      // Twilio webhook (form data)
      const formData = await request.formData();
      body = formData.get('Body')?.trim() || '';
      from = formData.get('From') || '';
      to = formData.get('To') || '';
    }

    console.log(`Received message from ${from}: ${body}`);

    // Detect language
    const detectedLanguage = detectLanguage(body);
    
    // Connect to database and fetch diseases
    await connectToDatabase();
    const diseases = await Disease.find({}).lean();

    let responseMessage;
    let matchedDisease = null;
    let confidence = 0;
    let diseaseMatched = null;

    if (body && body.length > 2) {
      // Try to find disease match
      const match = findDiseaseMatch(body, diseases);
      
      if (match) {
        matchedDisease = match.disease._id;
        diseaseMatched = match.disease.name;
        confidence = match.confidence;
        responseMessage = await formatDiseaseInfo(match.disease, detectedLanguage);
      } else {
        // No match found, provide default response
        responseMessage = await getDefaultResponse(detectedLanguage);
      }
    } else {
      // Query too short or empty
      responseMessage = await getDefaultResponse(detectedLanguage);
    }

    // Log the query
    const responseTime = Date.now() - startTime;
    await logQuery({
      userInput: body,
      matchedDisease,
      diseaseMatched,
      reply: responseMessage,
      language: detectedLanguage,
      phoneNumber: from,
      confidence,
      timestamp: new Date(),
      responseTime,
      success: true
    });

    // Return appropriate response format
    if (isWebChat) {
      // JSON response for web chat
      return NextResponse.json({
        response: responseMessage,
        confidence: confidence,
        matchedDisease: diseaseMatched,
        responseTime: responseTime
      });
    } else {
      // TwiML response for Twilio webhook
      const twiml = new MessagingResponse();
      twiml.message(responseMessage);

      return new NextResponse(twiml.toString(), {
        status: 200,
        headers: {
          'Content-Type': 'text/xml',
        },
      });
    }

  } catch (error) {
    console.error('Chat API Error:', error);
    
    // Log error
    const responseTime = Date.now() - startTime;
    try {
      await logQuery({
        userInput: 'Error occurred',
        reply: 'Internal server error',
        language: 'en',
        phoneNumber: '',
        confidence: 0,
        timestamp: new Date(),
        responseTime,
        success: false,
        error: error.message
      });
    } catch (logError) {
      console.error('Error logging failed query:', logError);
    }

    // Check if this is a web chat request
    const contentType = request.headers.get('content-type');
    const isWebChat = contentType?.includes('application/json');

    if (isWebChat) {
      // JSON error response for web chat
      return NextResponse.json({
        error: 'Sorry, I encountered an error. Please try again later.',
        success: false
      }, { status: 500 });
    } else {
      // TwiML error response for Twilio
      const twiml = new MessagingResponse();
      twiml.message('Sorry, I encountered an error. Please try again later.');

      return new NextResponse(twiml.toString(), {
        status: 500,
        headers: {
          'Content-Type': 'text/xml',
        },
      });
    }
  }
}

/**
 * GET handler for webhook verification (optional)
 */
export async function GET() {
  return NextResponse.json({ 
    message: 'MediAware Chat API is running',
    timestamp: new Date().toISOString()
  });
}