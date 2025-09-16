/**
 * Translation utility using LibreTranslate as fallback
 * Supports multiple translation services
 */

const LIBRETRANSLATE_API_URL = process.env.LIBRETRANSLATE_API_URL || 'https://libretranslate.de/translate';
const GOOGLE_TRANSLATE_API_KEY = process.env.GOOGLE_TRANSLATE_API_KEY;

// Language detection patterns (simple heuristics)
const LANGUAGE_PATTERNS = {
  es: /\b(qué|cómo|dónde|cuándo|por qué|enfermedad|síntomas|salud|dolor|fiebre)\b/i,
  fr: /\b(qu'est-ce|comment|où|quand|pourquoi|maladie|symptômes|santé|douleur|fièvre)\b/i,
  de: /\b(was|wie|wo|wann|warum|krankheit|symptome|gesundheit|schmerz|fieber)\b/i,
  hi: /[\u0900-\u097F]/,
  ar: /[\u0600-\u06FF]/,
  pt: /\b(o que|como|onde|quando|por que|doença|sintomas|saúde|dor|febre)\b/i,
  it: /\b(cosa|come|dove|quando|perché|malattia|sintomi|salute|dolore|febbre)\b/i,
  ru: /[\u0400-\u04FF]/,
  ja: /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]/,
  ko: /[\uAC00-\uD7AF]/,
  zh: /[\u4E00-\u9FFF]/
};

/**
 * Detect language from text using simple pattern matching
 * @param {string} text - Text to analyze
 * @returns {string} - Detected language code (defaults to 'en')
 */
export function detectLanguage(text) {
  if (!text || typeof text !== 'string') {
    return 'en';
  }

  const normalizedText = text.toLowerCase().trim();

  // Check for language patterns
  for (const [lang, pattern] of Object.entries(LANGUAGE_PATTERNS)) {
    if (pattern.test(normalizedText)) {
      return lang;
    }
  }

  // Default to English if no pattern matches
  return 'en';
}

/**
 * Translate text using LibreTranslate API
 * @param {string} text - Text to translate
 * @param {string} targetLang - Target language code
 * @param {string} sourceLang - Source language code (optional)
 * @returns {Promise<string>} - Translated text
 */
async function translateWithLibreTranslate(text, targetLang, sourceLang = 'auto') {
  try {
    const response = await fetch(LIBRETRANSLATE_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        q: text,
        source: sourceLang,
        target: targetLang,
        format: 'text'
      })
    });

    if (!response.ok) {
      throw new Error(`LibreTranslate API error: ${response.status}`);
    }

    const data = await response.json();
    return data.translatedText || text;
  } catch (error) {
    console.error('LibreTranslate translation error:', error);
    return text; // Return original text if translation fails
  }
}

/**
 * Translate text using Google Translate API (if API key is available)
 * @param {string} text - Text to translate
 * @param {string} targetLang - Target language code
 * @returns {Promise<string>} - Translated text
 */
async function translateWithGoogle(text, targetLang) {
  if (!GOOGLE_TRANSLATE_API_KEY) {
    throw new Error('Google Translate API key not available');
  }

  try {
    const response = await fetch(
      `https://translation.googleapis.com/language/translate/v2?key=${GOOGLE_TRANSLATE_API_KEY}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          q: text,
          target: targetLang,
          format: 'text'
        })
      }
    );

    if (!response.ok) {
      throw new Error(`Google Translate API error: ${response.status}`);
    }

    const data = await response.json();
    return data.data.translations[0].translatedText || text;
  } catch (error) {
    console.error('Google Translate error:', error);
    throw error;
  }
}

/**
 * Main translation function with fallback support
 * @param {string} text - Text to translate
 * @param {string} targetLang - Target language code
 * @param {string} sourceLang - Source language code (optional)
 * @returns {Promise<string>} - Translated text
 */
export async function translateText(text, targetLang, sourceLang = 'auto') {
  if (!text || targetLang === 'en' || targetLang === sourceLang) {
    return text;
  }

  try {
    // Try Google Translate first if API key is available
    if (GOOGLE_TRANSLATE_API_KEY) {
      return await translateWithGoogle(text, targetLang);
    }

    // Fallback to LibreTranslate
    return await translateWithLibreTranslate(text, targetLang, sourceLang);
  } catch (error) {
    console.error('Translation error:', error);
    // Return original text if all translation services fail
    return text;
  }
}

/**
 * Get language name from code
 * @param {string} langCode - Language code
 * @returns {string} - Language name
 */
export function getLanguageName(langCode) {
  const languages = {
    en: 'English',
    es: 'Spanish',
    fr: 'French',
    de: 'German',
    hi: 'Hindi',
    ar: 'Arabic',
    pt: 'Portuguese',
    it: 'Italian',
    ru: 'Russian',
    ja: 'Japanese',
    ko: 'Korean',
    zh: 'Chinese'
  };

  return languages[langCode] || 'Unknown';
}

/**
 * Check if translation is needed
 * @param {string} sourceLang - Source language
 * @param {string} targetLang - Target language
 * @returns {boolean} - Whether translation is needed
 */
export function needsTranslation(sourceLang, targetLang) {
  return sourceLang !== targetLang && targetLang !== 'en' && sourceLang !== 'en';
}