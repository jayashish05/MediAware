import { MongoClient } from 'mongodb';

const MONGODB_URI = process.env.MONGODB_URI;

let cachedClient = null;
let cachedDb = null;

async function connectToDatabase() {
  if (cachedClient && cachedDb) {
    return { client: cachedClient, db: cachedDb };
  }

  const client = new MongoClient(MONGODB_URI);
  await client.connect();
  const db = client.db('mediAware');

  cachedClient = client;
  cachedDb = db;

  return { client, db };
}

/**
 * Search for diseases based on symptoms mentioned in the message
 * @param {string} message - User's message
 * @returns {Object} - Search results with matched diseases
 */
export async function searchDiseases(message) {
  try {
    const { db } = await connectToDatabase();
    const collection = db.collection('diseases');

    // Convert message to lowercase for better matching
    const lowerMessage = message.toLowerCase();
    
    // Define comprehensive symptom keywords for better detection
    const symptoms = {
      fever: ['fever', 'temperature', 'hot', 'burning', 'high temp', 'pyrexia', 'feverish', 'chills', 'sweating'],
      cough: ['cough', 'coughing', 'phlegm', 'sputum', 'hack', 'wheeze', 'chest congestion', 'mucus'],
      fatigue: ['tired', 'fatigue', 'exhausted', 'weakness', 'weak', 'lethargic', 'drowsy', 'sleepy', 'energy loss', 'worn out'],
      difficulty_breathing: ['breathe', 'breathing', 'breath', 'shortness', 'wheeze', 'wheezing', 'gasping', 'suffocating', 'chest tight', 'air hunger']
    };

    // Detect symptoms from message
    const detectedSymptoms = {};
    for (const [symptom, keywords] of Object.entries(symptoms)) {
      detectedSymptoms[symptom] = keywords.some(keyword => lowerMessage.includes(keyword));
    }

    // Build query for symptom matching
    const symptomQuery = {};
    const detectedSymptomsCount = Object.values(detectedSymptoms).filter(Boolean).length;
    
    if (detectedSymptomsCount > 0) {
      // Create OR conditions for detected symptoms
      const symptomConditions = [];
      for (const [symptom, detected] of Object.entries(detectedSymptoms)) {
        if (detected) {
          symptomConditions.push({ [`symptoms.${symptom}`]: true });
        }
      }
      
      if (symptomConditions.length > 0) {
        symptomQuery.$or = symptomConditions;
      }
    }

    // Also search by disease name
    const diseaseNameQuery = {
      disease: { $regex: new RegExp(lowerMessage.replace(/[^a-z\s]/g, ''), 'i') }
    };

    // Combine queries
    let finalQuery = {};
    if (Object.keys(symptomQuery).length > 0) {
      finalQuery = symptomQuery;
    } else {
      finalQuery = diseaseNameQuery;
    }

    // Execute search
    const results = await collection.find(finalQuery).limit(10).toArray();
    
    // If no results from symptom search, try disease name search
    if (results.length === 0 && Object.keys(symptomQuery).length > 0) {
      const nameResults = await collection.find(diseaseNameQuery).limit(5).toArray();
      results.push(...nameResults);
    }

    // Get most common diseases if no specific matches
    if (results.length === 0) {
      const commonResults = await collection.find({}).limit(5).toArray();
      results.push(...commonResults);
    }

    return {
      query: lowerMessage,
      detectedSymptoms,
      symptomsCount: detectedSymptomsCount,
      results: results.map(result => ({
        disease: result.disease,
        symptoms: result.symptoms,
        demographics: result.demographics,
        vitals: result.vitals,
        outcome: result.outcome,
        _id: result._id
      })),
      total: results.length
    };

  } catch (error) {
    console.error('Disease search error:', error);
    return {
      query: message,
      detectedSymptoms: {},
      symptomsCount: 0,
      results: [],
      total: 0,
      error: error.message
    };
  }
}

/**
 * Get disease statistics
 * @returns {Object} - Database statistics
 */
export async function getDiseaseStats() {
  try {
    const { db } = await connectToDatabase();
    const collection = db.collection('diseases');

    const [totalCount, uniqueDiseases, symptomStats] = await Promise.all([
      collection.countDocuments(),
      collection.distinct('disease'),
      collection.aggregate([
        {
          $group: {
            _id: null,
            feverCases: { $sum: { $cond: ['$symptoms.fever', 1, 0] } },
            coughCases: { $sum: { $cond: ['$symptoms.cough', 1, 0] } },
            fatigueCases: { $sum: { $cond: ['$symptoms.fatigue', 1, 0] } },
            breathingCases: { $sum: { $cond: ['$symptoms.difficulty_breathing', 1, 0] } }
          }
        }
      ]).toArray()
    ]);

    return {
      totalRecords: totalCount,
      uniqueDiseases: uniqueDiseases.length,
      diseaseNames: uniqueDiseases.slice(0, 20), // First 20 for preview
      symptomStatistics: symptomStats[0] || {}
    };

  } catch (error) {
    console.error('Stats error:', error);
    return {
      totalRecords: 0,
      uniqueDiseases: 0,
      diseaseNames: [],
      symptomStatistics: {},
      error: error.message
    };
  }
}

