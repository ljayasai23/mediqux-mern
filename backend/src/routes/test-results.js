'use strict';
const express = require('express');
const mongoose = require('mongoose');
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const fsSync = require('fs');
const { randomBytes } = require('node:crypto');
const router = express.Router();
const { TestResult, LabValue, LabPanel, LabPanelParameter, Patient } = require('../models');
const { authenticateToken, addPatientFilter } = require('../middleware/auth');
const logger = require('../utils/logger');

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function generatePdfFilename(testName, testDate, firstName, lastName) {
  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toISOString().split('T')[0];
  };

  const sanitizeFilename = (str) => {
    return str.replace(/[^a-zA-Z0-9]/g, '_').replace(/_+/g, '_').toLowerCase();
  };

  const testNameClean = sanitizeFilename(testName || 'lab_report');
  const dateFormatted = formatDate(testDate);
  const patientName = sanitizeFilename(`${firstName || ''}_${lastName || ''}`.replace(/^_|_$/g, ''));

  return `${testNameClean}_${dateFormatted}_${patientName || 'unknown'}.pdf`;
}

// ============================================================================
// LAB PANELS & PARAMETERS
// ============================================================================

router.get('/panels', async (req, res) => {
  try {
    const [panels, params] = await Promise.all([
      LabPanel.find().sort({ name: 1 }),
      LabPanelParameter.find().sort({ parameter_name: 1 })
    ]);

    const paramMap = new Map();
    for (const p of params) {
      const key = String(p.panel_id);
      if (!paramMap.has(key)) paramMap.set(key, []);
      paramMap.get(key).push({
        id: String(p._id),
        parameter_name: p.parameter_name,
        unit: p.unit,
        reference_min: p.reference_min,
        reference_max: p.reference_max,
        gender_specific: p.gender_specific,
        aliases: p.aliases
      });
    }

    const data = panels.map(panel => {
      const obj = panel.toJSON();
      const list = paramMap.get(obj.id) || [];
      obj.parameter_count = list.length;
      obj.parameters = list.length > 0 ? list : null;
      return obj;
    });

    res.json(data);
  } catch (error) {
    logger.error('Error fetching lab panels:', { error: error.message });
    res.status(500).json({
      success: false,
      message: 'Error fetching lab panels'
    });
  }
});

router.get('/panels/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ success: false, message: 'Lab panel not found' });
    }

    const panel = await LabPanel.findById(id);
    if (!panel) {
      return res.status(404).json({ success: false, message: 'Lab panel not found' });
    }

    const parameters = await LabPanelParameter.find({ panel_id: id }).sort({ parameter_name: 1 });
    const data = panel.toJSON();
    data.parameters = parameters.map(p => p.toJSON());

    res.json(data);
  } catch (error) {
    logger.error('Error fetching lab panel:', { error: error.message });
    res.status(500).json({
      success: false,
      message: 'Error fetching lab panel'
    });
  }
});

router.post('/panels', async (req, res) => {
  try {
    const { name, description, category = 'Blood', parameters = [] } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Panel name is required' });
    }

    const existingPanel = await LabPanel.findOne({
      name: new RegExp(`^${escapeRegex(name.trim())}$`, 'i')
    });

    if (existingPanel) {
      return res.status(400).json({ success: false, message: 'A panel with this name already exists' });
    }

    const newPanel = await LabPanel.create({
      name: name.trim(),
      description: description?.trim() || null,
      category
    });

    const createdParams = [];
    if (Array.isArray(parameters) && parameters.length > 0) {
      for (const param of parameters) {
        if (param.parameter_name && param.parameter_name.trim()) {
          const createdParam = await LabPanelParameter.create({
            panel_id: newPanel._id,
            parameter_name: param.parameter_name.trim(),
            unit: param.unit?.trim() || null,
            reference_min: param.reference_min ?? null,
            reference_max: param.reference_max ?? null,
            gender_specific: param.gender_specific || null,
            aliases: param.aliases || null
          });
          createdParams.push(createdParam.toJSON());
        }
      }
    }

    const panelObj = newPanel.toJSON();
    panelObj.parameters = createdParams.length > 0 ? createdParams : null;

    res.status(201).json({
      success: true,
      message: 'Lab panel created successfully',
      panel: panelObj
    });
  } catch (error) {
    logger.error('Error creating lab panel:', { error: error.message });
    res.status(500).json({
      success: false,
      message: 'Error creating lab panel'
    });
  }
});

