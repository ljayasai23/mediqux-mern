'use strict';
const mongoose = require('mongoose');

const labValueSchema = new mongoose.Schema({
  test_result_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TestResult',
    required: true
  },
  parameter_name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 255
  },
  value: {
    type: Number,
    default: null
  },
  unit: {
    type: String,
    trim: true,
    maxlength: 50,
    default: null
  },
  reference_range: {
    type: String,
    trim: true,
    maxlength: 100,
    default: null
  },
  status: {
    type: String,
    trim: true,
    maxlength: 50,
    default: 'Normal'
  }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: false },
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

labValueSchema.index({ test_result_id: 1 });
labValueSchema.index({ status: 1 });

module.exports = mongoose.model('LabValue', labValueSchema);
