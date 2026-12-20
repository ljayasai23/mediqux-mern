'use strict';
const mongoose = require('mongoose');

const doctorSchema = new mongoose.Schema({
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
  specialty: {
    type: String,
    trim: true,
    maxlength: 200,
    default: null
  },
  license_number: {
    type: String,
    trim: true,
    unique: true,
    sparse: true,
    maxlength: 100,
    default: undefined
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
  institutions: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Institution'
  }]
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

doctorSchema.index({ last_name: 1, first_name: 1 });
doctorSchema.index({ institutions: 1 });

module.exports = mongoose.model('Doctor', doctorSchema);
