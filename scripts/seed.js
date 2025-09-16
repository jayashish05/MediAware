import connectToDatabase from '../src/lib/mongodb.js';
import Disease from '../src/models/Disease.js';

const diseases = [
  {
    name: 'COVID-19',
    aliases: ['Coronavirus', 'SARS-CoV-2', 'Corona', 'Covid'],
    symptoms: [
      'Fever or chills',
      'Cough',
      'Shortness of breath or difficulty breathing',
      'Fatigue',
      'Muscle or body aches',
      'Headache',
      'New loss of taste or smell',
      'Sore throat',
      'Congestion or runny nose',
      'Nausea or vomiting',
      'Diarrhea'
    ],
    prevention: [
      'Get vaccinated',
      'Wear a mask in public indoor settings',
      'Maintain social distancing (6 feet apart)',
      'Wash hands frequently with soap and water',
      'Use hand sanitizer with at least 60% alcohol',
      'Avoid touching your face',
      'Clean and disinfect frequently touched surfaces',
      'Avoid crowded spaces and poorly ventilated areas'
    ],
    vaccination: {
      available: true,
      details: 'Multiple vaccines available including mRNA vaccines (Pfizer, Moderna) and viral vector vaccines (Johnson & Johnson). Booster shots recommended.'
    },
    notes: 'COVID-19 is a respiratory illness caused by SARS-CoV-2. Symptoms can range from mild to severe. Seek immediate medical attention if experiencing severe symptoms.'
  },
  {
    name: 'Influenza',
    aliases: ['Flu', 'Seasonal Flu'],
    symptoms: [
      'Fever',
      'Cough',
      'Sore throat',
      'Runny or stuffy nose',
      'Muscle or body aches',
      'Headaches',
      'Fatigue',
      'Some people may have vomiting and diarrhea'
    ],
    prevention: [
      'Get annual flu vaccination',
      'Wash hands frequently',
      'Avoid close contact with sick people',
      'Cover coughs and sneezes',
      'Avoid touching eyes, nose, and mouth',
      'Clean and disinfect surfaces',
      'Stay home when sick'
    ],
    vaccination: {
      available: true,
      details: 'Annual flu vaccine recommended for everyone 6 months and older. Different formulations available each year targeting expected strains.'
    },
    notes: 'Seasonal influenza is a respiratory infection that occurs annually. Most people recover within a few days to less than two weeks.'
  },
  {
    name: 'Diabetes Type 2',
    aliases: ['Type 2 Diabetes', 'Diabetes', 'Adult-onset Diabetes'],
    symptoms: [
      'Increased thirst',
      'Frequent urination',
      'Increased hunger',
      'Unintended weight loss',
      'Fatigue',
      'Blurred vision',
      'Slow-healing sores',
      'Frequent infections',
      'Tingling in hands or feet'
    ],
    prevention: [
      'Maintain healthy weight',
      'Exercise regularly',
      'Eat a balanced diet',
      'Limit refined carbohydrates and sugar',
      'Control blood pressure',
      'Maintain healthy cholesterol levels',
      'Avoid smoking',
      'Regular health screenings'
    ],
    vaccination: {
      available: false,
      details: 'No vaccine available, but preventable through lifestyle modifications.'
    },
    notes: 'Type 2 diabetes occurs when the body becomes resistant to insulin or doesn\'t make enough insulin. It\'s largely preventable and manageable with proper care.'
  },
  {
    name: 'Hypertension',
    aliases: ['High Blood Pressure', 'HTN'],
    symptoms: [
      'Often no symptoms (silent killer)',
      'Headaches',
      'Shortness of breath',
      'Nosebleeds',
      'Chest pain',
      'Visual changes',
      'Blood in urine'
    ],
    prevention: [
      'Maintain healthy weight',
      'Exercise regularly',
      'Eat a low-sodium diet',
      'Limit alcohol consumption',
      'Avoid tobacco use',
      'Manage stress',
      'Get adequate sleep',
      'Regular blood pressure monitoring'
    ],
    vaccination: {
      available: false,
      details: 'No vaccine available. Management through lifestyle changes and medication when necessary.'
    },
    notes: 'Hypertension is often called the "silent killer" because it typically has no symptoms but can lead to heart disease, stroke, and kidney problems.'
  },
  {
    name: 'Tuberculosis',
    aliases: ['TB', 'Pulmonary TB'],
    symptoms: [
      'Persistent cough lasting 3+ weeks',
      'Coughing up blood',
      'Chest pain',
      'Unintended weight loss',
      'Fatigue',
      'Fever',
      'Night sweats',
      'Chills',
      'Loss of appetite'
    ],
    prevention: [
      'BCG vaccination in high-risk areas',
      'Avoid close contact with TB patients',
      'Ensure good ventilation',
      'Complete treatment if infected',
      'Regular screening for high-risk individuals',
      'Maintain strong immune system',
      'Address HIV infection if present'
    ],
    vaccination: {
      available: true,
      details: 'BCG vaccine available, primarily used in countries with high TB prevalence. Not routinely given in the US due to low TB rates.'
    },
    notes: 'TB is a bacterial infection that primarily affects the lungs. It\'s curable with proper antibiotic treatment but requires long-term therapy.'
  },
  {
    name: 'Malaria',
    aliases: ['Paludism'],
    symptoms: [
      'Fever',
      'Chills',
      'Headache',
      'Sweats',
      'Fatigue',
      'Nausea and vomiting',
      'Body aches',
      'General feeling of discomfort'
    ],
    prevention: [
      'Use insecticide-treated bed nets',
      'Apply insect repellent',
      'Wear long-sleeved clothing',
      'Use air conditioning or fans',
      'Take antimalarial medications when traveling',
      'Eliminate standing water around homes',
      'Screen doors and windows'
    ],
    vaccination: {
      available: true,
      details: 'RTS,S (Mosquirix) vaccine available in some African countries. Antimalarial medications also used for prevention in travelers.'
    },
    notes: 'Malaria is transmitted by infected mosquitoes. It\'s preventable and treatable but can be life-threatening if not treated promptly.'
  },
  {
    name: 'Asthma',
    aliases: ['Bronchial Asthma'],
    symptoms: [
      'Shortness of breath',
      'Wheezing',
      'Coughing, especially at night',
      'Chest tightness',
      'Difficulty sleeping due to breathing problems',
      'Fatigue during physical activity'
    ],
    prevention: [
      'Identify and avoid triggers',
      'Take medications as prescribed',
      'Monitor breathing with peak flow meter',
      'Get vaccinated for flu and pneumonia',
      'Maintain healthy weight',
      'Exercise regularly (with proper precautions)',
      'Manage allergies',
      'Avoid smoking and secondhand smoke'
    ],
    vaccination: {
      available: false,
      details: 'No vaccine for asthma itself, but flu and pneumonia vaccines recommended to prevent respiratory infections.'
    },
    notes: 'Asthma is a chronic respiratory condition that can be well-controlled with proper management and medication.'
  },
  {
    name: 'Dengue Fever',
    aliases: ['Dengue', 'Break-bone Fever'],
    symptoms: [
      'High fever',
      'Severe headache',
      'Eye pain',
      'Muscle and joint pains',
      'Skin rash',
      'Nausea and vomiting',
      'Fatigue',
      'Mild bleeding'
    ],
    prevention: [
      'Eliminate mosquito breeding sites',
      'Use mosquito repellent',
      'Wear long-sleeved clothing',
      'Use bed nets',
      'Install screens on windows',
      'Use air conditioning when available',
      'Regular cleaning of water storage containers'
    ],
    vaccination: {
      available: true,
      details: 'Dengvaxia vaccine available in some countries but only recommended for people with laboratory-confirmed previous dengue infection.'
    },
    notes: 'Dengue is transmitted by Aedes mosquitoes. There is no specific treatment, so prevention is crucial. Severe dengue can be life-threatening.'
  },
  {
    name: 'Pneumonia',
    aliases: ['Lung Infection'],
    symptoms: [
      'Cough with phlegm',
      'Fever',
      'Chills',
      'Shortness of breath',
      'Chest pain when breathing or coughing',
      'Fatigue',
      'Nausea and vomiting',
      'Confusion (especially in older adults)'
    ],
    prevention: [
      'Get vaccinated (pneumococcal and flu vaccines)',
      'Wash hands frequently',
      'Don\'t smoke',
      'Maintain healthy lifestyle',
      'Avoid close contact with sick people',
      'Manage chronic conditions',
      'Practice good oral hygiene'
    ],
    vaccination: {
      available: true,
      details: 'Pneumococcal vaccines (PCV13 and PPSV23) available. Flu vaccine also helps prevent pneumonia. Recommended for certain age groups and high-risk individuals.'
    },
    notes: 'Pneumonia can be caused by bacteria, viruses, or fungi. It can range from mild to life-threatening and requires proper medical treatment.'
  },
  {
    name: 'Hepatitis B',
    aliases: ['Hep B', 'HBV'],
    symptoms: [
      'Fatigue',
      'Abdominal pain',
      'Nausea and vomiting',
      'Loss of appetite',
      'Low-grade fever',
      'Dark urine',
      'Clay-colored stools',
      'Joint pain',
      'Yellowing of skin and eyes (jaundice)'
    ],
    prevention: [
      'Get vaccinated',
      'Practice safe sex',
      'Don\'t share needles or personal items',
      'Use sterile equipment for tattoos/piercings',
      'Healthcare workers should follow safety protocols',
      'Screen blood products',
      'Mother-to-child prevention programs'
    ],
    vaccination: {
      available: true,
      details: 'Highly effective hepatitis B vaccine available. Usually given as a 3-dose series. Recommended for all infants and high-risk adults.'
    },
    notes: 'Hepatitis B is a liver infection that can become chronic and lead to liver cancer or cirrhosis. The vaccine is highly effective in prevention.'
  }
];

async function seedDatabase() {
  try {
    console.log('🔌 Connecting to MongoDB...');
    await connectToDatabase();
    
    console.log('🗑️  Clearing existing diseases...');
    await Disease.deleteMany({});
    
    console.log('🌱 Seeding diseases...');
    for (const diseaseData of diseases) {
      const disease = new Disease(diseaseData);
      await disease.save();
      console.log(`✅ Added: ${disease.name}`);
    }
    
    console.log(`\n🎉 Successfully seeded ${diseases.length} diseases!`);
    console.log('\nSeeded diseases:');
    diseases.forEach((disease, index) => {
      console.log(`${index + 1}. ${disease.name} (${disease.aliases.join(', ')})`);
    });
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding database:', error);
    process.exit(1);
  }
}

// Run the seed function
seedDatabase();