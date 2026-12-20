'use strict';
const mongoose = require('mongoose');

const testResultSchema = new mongoose.Schema({
  patient_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Patient',
    required: true
  },
  appointment_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Appointment',
    default: null
  },
  institution_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Institution',
    default: null
  },
  performed_by_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Doctor',
    default: null
  },
  test_name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 255
  },
  test_type: {
    type: String,
    required: true,
    enum: ['Blood', 'Urine', 'X-Ray', 'MRI', 'CT', 'Ultrasound', 'ECG', 'Other'],
    default: 'Blood'
  },
  test_date: {
    type: Date,
    required: true
  },
  pdf_file_path: {
    type: String,
    maxlength: 500,
    default: null
  },
  extracted_text: {
    type: String,
    default: null
  },
  structured_data: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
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

testResultSchema.index({ patient_id: 1, test_date: -1 });
testResultSchema.index({ appointment_id: 1 });
testResultSchema.index({ test_type: 1 });

module.exports = mongoose.model('TestResult', testResultSchema);