/**
 * Format disease information for WhatsApp response with enhanced medical guidance
 * @param {Array} diseases - Array of disease objects
 * @param {string} originalQuery - Original user query
 * @returns {string} - Formatted response
 */
export function formatDiseaseResponse(diseases, originalQuery) {
  if (diseases.length === 0) {
    return `🏥 I couldn't find specific information for "${originalQuery}". 

Try describing symptoms like:
• "fever and headache"
• "chest pain and cough" 
• "stomach pain and nausea"

For immediate help with common symptoms, type 'help'.

⚠️ For severe symptoms or emergencies, contact emergency services immediately!`;
  }

  let response = `🏥 *MediAware Analysis*\n\n`;
  
  // Check for emergency symptoms
  const emergencyKeywords = ['chest pain', 'severe headache', 'difficulty breathing', 'unconscious', 'seizure', 'severe bleeding', 'heart attack', 'stroke'];
  const hasEmergencySymptoms = emergencyKeywords.some(keyword => 
    originalQuery.toLowerCase().includes(keyword)
  );

  if (hasEmergencySymptoms) {
    response += `🚨 *EMERGENCY ALERT*\nYour symptoms may require immediate medical attention. Please contact emergency services or visit the nearest emergency room immediately!\n\n`;
  }

  if (diseases.length === 1) {
    const disease = diseases[0];
    response += formatSingleDiseaseResponse(disease, originalQuery);
  } else {
    response += formatMultipleDiseaseResponse(diseases.slice(0, 5), originalQuery);
  }

  // Add treatment guidance
  response += getGeneralTreatmentGuidance(diseases, originalQuery);

  // Add when to see doctor
  response += getConsultationAdvice(diseases, originalQuery);

  return response;
}

/**
 * Format response for single disease match
 */
function formatSingleDiseaseResponse(disease, query) {
  let response = `*${disease.disease}*\n\n`;
  
  // Symptoms section
  response += `📋 *Common Symptoms:*\n`;
  const symptoms = [];
  if (disease.symptoms.fever) symptoms.push('• High fever/temperature');
  if (disease.symptoms.cough) symptoms.push('• Persistent cough');  
  if (disease.symptoms.fatigue) symptoms.push('• Extreme fatigue/weakness');
  if (disease.symptoms.difficulty_breathing) symptoms.push('• Shortness of breath');
  
  response += symptoms.length > 0 ? symptoms.join('\n') : '• Variable symptoms depending on individual';
  
  // Demographics and vitals
  response += `\n\n� *Typical Profile:*\n`;
  response += `• Gender: ${disease.demographics.gender}\n`;
  response += `• Age group: ${disease.demographics.age} years\n`;
  response += `• BP: ${disease.vitals.blood_pressure}\n`;
  response += `• Cholesterol: ${disease.vitals.cholesterol_level}\n`;
  
  // Outcome information
  if (disease.outcome) {
    response += `\n📊 *Typical Outcome:* ${disease.outcome}\n`;
  }
  
  return response + '\n';
}

/**
 * Format response for multiple disease matches
 */
function formatMultipleDiseaseResponse(diseases, query) {
  let response = `📊 *Found ${diseases.length} Possible Conditions:*\n\n`;
  
  diseases.forEach((disease, index) => {
    response += `${index + 1}. *${disease.disease}*\n`;
    
    // Show most relevant symptoms
    const symptoms = [];
    if (disease.symptoms.fever) symptoms.push('Fever');
    if (disease.symptoms.cough) symptoms.push('Cough');
    if (disease.symptoms.fatigue) symptoms.push('Fatigue');
    if (disease.symptoms.difficulty_breathing) symptoms.push('Breathing issues');
    
    response += `   📋 Key symptoms: ${symptoms.join(', ') || 'Variable symptoms'}\n`;
    response += `   👤 Common in: ${disease.demographics.gender}, Age ${disease.demographics.age}\n`;
    
    if (disease.outcome) {
      response += `   📈 Outlook: ${disease.outcome}\n`;
    }
    
    response += '\n';
  });
  
  return response;
}

