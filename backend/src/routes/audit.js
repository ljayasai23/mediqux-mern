'use strict';
const express = require('express');
const router = express.Router();
const { AuditLog } = require('../models');
const { requireAdmin } = require('../middleware/auth');
const logger = require('../utils/logger');

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * HIPAA § 164.312(b) Audit Controls API
 * Restricted strictly to System Administrators.
 */

// GET /api/audit - Fetch recent audit logs with optional filtering
router.get('/', requireAdmin, async (req, res) => {
  try {
    const { status, action, search, limit = 100 } = req.query;
    const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 500);

    const filter = {};

    if (status && status !== 'ALL') {
      filter.status = String(status);
    }

    if (action) {
      filter.action = new RegExp(escapeRegex(action), 'i');
    }

    if (search) {
      const re = new RegExp(escapeRegex(search), 'i');
      filter.$or = [
        { actor_username: re },
        { action: re },
        { resource_id: re },
        { client_ip: re }
      ];
    }

    const logs = await AuditLog.find(filter)
      .sort({ timestamp: -1 })
      .limit(safeLimit);

    const data = logs.map(l => l.toJSON());

    res.json({
      success: true,
      count: data.length,
      data
    });
  } catch (error) {
    logger.error('Error fetching audit logs:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve HIPAA audit logs'
    });
  }
});

// GET /api/audit/stats - Summary metrics for Admin Security Dashboard
router.get('/stats', requireAdmin, async (req, res) => {
  try {
    const [totalEvents, deniedEvents, aiViolations, phiEvents] = await Promise.all([
      AuditLog.countDocuments(),
      AuditLog.countDocuments({ status: 'DENIED' }),
      AuditLog.countDocuments({ action: /AI_/i, status: 'DENIED' }),
      AuditLog.countDocuments({
        $or: [
          { action: /PHI/i },
          { resource_type: /PATIENT/i }
        ]
      })
    ]);

    res.json({
      success: true,
      stats: {
        totalEvents,
        deniedEvents,
        aiViolations,
        phiEvents
      }
    });
  } catch (error) {
    logger.error('Error fetching audit stats:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve audit metrics'
    });
  }
});

module.exports = router;
