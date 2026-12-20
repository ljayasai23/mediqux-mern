'use strict';
const express = require('express');
const mongoose = require('mongoose');
const multer = require('multer');
const path = require('node:path');
const fs = require('node:fs').promises;
const fsSync = require('node:fs');
const { randomBytes } = require('node:crypto');
const router = express.Router();
const { DiagnosticStudy } = require('../models');
const { addPatientFilter } = require('../middleware/auth');
const logger = require('../utils/logger');

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// --- File upload setup ---
const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const uploadsDir = path.join(__dirname, '../../uploads/diagnostic-studies');
    try {
      await fs.mkdir(uploadsDir, { recursive: true });
      cb(null, uploadsDir);
    } catch (error) {
      cb(error);
    }
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + randomBytes(6).toString('hex');
    cb(null, `study-${uniqueSuffix}${path.extname(file.originalname)}`);
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 20 * 1024 * 1024,
    files: 1,
    fields: 20,
    fieldSize: 1 * 1024 * 1024
  },
  fileFilter: (req, file, cb) => {
    const allowed = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF and image files (JPG, PNG, WEBP) are allowed'));
    }
  }
});

function formatStudy(study) {
  const obj = study.toJSON();
  const pat = study.patient_id && typeof study.patient_id === 'object' && study.patient_id._id ? study.patient_id : null;
  const op = study.ordering_physician_id && typeof study.ordering_physician_id === 'object' && study.ordering_physician_id._id ? study.ordering_physician_id : null;
  const pp = study.performing_physician_id && typeof study.performing_physician_id === 'object' && study.performing_physician_id._id ? study.performing_physician_id : null;
  const inst = study.institution_id && typeof study.institution_id === 'object' && study.institution_id._id ? study.institution_id : null;

  return {
    ...obj,
    patient_id: pat ? String(pat._id) : (obj.patient_id ? String(obj.patient_id) : null),
    patient_first_name: pat?.first_name || null,
    patient_last_name: pat?.last_name || null,
    ordering_physician: op ? { id: String(op._id), first_name: op.first_name, last_name: op.last_name, specialty: op.specialty } : null,
    performing_physician: pp ? { id: String(pp._id), first_name: pp.first_name, last_name: pp.last_name, specialty: pp.specialty } : null,
    institution: inst ? { id: String(inst._id), name: inst.name } : null
  };
}

// --- GET /stats/summary ---
router.get('/stats/summary', addPatientFilter, async (req, res) => {
  try {
    if (req.patientFilter === 'none') {
      return res.json({ success: true, data: { total_studies: 0, this_month: 0, unique_patients: 0 } });
    }

    const filter = {};
    if (req.patientFilter) {
      if (!mongoose.Types.ObjectId.isValid(req.patientFilter)) {
        return res.json({ success: true, data: { total_studies: 0, this_month: 0, unique_patients: 0 } });
      }
      filter.patient_id = req.patientFilter;
    }

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [total_studies, this_month, uniquePatients] = await Promise.all([
      DiagnosticStudy.countDocuments(filter),
      DiagnosticStudy.countDocuments({ ...filter, study_date: { $gte: startOfMonth } }),
      DiagnosticStudy.distinct('patient_id', filter)
    ]);

    res.json({
      success: true,
      data: {
        total_studies,
        this_month,
        unique_patients: uniquePatients.length
      }
    });
  } catch (error) {
    logger.error('Error fetching diagnostic studies stats:', { error: error.message });
    res.status(500).json({ success: false, message: 'Error fetching stats' });
  }
});