router.put('/panels/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, category } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Panel name is required' });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ success: false, message: 'Lab panel not found' });
    }

    const existingPanel = await LabPanel.findById(id);
    if (!existingPanel) {
      return res.status(404).json({ success: false, message: 'Lab panel not found' });
    }

    const duplicatePanel = await LabPanel.findOne({
      _id: { $ne: id },
      name: new RegExp(`^${escapeRegex(name.trim())}$`, 'i')
    });

    if (duplicatePanel) {
      return res.status(400).json({ success: false, message: 'A panel with this name already exists' });
    }

    const updated = await LabPanel.findByIdAndUpdate(
      id,
      {
        name: name.trim(),
        description: description?.trim() || null,
        category: category || 'Blood'
      },
      { new: true, runValidators: true }
    );

    res.json({
      success: true,
      message: 'Lab panel updated successfully',
      panel: updated.toJSON()
    });
  } catch (error) {
    logger.error('Error updating lab panel:', { error: error.message });
    res.status(500).json({
      success: false,
      message: 'Error updating lab panel'
    });
  }
});

router.delete('/panels/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ success: false, message: 'Lab panel not found' });
    }

    const existingPanel = await LabPanel.findById(id);
    if (!existingPanel) {
      return res.status(404).json({ success: false, message: 'Lab panel not found' });
    }

    await LabPanelParameter.deleteMany({ panel_id: id });
    await LabPanel.findByIdAndDelete(id);

    res.json({
      success: true,
      message: 'Lab panel deleted successfully'
    });
  } catch (error) {
    logger.error('Error deleting lab panel:', { error: error.message });
    res.status(500).json({
      success: false,
      message: 'Error deleting lab panel'
    });
  }
});

router.post('/panels/:id/parameters', async (req, res) => {
  try {
    const panelId = req.params.id;
    const {
      parameter_name,
      unit,
      reference_min,
      reference_max,
      gender_specific,
      aliases
    } = req.body;

    if (!parameter_name || !parameter_name.trim()) {
      return res.status(400).json({ success: false, message: 'Parameter name is required' });
    }

    if (!mongoose.Types.ObjectId.isValid(panelId)) {
      return res.status(404).json({ success: false, message: 'Lab panel not found' });
    }

    const panelExists = await LabPanel.findById(panelId);
    if (!panelExists) {
      return res.status(404).json({ success: false, message: 'Lab panel not found' });
    }

    const parameterExists = await LabPanelParameter.findOne({
      panel_id: panelId,
      parameter_name: new RegExp(`^${escapeRegex(parameter_name.trim())}$`, 'i')
    });

    if (parameterExists) {
      return res.status(400).json({ success: false, message: 'Parameter already exists in this panel' });
    }

    const param = await LabPanelParameter.create({
      panel_id: panelId,
      parameter_name: parameter_name.trim(),
      unit: unit?.trim() || null,
      reference_min: reference_min ?? null,
      reference_max: reference_max ?? null,
      gender_specific: gender_specific || null,
      aliases: aliases || null
    });

    res.status(201).json({
      success: true,
      message: 'Parameter added successfully',
      parameter: param.toJSON()
    });
  } catch (error) {
    logger.error('Error adding parameter to panel:', { error: error.message });
    res.status(500).json({
      success: false,
      message: 'Error adding parameter to panel'
    });
  }
});

