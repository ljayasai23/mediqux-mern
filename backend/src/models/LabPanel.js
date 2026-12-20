'use strict';
const mongoose = require('mongoose');

const labPanelSchema = new mongoose.Schema({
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
  category: {
    type: String,
    trim: true,
    maxlength: 100,
    default: 'Blood'
  }
}, {
  collection: 'lab_panels',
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

module.exports = mongoose.model('LabPanel', labPanelSchema);
