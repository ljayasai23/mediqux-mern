'use strict';
const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema({
  timestamp: {
    type: Date,
    default: Date.now,
    required: true
  },
  event_type: {
    type: String,
    default: 'SECURITY_AUDIT',
    trim: true,
    maxlength: 100
  },
  actor_id: {
    type: String,
    default: null
  },
  actor_username: {
    type: String,
    default: null
  },
  actor_role: {
    type: String,
    default: null
  },
  action: {
    type: String,
    required: true,
    trim: true,
    maxlength: 150
  },
  resource_type: {
    type: String,
    default: null
  },
  resource_id: {
    type: String,
    default: null
  },
  http_method: {
    type: String,
    default: null
  },
  endpoint: {
    type: String,
    default: null
  },
  client_ip: {
    type: String,
    default: null
  },
  user_agent: {
    type: String,
    default: null
  },
  http_status: {
    type: Number,
    default: null
  },
  status: {
    type: String,
    enum: ['SUCCESS', 'DENIED', 'ERROR', null],
    default: null
  },
  reason: {
    type: String,
    default: null
  },
  duration_ms: {
    type: Number,
    default: null
  }
}, {
  timestamps: false,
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

auditLogSchema.index({ timestamp: -1 });
auditLogSchema.index({ status: 1, timestamp: -1 });
auditLogSchema.index({ action: 1 });
auditLogSchema.index({ actor_id: 1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);