router.put('/panels/:panelId/parameters/:parameterId', async (req, res) => {
  try {
    const { panelId, parameterId } = req.params;
    const {
      parameter_name,
      unit,
      reference_min,
      reference_max,
      gender_specific,
      aliases
    } = req.body;

    if (!parameter_name || !parameter_name.trim()) {
      return res.status(400).json({ success: false, message: 'Parameter name is required' });
    }

    if (!mongoose.Types.ObjectId.isValid(panelId) || !mongoose.Types.ObjectId.isValid(parameterId)) {
      return res.status(404).json({ success: false, message: 'Parameter not found in this panel' });
    }

    const parameterExists = await LabPanelParameter.findOne({ _id: parameterId, panel_id: panelId });
    if (!parameterExists) {
      return res.status(404).json({ success: false, message: 'Parameter not found in this panel' });
    }

    const duplicateParameter = await LabPanelParameter.findOne({
      _id: { $ne: parameterId },
      panel_id: panelId,
      parameter_name: new RegExp(`^${escapeRegex(parameter_name.trim())}$`, 'i')
    });

    if (duplicateParameter) {
      return res.status(400).json({ success: false, message: 'Another parameter with this name already exists in this panel' });
    }

    const updated = await LabPanelParameter.findByIdAndUpdate(
      parameterId,
      {
        parameter_name: parameter_name.trim(),
        unit: unit?.trim() || null,
        reference_min: reference_min ?? null,
        reference_max: reference_max ?? null,
        gender_specific: gender_specific || null,
        aliases: aliases || null
      },
      { new: true, runValidators: true }
    );

    res.json({
      success: true,
      message: 'Parameter updated successfully',
      parameter: updated.toJSON()
    });
  } catch (error) {
    logger.error('Error updating parameter:', { error: error.message });
    res.status(500).json({
      success: false,
      message: 'Error updating parameter'
    });
  }
});

router.delete('/panels/:panelId/parameters/:parameterId', async (req, res) => {
  try {
    const { panelId, parameterId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(panelId) || !mongoose.Types.ObjectId.isValid(parameterId)) {
      return res.status(404).json({ success: false, message: 'Parameter not found in this panel' });
    }

    const deleted = await LabPanelParameter.findOneAndDelete({ _id: parameterId, panel_id: panelId });
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Parameter not found in this panel' });
    }

    res.json({
      success: true,
      message: 'Parameter deleted successfully'
    });
  } catch (error) {
    logger.error('Error deleting parameter:', { error: error.message });
    res.status(500).json({
      success: false,
      message: 'Error deleting parameter'
    });
  }
});

// ============================================================================
// FILE UPLOAD SETUP
// ============================================================================

const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const uploadsDir = path.join(__dirname, '../../uploads/lab-reports');
    try {
      await fs.mkdir(uploadsDir, { recursive: true });
      cb(null, uploadsDir);
    } catch (error) {
      cb(error);
    }
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + randomBytes(6).toString('hex');
    cb(null, `lab-report-${uniqueSuffix}${path.extname(file.originalname)}`);
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1,
    fields: 20,
    fieldSize: 1 * 1024 * 1024
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are allowed'));
    }
  }
});

// ============================================================================
// TEST RESULTS & LAB VALUES
// ============================================================================

