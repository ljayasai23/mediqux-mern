'use strict';
const mongoose = require('mongoose');

const medicationSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    maxlength: 255
  },
  generic_name: {
    type: String,
    trim: true,
    maxlength: 255,
    default: null
  },
  dosage_forms: {
    type: [String],
    default: []
  },
  strengths: {
    type: [String],
    default: []
  },
  active_ingredients: {
    type: [mongoose.Schema.Types.Mixed],
    default: []
  },
  manufacturer: {
    type: String,
    trim: true,
    maxlength: 255,
    default: null
  },
  description: {
    type: String,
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

medicationSchema.index({ manufacturer: 1 });

module.exports = mongoose.model('Medication', medicationSchema);
