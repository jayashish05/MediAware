import mongoose from 'mongoose';

const QueryLogSchema = new mongoose.Schema({
  userInput: {
    type: String,
    required: true,
    trim: true
  },
  matchedDisease: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Disease',
    default: null
  },
  diseaseMatched: {
    type: String,
    default: null
  },
  reply: {
    type: String,
    required: true
  },
  language: {
    type: String,
    default: 'en',
    enum: ['en', 'es', 'fr', 'de', 'hi', 'ar', 'pt', 'it', 'ru', 'ja', 'ko', 'zh']
  },
  phoneNumber: {
    type: String,
    trim: true
  },
  confidence: {
    type: Number,
    default: 0,
    min: 0,
    max: 1
  },
  timestamp: {
    type: Date,
    default: Date.now
  },
  responseTime: {
    type: Number, // in milliseconds
    default: 0
  },
  success: {
    type: Boolean,
    default: true
  },
  error: {
    type: String,
    default: null
  }
});

// Index for efficient querying
QueryLogSchema.index({ timestamp: -1 });
QueryLogSchema.index({ matchedDisease: 1 });
QueryLogSchema.index({ phoneNumber: 1 });

export default mongoose.models.QueryLog || mongoose.model('QueryLog', QueryLogSchema);