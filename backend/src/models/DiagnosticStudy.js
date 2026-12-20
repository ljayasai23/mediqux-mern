'use strict';
const mongoose = require('mongoose');

const diagnosticStudySchema = new mongoose.Schema({
  patient_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Patient',
    required: true
  },
  study_type: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  body_region: {
    type: String,
    trim: true,
    maxlength: 150,
    default: null
  },
  study_date: {
    type: Date,
    required: true
  },
  ordering_physician_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Doctor',
    default: null
  },
  performing_physician_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Doctor',
    default: null
  },
  institution_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Institution',
    default: null
  },
  clinical_indication: {
    type: String,
    default: null
  },
  findings: {
    type: String,
    default: null
  },
  conclusion: {
    type: String,
    default: null
  },
  attachment_path: {
    type: String,
    maxlength: 500,
    default: null
  },
  attachment_original_name: {
    type: String,
    maxlength: 255,
    default: null
  },
  attachment_mime_type: {
    type: String,
    maxlength: 100,
    default: null
  },
  notes: {
    type: String,
    default: null
  }
}, {
  collection: 'diagnostic_studies',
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

diagnosticStudySchema.index({ patient_id: 1, study_date: -1 });
diagnosticStudySchema.index({ study_type: 1 });

module.exports = mongoose.model('DiagnosticStudy', diagnosticStudySchema);
