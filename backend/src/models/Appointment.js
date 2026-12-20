'use strict';
const mongoose = require('mongoose');

const appointmentSchema = new mongoose.Schema({
  patient_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Patient',
    required: true
  },
  doctor_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Doctor',
    default: null
  },
  institution_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Institution',
    default: null
  },
  appointment_date: {
    type: Date,
    required: true
  },
  type: {
    type: String,
    trim: true,
    maxlength: 100,
    default: 'Consultation'
  },
  status: {
    type: String,
    required: true,
    trim: true,
    maxlength: 50,
    default: 'scheduled'
  },
  notes: {
    type: String,
    default: null
  },
  diagnosis: {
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

appointmentSchema.index({ patient_id: 1, appointment_date: -1 });
appointmentSchema.index({ doctor_id: 1, appointment_date: -1 });
appointmentSchema.index({ status: 1, appointment_date: 1 });

module.exports = mongoose.model('Appointment', appointmentSchema);