// --- GET / (list all) ---
router.get('/', addPatientFilter, async (req, res) => {
  try {
    if (req.patientFilter === 'none') {
      return res.json({ success: true, data: [] });
    }

    const filter = {};
    if (req.patientFilter) {
      if (!mongoose.Types.ObjectId.isValid(req.patientFilter)) {
        return res.json({ success: true, data: [] });
      }
      filter.patient_id = req.patientFilter;
    }

    const { search, study_type } = req.query;
    if (search) {
      const re = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ study_type: re }, { body_region: re }, { findings: re }, { conclusion: re }];
    }
    if (study_type) {
      filter.study_type = String(study_type);
    }

    const studies = await DiagnosticStudy.find(filter)
      .populate('patient_id', 'first_name last_name')
      .populate('ordering_physician_id', 'first_name last_name specialty')
      .populate('performing_physician_id', 'first_name last_name specialty')
      .populate('institution_id', 'name')
      .sort({ study_date: -1, created_at: -1 });

    res.json({ success: true, data: studies.map(formatStudy) });
  } catch (error) {
    logger.error('Error fetching diagnostic studies:', { error: error.message });
    res.status(500).json({ success: false, message: 'Error fetching diagnostic studies' });
  }
});

// --- GET /:id/view ---
router.get('/:id/view', addPatientFilter, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ success: false, error: 'Study or attachment not found' });
    }

    const study = await DiagnosticStudy.findOne({ _id: id, attachment_path: { $ne: null } })
      .populate('patient_id', 'first_name last_name');

    if (!study) {
      return res.status(404).json({ success: false, error: 'Study or attachment not found' });
    }

    if (!fsSync.existsSync(study.attachment_path)) {
      return res.status(404).json({ success: false, error: 'Attachment file not found on server' });
    }

    const date = study.study_date ? new Date(study.study_date).toISOString().slice(0, 10) : 'unknown';
    const patient = `${study.patient_id?.first_name || ''}_${study.patient_id?.last_name || ''}`.replace(/\s+/g, '_');
    const ext = path.extname(study.attachment_original_name || '.pdf');
    const filename = `${study.study_type}_${date}_${patient}${ext}`.replace(/[^a-zA-Z0-9._-]/g, '_');

    res.setHeader('Content-Type', study.attachment_mime_type || 'application/octet-stream');
    res.setHeader('Content-Disposition', `inline; filename="${filename}"`);

    fsSync.createReadStream(study.attachment_path).pipe(res);
  } catch (error) {
    logger.error('Error viewing study attachment:', { error: error.message });
    res.status(500).json({ success: false, error: 'Failed to view attachment' });
  }
});

// --- GET /:id ---
router.get('/:id', addPatientFilter, async (req, res) => {
  try {
    if (req.patientFilter === 'none') {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ success: false, message: 'Study not found' });
    }

    const filter = { _id: id };
    if (req.patientFilter) {
      filter.patient_id = req.patientFilter;
    }

    const study = await DiagnosticStudy.findOne(filter)
      .populate('patient_id', 'first_name last_name')
      .populate('ordering_physician_id', 'first_name last_name specialty')
      .populate('performing_physician_id', 'first_name last_name specialty')
      .populate('institution_id', 'name');

    if (!study) {
      return res.status(404).json({ success: false, message: 'Study not found' });
    }

    res.json({ success: true, data: formatStudy(study) });
  } catch (error) {
    logger.error('Error fetching diagnostic study:', { error: error.message });
    res.status(500).json({ success: false, message: 'Error fetching study' });
  }
});

