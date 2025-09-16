import { NextResponse } from 'next/server';
import { searchDiseases, formatDiseaseResponse, getDiseaseStats } from '@/lib/diseaseSearch';

// Function to generate response using comprehensive database
async function generateResponse(query) {
  const queryLower = query.toLowerCase();
  
  // Greeting detection
  if (queryLower.includes('hello') || queryLower.includes('hi') || queryLower.includes('start') || queryLower.includes('hey')) {
    return '🏥 Hello! I am MediAware, your AI health information assistant. I have access to comprehensive medical data with 349+ records covering 115+ different conditions.\n\nTry asking about symptoms like "fever and cough" or specific conditions like "diabetes".';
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

export async function POST(request) {
  try {
    const { message } = await request.json();
    
    if (!message) {
      return NextResponse.json({ error: 'Message is required' }, { status: 400 });
    }

    console.log('Chat request:', message);
    
    // Generate response using comprehensive database
    const response = await generateResponse(message);
    
    console.log('Generated response:', response.substring(0, 100) + '...');
    
    // Simulate typing delay for better UX
    await new Promise(resolve => setTimeout(resolve, 1000));

    return NextResponse.json({
      response,
      timestamp: new Date().toISOString(),
      source: 'comprehensive_database'
    });

  } catch (error) {
    console.error('Error in chat API:', error);
    
    return NextResponse.json(
      { 
        error: 'Sorry, I encountered an error processing your request. Please try again.',
        timestamp: new Date().toISOString()
      },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json({ 
    message: 'MediAware Chat API is running with comprehensive database',
    status: 'healthy',
    timestamp: new Date().toISOString()
  });
}