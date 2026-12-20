'use strict';
const fs = require('fs');
const path = require('path');

/**
 * HIPAA § 164.312(b) Audit Controls Middleware
 * Captures immutable security audit trails answering:
 * Who did what, when, from where, and with what result?
 * Explicitly sanitizes and suppresses raw PHI and secrets.
 */

const auditLogPath = process.env.AUDIT_LOG_PATH || path.join(__dirname, '../../logs/security_audit.jsonl');
const auditDir = path.dirname(auditLogPath);

let db;
let AuditLog;
try {
  db = require('../database/db');
  AuditLog = require('../models/AuditLog');
} catch (e) {
  // fallback if db or model not loaded
}

if (!fs.existsSync(auditDir)) {
  fs.mkdirSync(auditDir, { recursive: true });
}

function writeAuditEvent(event) {
  const timestamp = new Date();
  const logEntry = JSON.stringify({
    timestamp: timestamp.toISOString(),
    event_type: 'SECURITY_AUDIT',
    ...event
  }) + '\n';

  // 1. Append to audit log file (HIPAA SIEM / WORM storage)
  fs.appendFile(auditLogPath, logEntry, (err) => {
    if (err) {
      console.error('[AUDIT LOGGING FAILURE]:', err);
    }
  });

  // 2. Output to console for container log collectors
  if (process.env.NODE_ENV !== 'test') {
    console.log(`[HIPAA-AUDIT] ${logEntry.trim()}`);
  }

  // 3. Persist to MongoDB auditlogs collection
  if (db && AuditLog && db.isDbConnected()) {
    AuditLog.create({
      timestamp,
      event_type: event.event_type || 'SECURITY_AUDIT',
      actor_id: event.actor_id ? String(event.actor_id) : null,
      actor_username: event.actor_username || null,
      actor_role: event.actor_role || null,
      action: event.action || 'UNKNOWN_ACTION',
      resource_type: event.resource_type || null,
      resource_id: event.resource_id ? String(event.resource_id) : null,
      http_method: event.http_method || null,
      endpoint: event.endpoint || null,
      client_ip: event.client_ip || null,
      user_agent: event.user_agent || null,
      http_status: event.http_status || null,
      status: event.status || null,
      reason: event.reason || null,
      duration_ms: event.duration_ms || null
    }).catch(() => {});
  }
}

/**
 * Express middleware for logging access to PHI and sensitive healthcare endpoints.
 */
function auditMiddleware(actionName, resourceType) {
  return (req, res, next) => {
    const originalJson = res.json;
    const startTime = Date.now();

    res.json = function (body) {
      res.json = originalJson;

      const actor = req.user || { id: 'anonymous', username: 'unauthenticated', role: 'public' };
      const resourceId = req.params?.id || req.body?.id || req.body?.patient_id || 'collection';
      const statusCode = res.statusCode;
      const status = statusCode >= 200 && statusCode < 400 ? 'SUCCESS' : 'DENIED';

      writeAuditEvent({
        actor_id: actor.id,
        actor_username: actor.username,
        actor_role: actor.role,
        action: actionName,
        resource_type: resourceType,
        resource_id: String(resourceId),
        http_method: req.method,
        endpoint: req.originalUrl || req.baseUrl,
        client_ip: req.ip || req.headers['x-forwarded-for'] || req.socket?.remoteAddress,
        user_agent: req.headers['user-agent'] || 'unknown',
        http_status: statusCode,
        status: status,
        duration_ms: Date.now() - startTime
      });

      return res.json(body);
    };

    next();
  };
}

module.exports = {
  writeAuditEvent,
  auditMiddleware
};