// --- POST / (create with optional file upload) ---
router.post('/', upload.single('attachment'), addPatientFilter, async (req, res) => {
  try {
    const {
      patient_id, study_type, body_region, study_date,
      ordering_physician_id, performing_physician_id, institution_id,
      clinical_indication, findings, conclusion, notes
    } = req.body;

    if (!patient_id || !study_type || !study_date) {
      return res.status(400).json({ success: false, message: 'patient_id, study_type and study_date are required' });
    }

    if (req.patientFilter === 'none') {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }
    if (req.patientFilter && String(req.patientFilter) !== String(patient_id)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const study = await DiagnosticStudy.create({
      patient_id,
      study_type,
      body_region: body_region || null,
      study_date,
      ordering_physician_id: ordering_physician_id || null,
      performing_physician_id: performing_physician_id || null,
      institution_id: institution_id || null,
      clinical_indication: clinical_indication || null,
      findings: findings || null,
      conclusion: conclusion || null,
      attachment_path: req.file ? req.file.path : null,
      attachment_original_name: req.file ? req.file.originalname : null,
      attachment_mime_type: req.file ? req.file.mimetype : null,
      notes: notes || null
    });

    res.status(201).json({ success: true, data: study.toJSON() });
  } catch (error) {
    logger.error('Error creating diagnostic study:', { error: error.message });
    res.status(500).json({ success: false, message: 'Error creating diagnostic study' });
  }
});

// --- PUT /:id ---
router.put('/:id', upload.single('attachment'), addPatientFilter, async (req, res) => {
  try {
    const { id } = req.params;
    const {
      patient_id, study_type, body_region, study_date,
      ordering_physician_id, performing_physician_id, institution_id,
      clinical_indication, findings, conclusion, notes
    } = req.body;

    if (req.patientFilter === 'none') {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ success: false, message: 'Study not found' });
    }

    const existing = await DiagnosticStudy.findById(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Study not found' });
    }

    if (req.patientFilter && String(existing.patient_id) !== String(req.patientFilter)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    let attachment_path = existing.attachment_path;
    let attachment_original_name = existing.attachment_original_name;
    let attachment_mime_type = existing.attachment_mime_type;

    if (req.file) {
      if (attachment_path) {
        try {
          const uploadsDir = path.resolve('./uploads');
          const filePath = path.resolve(attachment_path);
          if (filePath.startsWith(uploadsDir + path.sep)) {
            await fs.unlink(filePath);
          }
        } catch (error_) {
          logger.warn('Failed to delete old attachment file', { error: error_.message, path: attachment_path });
        }
      }
      attachment_path = req.file.path;
      attachment_original_name = req.file.originalname;
      attachment_mime_type = req.file.mimetype;
    }

    const updated = await DiagnosticStudy.findByIdAndUpdate(
      id,
      {
        patient_id,
        study_type,
        body_region: body_region || null,
        study_date,
        ordering_physician_id: ordering_physician_id || null,
        performing_physician_id: performing_physician_id || null,
        institution_id: institution_id || null,
        clinical_indication: clinical_indication || null,
        findings: findings || null,
        conclusion: conclusion || null,
        attachment_path,
        attachment_original_name,
        attachment_mime_type,
        notes: notes || null
      },
      { new: true, runValidators: true }
    );

    res.json({ success: true, data: updated.toJSON() });
  } catch (error) {
    logger.error('Error updating diagnostic study:', { error: error.message });
    res.status(500).json({ success: false, message: 'Error updating study' });
  }
});

// --- DELETE /:id ---
router.delete('/:id', addPatientFilter, async (req, res) => {
  try {
    if (req.patientFilter === 'none') {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ success: false, message: 'Study not found' });
    }

    const existing = await DiagnosticStudy.findById(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Study not found' });
    }

    if (req.patientFilter && String(existing.patient_id) !== String(req.patientFilter)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    if (existing.attachment_path) {
      try {
        const uploadsDir = path.resolve('./uploads');
        const filePath = path.resolve(existing.attachment_path);
        if (filePath.startsWith(uploadsDir + path.sep)) {
          await fs.unlink(filePath);
        }
      } catch (error_) {
        logger.warn('Failed to delete attachment file', { error: error_.message, path: existing.attachment_path });
      }
    }

    await DiagnosticStudy.findByIdAndDelete(id);
    res.json({ success: true, message: 'Study deleted successfully' });
  } catch (error) {
    logger.error('Error deleting diagnostic study:', { error: error.message });
    res.status(500).json({ success: false, message: 'Error deleting study' });
  }
});

module.exports = router;