function formatTestResult(tr, labValues = []) {
  const obj = tr.toJSON();
  const pat = tr.patient_id && typeof tr.patient_id === 'object' && tr.patient_id._id ? tr.patient_id : null;
  const inst = tr.institution_id && typeof tr.institution_id === 'object' && tr.institution_id._id ? tr.institution_id : null;
  const appt = tr.appointment_id && typeof tr.appointment_id === 'object' && tr.appointment_id._id ? tr.appointment_id : null;
  const pb = tr.performed_by_id && typeof tr.performed_by_id === 'object' && tr.performed_by_id._id ? tr.performed_by_id : null;

  return {
    ...obj,
    patient_id: pat ? String(pat._id) : (obj.patient_id ? String(obj.patient_id) : null),
    institution_id: inst ? String(inst._id) : (obj.institution_id ? String(obj.institution_id) : null),
    appointment_id: appt ? String(appt._id) : (obj.appointment_id ? String(obj.appointment_id) : null),
    performed_by_id: pb ? String(pb._id) : (obj.performed_by_id ? String(obj.performed_by_id) : null),
    patient_first_name: pat?.first_name || null,
    patient_last_name: pat?.last_name || null,
    patient_phone: pat?.phone || null,
    patient_email: pat?.email || null,
    institution_name: inst?.name || null,
    performed_by: pb ? { id: String(pb._id), first_name: pb.first_name, last_name: pb.last_name, specialty: pb.specialty } : null,
    appointment_date: appt?.appointment_date || null,
    appointment_type: appt?.type || null,
    lab_values: labValues
  };
}

// Get test result statistics (must be before /:id)
router.get('/stats/summary', authenticateToken, addPatientFilter, async (req, res) => {
  try {
    if (req.patientFilter === 'none') {
      return res.json({
        success: true,
        data: { total_reports: 0, unique_patients: 0, recent_reports: 0, abnormal_values: 0 }
      });
    }

    const filter = {};
    if (req.patientFilter) {
      if (!mongoose.Types.ObjectId.isValid(req.patientFilter)) {
        return res.json({
          success: true,
          data: { total_reports: 0, unique_patients: 0, recent_reports: 0, abnormal_values: 0 }
        });
      }
      filter.patient_id = req.patientFilter;
    }

    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const reports = await TestResult.find(filter).select('_id patient_id created_at');
    const reportIds = reports.map(r => r._id);

    const [uniquePatients, recent_reports, abnormal_values] = await Promise.all([
      TestResult.distinct('patient_id', filter),
      TestResult.countDocuments({ ...filter, created_at: { $gte: thirtyDaysAgo } }),
      LabValue.countDocuments({
        test_result_id: { $in: reportIds },
        status: { $in: ['high', 'low', 'critical', 'High', 'Low', 'Critical'] }
      })
    ]);

    res.json({
      success: true,
      data: {
        total_reports: reports.length,
        unique_patients: uniquePatients.length,
        recent_reports,
        abnormal_values
      }
    });
  } catch (error) {
    logger.error('Error fetching test result statistics:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch test result statistics'
    });
  }
});

// Get all test results (with RBAC filtering)
router.get('/', authenticateToken, addPatientFilter, async (req, res) => {
  try {
    if (req.patientFilter === 'none') {
      return res.json({ success: true, data: [], count: 0 });
    }

    const { search, test_type, date_range } = req.query;
    const filter = {};

    if (req.patientFilter) {
      if (!mongoose.Types.ObjectId.isValid(req.patientFilter)) {
        return res.json({ success: true, data: [], count: 0 });
      }
      filter.patient_id = req.patientFilter;
    }

    if (test_type) {
      filter.test_type = String(test_type);
    }

    if (date_range) {
      const daysAgo = { week: 7, month: 30, '3months': 90, year: 365 };
      if (daysAgo[date_range]) {
        filter.test_date = { $gte: new Date(Date.now() - daysAgo[date_range] * 24 * 60 * 60 * 1000) };
      }
    }

    const results = await TestResult.find(filter)
      .populate('patient_id', 'first_name last_name phone email')
      .populate('institution_id', 'name')
      .populate('appointment_id', 'appointment_date')
      .populate('performed_by_id', 'first_name last_name specialty')
      .sort({ test_date: -1, created_at: -1 });

    const ids = results.map(r => r._id);
    const allLabValues = await LabValue.find({ test_result_id: { $in: ids } });
    const lvMap = new Map();
    for (const lv of allLabValues) {
      const key = String(lv.test_result_id);
      if (!lvMap.has(key)) lvMap.set(key, []);
      lvMap.get(key).push({
        id: String(lv._id),
        parameter_name: lv.parameter_name,
        value: lv.value,
        unit: lv.unit,
        reference_range: lv.reference_range,
        status: lv.status
      });
    }

    let data = results.map(tr => formatTestResult(tr, lvMap.get(String(tr._id)) || []));

    if (search) {
      const q = String(search).toLowerCase();
      data = data.filter(item =>
        (item.test_name || '').toLowerCase().includes(q) ||
        (item.patient_first_name || '').toLowerCase().includes(q) ||
        (item.patient_last_name || '').toLowerCase().includes(q) ||
        (item.test_type || '').toLowerCase().includes(q)
      );
    }

    res.json({
      success: true,
      data,
      count: data.length
    });
  } catch (error) {
    logger.error('Error fetching test results:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch test results'
    });
  }
});