/**
 * Get general treatment guidance based on symptoms
 */
function getGeneralTreatmentGuidance(diseases, query) {
  let guidance = `💊 *General Care Recommendations:*\n\n`;
  
  const lowerQuery = query.toLowerCase();
  
  // Fever guidance
  if (lowerQuery.includes('fever') || lowerQuery.includes('temperature')) {
    guidance += `🌡️ *For Fever:*\n`;
    guidance += `• Take paracetamol/acetaminophen as directed\n`;
    guidance += `• Stay hydrated - drink plenty of fluids\n`;
    guidance += `• Rest and avoid strenuous activities\n`;
    guidance += `• Use cool compresses if needed\n\n`;
  }
  
  // Cough guidance
  if (lowerQuery.includes('cough')) {
    guidance += `😷 *For Cough:*\n`;
    guidance += `• Honey and warm water can soothe throat\n`;
    guidance += `• Stay hydrated\n`;
    guidance += `• Consider over-the-counter cough medicine\n`;
    guidance += `• Avoid irritants like smoke\n\n`;
  }
  
  // Breathing issues
  if (lowerQuery.includes('breath') || lowerQuery.includes('breathing')) {
    guidance += `🫁 *For Breathing Issues:*\n`;
    guidance += `• Sit upright to ease breathing\n`;
    guidance += `• Use prescribed inhalers if available\n`;
    guidance += `• Avoid triggers and allergens\n`;
    guidance += `• Seek immediate help if severe\n\n`;
  }
  
  // General fatigue
  if (lowerQuery.includes('tired') || lowerQuery.includes('fatigue') || lowerQuery.includes('weak')) {
    guidance += `😴 *For Fatigue:*\n`;
    guidance += `• Get adequate rest (7-9 hours sleep)\n`;
    guidance += `• Eat nutritious meals regularly\n`;
    guidance += `• Stay hydrated\n`;
    guidance += `• Light exercise if possible\n\n`;
  }
  
  // If no specific symptoms, give general advice
  if (!guidance.includes('For ')) {
    guidance += `🏥 *General Health Tips:*\n`;
    guidance += `• Maintain proper hygiene\n`;
    guidance += `• Stay hydrated with water\n`;
    guidance += `• Get adequate rest\n`;
    guidance += `• Eat balanced, nutritious meals\n\n`;
  }
  
  return guidance;
}

/**
 * Provide consultation advice based on severity
 */
function getConsultationAdvice(diseases, query) {
  let advice = `🩺 *When to See a Doctor:*\n\n`;
  
  const lowerQuery = query.toLowerCase();
  
  // High priority symptoms
  const highPrioritySymptoms = [
    'chest pain', 'severe headache', 'difficulty breathing', 'high fever', 
    'persistent cough', 'blood', 'severe pain', 'dizziness', 'vomiting'
  ];
  
  const hasHighPriority = highPrioritySymptoms.some(symptom => 
    lowerQuery.includes(symptom)
  );
  
  if (hasHighPriority) {
    advice += `🚨 *SEEK IMMEDIATE MEDICAL ATTENTION:*\n`;
    advice += `• Symptoms may indicate serious condition\n`;
    advice += `• Don't delay - visit ER or call emergency services\n`;
    advice += `• Bring list of current medications\n\n`;
  }
  
  // Moderate priority
  advice += `⚡ *See Doctor Within 24-48 Hours If:*\n`;
  advice += `• Symptoms worsen or don't improve\n`;
  advice += `• Fever above 103°F (39.4°C)\n`;
  advice += `• Persistent symptoms for 3+ days\n`;
  advice += `• You have underlying health conditions\n\n`;
  
  // Routine consultation
  advice += `📅 *Schedule Regular Check-up If:*\n`;
  advice += `• Mild symptoms that are manageable\n`;
  advice += `• Need preventive care advice\n`;
  advice += `• Managing chronic conditions\n`;
  advice += `• Due for routine health screening\n\n`;
  
  // Emergency contacts
  advice += `📞 *Emergency Contacts:*\n`;
  advice += `• Emergency Services: 911 (US) / 108 (India)\n`;
  advice += `• Poison Control: Contact local number\n`;
  advice += `• Your Doctor: Keep contact handy\n\n`;
  
  // Final disclaimer
  advice += `⚠️ *IMPORTANT DISCLAIMER:*\n`;
  advice += `This information is for educational purposes only and should not replace professional medical advice, diagnosis, or treatment. Always consult with qualified healthcare providers for personalized medical care.\n\n`;
  
  advice += `💙 MediAware - Your Health Information Assistant`;
  
  return advice;
}