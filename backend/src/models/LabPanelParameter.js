'use strict';
const mongoose = require('mongoose');

const labPanelParameterSchema = new mongoose.Schema({
  panel_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'LabPanel',
    required: true
  },
  parameter_name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 255
  },
  unit: {
    type: String,
    trim: true,
    maxlength: 50,
    default: null
  },
  reference_min: {
    type: Number,
    default: null
  },
  reference_max: {
    type: Number,
    default: null
  },
  gender_specific: {
    type: mongoose.Schema.Types.Mixed,
    default: null
  },
  aliases: {
    type: [String],
    default: null
  }
}, {
  collection: 'lab_panel_parameters',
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

labPanelParameterSchema.index({ panel_id: 1, parameter_name: 1 }, { unique: true });

module.exports = mongoose.model('LabPanelParameter', labPanelParameterSchema);