// Get single test result by ID
router.get('/:id', authenticateToken, addPatientFilter, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ success: false, error: 'Test result not found' });
    }

    const tr = await TestResult.findById(id)
      .populate('patient_id', 'first_name last_name phone email')
      .populate('institution_id', 'name')
      .populate('appointment_id', 'appointment_date type')
      .populate('performed_by_id', 'first_name last_name specialty');

    if (!tr) {
      return res.status(404).json({ success: false, error: 'Test result not found' });
    }

    const labValues = await LabValue.find({ test_result_id: id }).sort({ created_at: 1 });
    const formattedLv = labValues.map(lv => lv.toJSON());

    res.json({
      success: true,
      data: formatTestResult(tr, formattedLv)
    });
  } catch (error) {
    logger.error('Error fetching test result:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch test result'
    });
  }
});

// Upload PDF report
router.post('/upload', upload.single('pdfFile'), authenticateToken, addPatientFilter, async (req, res) => {
  try {
    const {
      patientId,
      appointmentId,
      testName,
      testType,
      testDate,
      institutionId,
      performedById
    } = req.body;

    const pdfFile = req.file;

    if (!patientId || !testName || !testType || !testDate || !pdfFile) {
      return res.status(400).json({
        success: false,
        error: 'Patient, test name, test type, test date, and PDF file are required'
      });
    }

    if (!mongoose.Types.ObjectId.isValid(patientId)) {
      return res.status(400).json({ success: false, error: 'Patient not found' });
    }
    const patientCheck = await Patient.findById(patientId).select('_id');
    if (!patientCheck) {
      return res.status(400).json({ success: false, error: 'Patient not found' });
    }

    const tr = await TestResult.create({
      patient_id: patientId,
      appointment_id: appointmentId || null,
      test_name: testName,
      test_type: testType,
      test_date: testDate,
      institution_id: institutionId || null,
      performed_by_id: performedById || null,
      pdf_file_path: pdfFile.path
    });

    res.status(200).json({
      success: true,
      message: 'PDF lab report uploaded successfully',
      data: {
        id: String(tr._id),
        testName,
        fileName: pdfFile.originalname
      }
    });
  } catch (error) {
    logger.error('Error uploading lab report:', { error: error.message });

    if (req.file && req.file.path) {
      try {
        const uploadsDir = path.resolve('./uploads');
        const filePath = path.resolve(req.file.path);
        if (filePath.startsWith(uploadsDir + path.sep)) {
          await fs.unlink(filePath);
        }
      } catch (unlinkError) {
        logger.error('Error deleting uploaded file:', { error: unlinkError.message });
      }
    }

    res.status(500).json({
      success: false,
      error: 'Failed to upload lab report'
    });
  }
});

