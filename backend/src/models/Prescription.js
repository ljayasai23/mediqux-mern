'use strict';
const mongoose = require('mongoose');

const prescriptionSchema = new mongoose.Schema({
  appointment_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Appointment',
    required: true
  },
  medication_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Medication',
    required: true
  },
  dosage: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  frequency: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  duration: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  instructions: {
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

prescriptionSchema.index({ appointment_id: 1 });
prescriptionSchema.index({ medication_id: 1 });
prescriptionSchema.index({ created_at: -1 });

module.exports = mongoose.model('Prescription', prescriptionSchema);
