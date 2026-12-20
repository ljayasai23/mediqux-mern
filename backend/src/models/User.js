'use strict';
const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    maxlength: 100
  },
  email: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true,
    maxlength: 255,
    match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address']
  },
  password_hash: {
    type: String,
    required: true
  },
  first_name: {
    type: String,
    trim: true,
    maxlength: 100,
    default: null
  },
  last_name: {
    type: String,
    trim: true,
    maxlength: 100,
    default: null
  },
  role: {
    type: String,
    required: true,
    enum: ['admin', 'user', 'doctor', 'patient'],
    default: 'user'
  },
  patient_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Patient',
    default: null
  },
  is_active: {
    type: Boolean,
    required: true,
    default: true
  },
  last_login: {
    type: Date,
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

userSchema.index({ role: 1 });
userSchema.index({ patient_id: 1 });

module.exports = mongoose.model('User', userSchema);