// Add lab values to existing test result
router.post('/:id/lab-values', authenticateToken, addPatientFilter, async (req, res) => {
  try {
    const { id } = req.params;
    const { lab_values } = req.body;

    if (!lab_values || !Array.isArray(lab_values) || lab_values.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Lab values array is required'
      });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ success: false, error: 'Test result not found' });
    }

    const testResultCheck = await TestResult.findById(id).select('_id');
    if (!testResultCheck) {
      return res.status(404).json({ success: false, error: 'Test result not found' });
    }

    await LabValue.deleteMany({ test_result_id: id });

    let insertedCount = 0;
    for (const labValue of lab_values) {
      const numVal = Number.parseFloat(labValue.value);
      const valueInRange = !Number.isNaN(numVal) && Math.abs(numVal) < 10_000_000;
      if (labValue.parameter_name && labValue.value !== null && labValue.value !== '' && valueInRange) {
        await LabValue.create({
          test_result_id: id,
          parameter_name: labValue.parameter_name,
          value: numVal,
          unit: labValue.unit || null,
          reference_range: labValue.reference_range || null,
          status: labValue.status || 'normal'
        });
        insertedCount++;
      }
    }

    res.json({
      success: true,
      message: 'Lab values saved successfully',
      count: insertedCount
    });
  } catch (error) {
    logger.error('Error saving lab values:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to save lab values'
    });
  }
});

// Create test result with manual lab values
router.post('/', authenticateToken, addPatientFilter, async (req, res) => {
  try {
    const {
      patient_id,
      appointment_id,
      test_name,
      test_type,
      test_date,
      institution_id,
      performed_by_id,
      lab_values
    } = req.body;

    if (!patient_id || !test_name || !test_type || !test_date) {
      return res.status(400).json({
        success: false,
        error: 'Patient, test name, test type, and test date are required'
      });
    }

    if (!mongoose.Types.ObjectId.isValid(patient_id)) {
      return res.status(400).json({ success: false, error: 'Patient not found' });
    }

    const patientCheck = await Patient.findById(patient_id).select('_id');
    if (!patientCheck) {
      return res.status(400).json({ success: false, error: 'Patient not found' });
    }

    const testResult = await TestResult.create({
      patient_id,
      appointment_id: appointment_id || null,
      test_name,
      test_type,
      test_date,
      institution_id: institution_id || null,
      performed_by_id: performed_by_id || null
    });

    if (lab_values && Array.isArray(lab_values) && lab_values.length > 0) {
      for (const labValue of lab_values) {
        const numVal = Number.parseFloat(labValue.value);
        const valueInRange = !Number.isNaN(numVal) && Math.abs(numVal) < 10_000_000;
        if (labValue.parameter_name && labValue.value !== null && labValue.value !== '' && valueInRange) {
          await LabValue.create({
            test_result_id: testResult._id,
            parameter_name: labValue.parameter_name,
            value: numVal,
            unit: labValue.unit || null,
            reference_range: labValue.reference_range || null,
            status: labValue.status || 'normal'
          });
        }
      }
    }

    res.status(201).json({
      success: true,
      data: testResult.toJSON(),
      message: 'Lab report created successfully'
    });
  } catch (error) {
    logger.error('Error creating test result:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to create test result'
    });
  }
});

// Update test result and lab values
router.put('/:id', authenticateToken, addPatientFilter, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ success: false, error: 'Test result not found' });
    }

    const {
      test_name,
      test_type,
      test_date,
      institution_id,
      performed_by_id,
      appointment_id,
      lab_values
    } = req.body;

    const updated = await TestResult.findByIdAndUpdate(
      id,
      {
        test_name,
        test_type,
        test_date,
        institution_id: institution_id || null,
        performed_by_id: performed_by_id || null,
        appointment_id: appointment_id || null
      },
      { new: true, runValidators: true }
    );

    if (!updated) {
      return res.status(404).json({ success: false, error: 'Test result not found' });
    }

    if (lab_values && Array.isArray(lab_values)) {
      await LabValue.deleteMany({ test_result_id: id });
      for (const labValue of lab_values) {
        const numVal = Number.parseFloat(labValue.value);
        if (labValue.parameter_name && !Number.isNaN(numVal)) {
          await LabValue.create({
            test_result_id: id,
            parameter_name: labValue.parameter_name,
            value: numVal,
            unit: labValue.unit || null,
            reference_range: labValue.reference_range || null,
            status: labValue.status || 'normal'
          });
        }
      }
    }

    res.json({
      success: true,
      data: updated.toJSON(),
      message: 'Test result updated successfully'
    });
  } catch (error) {
    logger.error('Error updating test result:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to update test result'
    });
  }
});

