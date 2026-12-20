'use strict';
const mongoose = require('mongoose');

const medicalConditionSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    maxlength: 255
  },
  description: {
    type: String,
    default: null
  },
  icd_code: {
    type: String,
    trim: true,
    maxlength: 50,
    default: null
  },
  category: {
    type: String,
    trim: true,
    maxlength: 100,
    default: null
  },
  severity: {
    type: String,
    trim: true,
    maxlength: 50,
    default: null
  }
}, {
  collection: 'medical_conditions',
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

medicalConditionSchema.index({ category: 1 });
medicalConditionSchema.index({ icd_code: 1 });

module.exports = mongoose.model('MedicalCondition', medicalConditionSchema);
