import mongoose from 'mongoose';

const DiseaseSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  aliases: [{
    type: String,
    trim: true
  }],
  symptoms: [{
    type: String,
    trim: true
  }],
  prevention: [{
    type: String,
    trim: true
  }],
  vaccination: {
    available: {
      type: Boolean,
      default: false
    },
    details: {
      type: String,
      trim: true
    }
  },
  notes: {
    type: String,
    trim: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Update the updatedAt field before saving
DiseaseSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Create text index for search functionality
DiseaseSchema.index({
  name: 'text',
  'aliases': 'text',
  'symptoms': 'text'
});

export default mongoose.models.Disease || mongoose.model('Disease', DiseaseSchema);