// Delete test result
router.delete('/:id', authenticateToken, addPatientFilter, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ success: false, error: 'Test result not found' });
    }

    const deleted = await TestResult.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ success: false, error: 'Test result not found' });
    }

    await LabValue.deleteMany({ test_result_id: id });

    if (deleted.pdf_file_path) {
      try {
        const uploadsDir = path.resolve('./uploads');
        const filePath = path.resolve(deleted.pdf_file_path);
        if (filePath.startsWith(uploadsDir + path.sep)) {
          await fs.unlink(filePath);
        }
      } catch (fileError) {
        logger.error('Error deleting PDF file:', { error: fileError.message });
      }
    }

    res.json({
      success: true,
      message: `Test result "${deleted.test_name}" deleted successfully`
    });
  } catch (error) {
    logger.error('Error deleting test result:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to delete test result'
    });
  }
});

// Download PDF file
router.get('/:id/download', authenticateToken, addPatientFilter, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ success: false, error: 'Test result not found' });
    }

    const tr = await TestResult.findById(id).populate('patient_id', 'first_name last_name');
    if (!tr) {
      return res.status(404).json({ success: false, error: 'Test result not found' });
    }

    if (!tr.pdf_file_path) {
      return res.status(404).json({ success: false, error: 'PDF file not available for this test result' });
    }

    try {
      await fs.access(tr.pdf_file_path);
    } catch (error) {
      return res.status(404).json({ success: false, error: 'PDF file not found on server' });
    }

    const filename = generatePdfFilename(
      tr.test_name,
      tr.test_date,
      tr.patient_id?.first_name,
      tr.patient_id?.last_name
    );

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    fsSync.createReadStream(tr.pdf_file_path).pipe(res);
  } catch (error) {
    logger.error('Error downloading PDF:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to download PDF'
    });
  }
});

// View PDF inline in browser
router.get('/:id/view', authenticateToken, addPatientFilter, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ success: false, error: 'Test result or PDF file not found' });
    }

    const tr = await TestResult.findOne({ _id: id, pdf_file_path: { $ne: null } })
      .populate('patient_id', 'first_name last_name');

    if (!tr) {
      return res.status(404).json({ success: false, error: 'Test result or PDF file not found' });
    }

    if (!fsSync.existsSync(tr.pdf_file_path)) {
      return res.status(404).json({ success: false, error: 'PDF file not found on server' });
    }

    const filename = generatePdfFilename(
      tr.test_name,
      tr.test_date,
      tr.patient_id?.first_name,
      tr.patient_id?.last_name
    );

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${filename}"`);

    fsSync.createReadStream(tr.pdf_file_path).pipe(res);
  } catch (error) {
    logger.error('Error viewing PDF:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to view PDF'
    });
  }
});

// Get lab values by test result ID
router.get('/:id/lab-values', authenticateToken, addPatientFilter, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.json({ success: true, data: [], count: 0 });
    }

    const tr = await TestResult.findById(id).select('test_name test_date');
    if (!tr) {
      return res.json({ success: true, data: [], count: 0 });
    }

    const labValues = await LabValue.find({ test_result_id: id }).sort({ created_at: 1 });
    const data = labValues.map(lv => ({
      ...lv.toJSON(),
      test_name: tr.test_name,
      test_date: tr.test_date
    }));

    res.json({
      success: true,
      data,
      count: data.length
    });
  } catch (error) {
    logger.error('Error fetching lab values:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch lab values'
    });
  }
});

module.exports = router;

// Export pure utility functions for unit testing
module.exports.generatePdfFilename = generatePdfFilename;
