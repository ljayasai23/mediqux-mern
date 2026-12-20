'use strict';
const mongoose = require('mongoose');

const patientSchema = new mongoose.Schema({
  first_name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  last_name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  date_of_birth: {
    type: String,
    default: null
  },
  gender: {
    type: String,
    enum: ['Male', 'Female', 'Other', 'male', 'female', 'other', 'unspecified', null],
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
  address: {
    type: String,
    default: null
  },
  emergency_contact_name: {
    type: String,
    trim: true,
    maxlength: 200,
    default: null
  },
  emergency_contact_phone: {
    type: String,
    trim: true,
    maxlength: 30,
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

patientSchema.index({ last_name: 1, first_name: 1 });
patientSchema.index({ email: 1 });

module.exports = mongoose.model('Patient', patientSchema);
