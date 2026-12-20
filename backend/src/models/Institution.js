'use strict';
const mongoose = require('mongoose');

const institutionSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 255
  },
  type: {
    type: String,
    required: true,
    enum: ['Hospital', 'Clinic', 'Laboratory', 'Pharmacy', 'Diagnostic Center', 'Nursing Home', 'Other'],
    default: 'Hospital'
  },
  address: {
    type: String,
    default: null
  },
  phone: {
    type: String,
    trim: true,
    maxlength: 30,
    default: null
  },
  email: {
    type: String,
    trim: true,
    lowercase: true,
    maxlength: 255,
    match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address'],
    default: null
  },
  website: {
    type: String,
    trim: true,
    maxlength: 255,
    default: null
  }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  toJSON: {
    virtuals: true,
    versionKey: false,
    transform: (doc, ret) => {
      ret.id = ret._id ? String(ret._id) : ret.id;
      delete ret._id;
      return ret;
    }
  },
  toObject: {
    virtuals: true,
    versionKey: false,
    transform: (doc, ret) => {
      ret.id = ret._id ? String(ret._id) : ret.id;
      delete ret._id;
      return ret;
    }
  }
});

institutionSchema.index({ name: 1 });
institutionSchema.index({ type: 1 });

module.exports = mongoose.model('Institution', institutionSchema);
