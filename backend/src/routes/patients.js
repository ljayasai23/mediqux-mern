'use strict';
const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const db = require('../database/db');
const { Patient, User } = require('../models');
const { addPatientFilter, authorizePatientAccess, requireAdmin, requireDoctorOrAdmin } = require('../middleware/auth');
const { auditMiddleware } = require('../middleware/audit');
const { generateRecordHMAC } = require('../utils/integrity');
const logger = require('../utils/logger');

// Get all patients (with RBAC filtering and HIPAA Audit Trail)
router.get('/', addPatientFilter, auditMiddleware('LIST_PATIENTS', 'PATIENT_PHI'), async (req, res) => {
  try {
    if (req.patientFilter === 'none') {
      return res.json({
        success: true,
        data: [],
        count: 0
      });
    }

    const filter = {};
    if (req.patientFilter) {
      if (!mongoose.Types.ObjectId.isValid(req.patientFilter)) {
        return res.json({ success: true, data: [], count: 0 });
      }
      filter._id = req.patientFilter;
    }

    const patients = await Patient.find(filter)
      .select('first_name last_name date_of_birth gender phone email address created_at')
      .sort({ last_name: 1, first_name: 1 });

    const data = patients.map(p => p.toJSON());

    res.json({
      success: true,
      data,
      count: data.length
    });
  } catch (error) {
    if (global.STANDALONE_PATIENTS_DB && db.isMongoOffline) {
      let list = Object.values(global.STANDALONE_PATIENTS_DB);
      if (req.patientFilter && req.patientFilter !== 'none') {
        list = list.filter(p => String(p.id) === String(req.patientFilter));
      } else if (req.patientFilter === 'none') {
        list = [];
      }
      return res.json({ success: true, data: list, count: list.length });
    }
    logger.error('Error fetching patients:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch patients'
    });
  }
});

// Get single patient by ID - Protected with Object-Level Authorization (IDOR Protection)
router.get('/:id', authorizePatientAccess, auditMiddleware('READ_PATIENT_RECORD', 'PATIENT_PHI'), async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      if (global.STANDALONE_PATIENTS_DB && global.STANDALONE_PATIENTS_DB[id]) {
        const patientData = { ...global.STANDALONE_PATIENTS_DB[id] };
        patientData.integrity_hash = generateRecordHMAC(patientData);
        return res.json({ success: true, data: patientData });
      }
      return res.status(404).json({
        success: false,
        error: 'Patient not found'
      });
    }

    const patient = await Patient.findById(id);

    if (!patient) {
      return res.status(404).json({
        success: false,
        error: 'Patient not found'
      });
    }

    const patientData = patient.toJSON();
    patientData.integrity_hash = generateRecordHMAC(patientData);

    res.json({
      success: true,
      data: patientData
    });
  } catch (error) {
    if (global.STANDALONE_PATIENTS_DB && global.STANDALONE_PATIENTS_DB[req.params.id]) {
      const patientData = { ...global.STANDALONE_PATIENTS_DB[req.params.id] };
      patientData.integrity_hash = generateRecordHMAC(patientData);
      return res.json({
        success: true,
        data: patientData
      });
    }
    logger.error('Error fetching patient:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch patient'
    });
  }
});

// Create new patient - Restricted to Doctors and Admins (HIPAA Least Privilege § 164.312(a)(1))
router.post('/', requireDoctorOrAdmin, auditMiddleware('CREATE_PATIENT_RECORD', 'PATIENT_PHI'), async (req, res) => {
  try {
    const {
      first_name,
      last_name,
      date_of_birth,
      gender,
      phone,
      email,
      address,
      emergency_contact_name,
      emergency_contact_phone
    } = req.body;

    if (!first_name || !last_name) {
      return res.status(400).json({
        success: false,
        error: 'First name and last name are required'
      });
    }

    const newPatient = await Patient.create({
      first_name,
      last_name,
      date_of_birth: date_of_birth || null,
      gender: gender || null,
      phone: phone || null,
      email: email || null,
      address: address || null,
      emergency_contact_name: emergency_contact_name || null,
      emergency_contact_phone: emergency_contact_phone || null
    });

    if (req.user.role !== 'admin' && !req.user.patientId && mongoose.Types.ObjectId.isValid(req.user.id)) {
      await User.findByIdAndUpdate(req.user.id, { patient_id: newPatient._id });
    }

    res.status(201).json({
      success: true,
      data: newPatient.toJSON(),
      message: 'Patient created successfully'
    });
  } catch (error) {
    logger.error('Error creating patient:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to create patient'
    });
  }
});

// Update patient - Protected with Object-Level Authorization
router.put('/:id', authorizePatientAccess, auditMiddleware('UPDATE_PATIENT_RECORD', 'PATIENT_PHI'), async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        error: 'Patient not found'
      });
    }

    const {
      first_name,
      last_name,
      date_of_birth,
      gender,
      phone,
      email,
      address,
      emergency_contact_name,
      emergency_contact_phone
    } = req.body;

    const updated = await Patient.findByIdAndUpdate(
      id,
      {
        first_name,
        last_name,
        date_of_birth,
        gender,
        phone,
        email,
        address,
        emergency_contact_name,
        emergency_contact_phone
      },
      { new: true, runValidators: true }
    );

    if (!updated) {
      return res.status(404).json({
        success: false,
        error: 'Patient not found'
      });
    }

    res.json({
      success: true,
      data: updated.toJSON(),
      message: 'Patient updated successfully'
    });
  } catch (error) {
    logger.error('Error updating patient:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to update patient'
    });
  }
});

// Delete patient - Restricted exclusively to Admins
router.delete('/:id', requireAdmin, auditMiddleware('DELETE_PATIENT_RECORD', 'PATIENT_PHI'), async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        error: 'Patient not found'
      });
    }

    const deleted = await Patient.findByIdAndDelete(id);

    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: 'Patient not found'
      });
    }

    res.json({
      success: true,
      message: 'Patient deleted successfully'
    });
  } catch (error) {
    logger.error('Error deleting patient:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to delete patient'
    });
  }
});

module.exports = router;
