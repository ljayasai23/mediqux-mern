'use strict';
const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const { Prescription, Appointment, Medication, PatientMedication } = require('../models');
const { addPatientFilter, authorizePrescriptionAccess, requireDoctorOrAdmin } = require('../middleware/auth');
const { auditMiddleware } = require('../middleware/audit');
const { generateRecordHMAC } = require('../utils/integrity');
const logger = require('../utils/logger');

async function hydratePrescription(rx, pmMap = null) {
  const obj = rx.toJSON();
  const appt = rx.appointment_id && typeof rx.appointment_id === 'object' && rx.appointment_id._id ? rx.appointment_id : null;
  const pat = appt?.patient_id && typeof appt.patient_id === 'object' ? appt.patient_id : null;
  const doc = appt?.doctor_id && typeof appt.doctor_id === 'object' ? appt.doctor_id : null;
  const inst = appt?.institution_id && typeof appt.institution_id === 'object' ? appt.institution_id : null;
  const med = rx.medication_id && typeof rx.medication_id === 'object' && rx.medication_id._id ? rx.medication_id : null;

  const patientIdStr = pat ? String(pat._id) : (appt?.patient_id ? String(appt.patient_id) : null);
  const medIdStr = med ? String(med._id) : (obj.medication_id ? String(obj.medication_id) : null);

  let pm = null;
  if (pmMap && patientIdStr && medIdStr) {
    pm = pmMap.get(`${patientIdStr}:${medIdStr}`) || null;
  } else if (patientIdStr && medIdStr) {
    pm = await PatientMedication.findOne({ patient_id: patientIdStr, medication_id: medIdStr });
  }

  return {
    id: obj.id,
    appointment_id: appt ? String(appt._id) : (obj.appointment_id ? String(obj.appointment_id) : null),
    medication_id: medIdStr,
    dosage: obj.dosage,
    frequency: obj.frequency,
    duration: obj.duration,
    instructions: obj.instructions,
    created_at: obj.created_at,
    updated_at: obj.updated_at,
    patient_id: patientIdStr,
    patient_first_name: pat?.first_name || null,
    patient_last_name: pat?.last_name || null,
    patient_phone: pat?.phone || null,
    patient_email: pat?.email || null,
    medication_name: med?.name || null,
    medication_generic_name: med?.generic_name || null,
    medication_manufacturer: med?.manufacturer || null,
    medication_description: med?.description || null,
    appointment_date: appt?.appointment_date || null,
    appointment_type: appt?.type || null,
    appointment_status: appt?.status || null,
    appointment_notes: appt?.notes || null,
    doctor_first_name: doc?.first_name || null,
    doctor_last_name: doc?.last_name || null,
    doctor_specialty: doc?.specialty || null,
    institution_name: inst?.name || null,
    status: pm?.status || 'active',
    start_date: pm?.start_date || null,
    end_date: pm?.end_date || null,
    medication_notes: pm?.notes || null
  };
}

// Get prescription statistics (MUST be before /:id parameterized route)
router.get('/stats/summary', addPatientFilter, async (req, res) => {
  try {
    if (req.patientFilter === 'none') {
      return res.json({
        success: true,
        data: { total_prescriptions: 0, active_prescriptions: 0, unique_patients: 0, recent_prescriptions: 0 }
      });
    }

    let apptFilter = {};
    if (req.patientFilter) {
      if (!mongoose.Types.ObjectId.isValid(req.patientFilter)) {
        return res.json({
          success: true,
          data: { total_prescriptions: 0, active_prescriptions: 0, unique_patients: 0, recent_prescriptions: 0 }
        });
      }
      apptFilter.patient_id = req.patientFilter;
    }

    const appts = await Appointment.find(apptFilter).select('_id patient_id');
    const apptIds = appts.map(a => a._id);
    const rxFilter = req.patientFilter ? { appointment_id: { $in: apptIds } } : {};

    const prescriptions = await Prescription.find(rxFilter).populate('appointment_id', 'patient_id');
    const pms = await PatientMedication.find(req.patientFilter ? { patient_id: req.patientFilter } : {});
    const pmMap = new Map(pms.map(pm => [`${pm.patient_id}:${pm.medication_id}`, pm.status]));

    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const uniquePatients = new Set();
    let activeCount = 0;
    let recentCount = 0;

    for (const rx of prescriptions) {
      const pid = rx.appointment_id?.patient_id ? String(rx.appointment_id.patient_id) : null;
      if (pid) uniquePatients.add(pid);
      const st = pid ? (pmMap.get(`${pid}:${rx.medication_id}`) || 'active') : 'active';
      if (st === 'active') activeCount++;
      if (rx.created_at && new Date(rx.created_at) >= thirtyDaysAgo) recentCount++;
    }

    res.json({
      success: true,
      data: {
        total_prescriptions: prescriptions.length,
        active_prescriptions: activeCount,
        unique_patients: uniquePatients.size,
        recent_prescriptions: recentCount
      }
    });
  } catch (error) {
    logger.error('Error fetching prescription stats:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch prescription statistics'
    });
  }
});

// Get prescriptions by patient
router.get('/patient/:patient_id', addPatientFilter, async (req, res) => {
  try {
    const { patient_id } = req.params;
    const { status } = req.query;

    if (!mongoose.Types.ObjectId.isValid(patient_id)) {
      return res.status(400).json({ success: false, error: 'Invalid patient ID' });
    }

    if (req.patientFilter === 'none') {
      return res.json({ success: true, data: [], count: 0 });
    }

    if (req.patientFilter && String(req.patientFilter) !== String(patient_id)) {
      return res.status(403).json({ success: false, error: 'Access denied' });
    }

    const appts = await Appointment.find({ patient_id }).select('_id');
    const apptIds = appts.map(a => a._id);

    const rxList = await Prescription.find({ appointment_id: { $in: apptIds } })
      .populate({
        path: 'appointment_id',
        populate: [
          { path: 'patient_id', select: 'first_name last_name phone email' },
          { path: 'doctor_id', select: 'first_name last_name specialty' },
          { path: 'institution_id', select: 'name' }
        ]
      })
      .populate('medication_id', 'name generic_name manufacturer description')
      .sort({ created_at: -1 });

    const pms = await PatientMedication.find({ patient_id });
    const pmMap = new Map(pms.map(pm => [`${pm.patient_id}:${pm.medication_id}`, pm]));

    let data = await Promise.all(rxList.map(async rx => {
      const h = await hydratePrescription(rx, pmMap);
      h.current_status = h.status;
      return h;
    }));

    if (status) {
      data = data.filter(d => d.current_status === status);
    }

    res.json({
      success: true,
      data,
      count: data.length
    });
  } catch (error) {
    logger.error('Error fetching patient prescriptions:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch patient prescriptions'
    });
  }
});

// Get prescriptions by appointment
router.get('/appointment/:appointment_id', addPatientFilter, async (req, res) => {
  try {
    const { appointment_id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(appointment_id)) {
      return res.status(400).json({ success: false, error: 'Invalid appointment ID' });
    }

    if (req.patientFilter === 'none') {
      return res.json({ success: true, data: [], count: 0 });
    }

    const appt = await Appointment.findById(appointment_id).select('patient_id');
    if (!appt) {
      return res.json({ success: true, data: [], count: 0 });
    }

    if (req.patientFilter && String(appt.patient_id) !== String(req.patientFilter)) {
      return res.json({ success: true, data: [], count: 0 });
    }

    const rxList = await Prescription.find({ appointment_id })
      .populate({
        path: 'appointment_id',
        populate: [
          { path: 'patient_id', select: 'first_name last_name phone email' },
          { path: 'doctor_id', select: 'first_name last_name specialty' },
          { path: 'institution_id', select: 'name' }
        ]
      })
      .populate('medication_id', 'name generic_name manufacturer description')
      .sort({ created_at: -1 });

    const pms = await PatientMedication.find({ patient_id: appt.patient_id });
    const pmMap = new Map(pms.map(pm => [`${pm.patient_id}:${pm.medication_id}`, pm]));

    const data = await Promise.all(rxList.map(async rx => {
      const h = await hydratePrescription(rx, pmMap);
      h.current_status = h.status;
      return h;
    }));

    res.json({
      success: true,
      data,
      count: data.length
    });
  } catch (error) {
    logger.error('Error fetching appointment prescriptions:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch appointment prescriptions'
    });
  }
});

// Get all prescriptions with detailed information (with RBAC filtering)
router.get('/', addPatientFilter, async (req, res) => {
  try {
    if (req.patientFilter === 'none') {
      return res.json({ success: true, data: [], count: 0 });
    }

    const { search, status } = req.query;

    let rxFilter = {};
    if (req.patientFilter) {
      if (!mongoose.Types.ObjectId.isValid(req.patientFilter)) {
        return res.json({ success: true, data: [], count: 0 });
      }
      const appts = await Appointment.find({ patient_id: req.patientFilter }).select('_id');
      rxFilter.appointment_id = { $in: appts.map(a => a._id) };
    }

    const rxList = await Prescription.find(rxFilter)
      .populate({
        path: 'appointment_id',
        populate: [
          { path: 'patient_id', select: 'first_name last_name phone email' },
          { path: 'doctor_id', select: 'first_name last_name specialty' },
          { path: 'institution_id', select: 'name' }
        ]
      })
      .populate('medication_id', 'name generic_name manufacturer')
      .sort({ created_at: -1 });

    const pms = await PatientMedication.find(req.patientFilter ? { patient_id: req.patientFilter } : {});
    const pmMap = new Map(pms.map(pm => [`${pm.patient_id}:${pm.medication_id}`, pm]));

    let data = await Promise.all(rxList.map(rx => hydratePrescription(rx, pmMap)));

    if (search) {
      const q = String(search).toLowerCase();
      data = data.filter(item =>
        (item.patient_first_name || '').toLowerCase().includes(q) ||
        (item.patient_last_name || '').toLowerCase().includes(q) ||
        (item.medication_name || '').toLowerCase().includes(q) ||
        (item.medication_generic_name || '').toLowerCase().includes(q) ||
        (item.doctor_first_name || '').toLowerCase().includes(q) ||
        (item.doctor_last_name || '').toLowerCase().includes(q)
      );
    }

    if (status) {
      data = data.filter(item => item.status === status);
    }

    res.json({
      success: true,
      data,
      count: data.length
    });
  } catch (error) {
    logger.error('Error fetching prescriptions:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch prescriptions'
    });
  }
});

// Get single prescription by ID - Protected with Object-Level Authorization (IDOR Protection)
router.get('/:id', authorizePrescriptionAccess, auditMiddleware('READ_PRESCRIPTION', 'PRESCRIPTION_PHI'), async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        error: 'Prescription not found'
      });
    }

    const rx = await Prescription.findById(id)
      .populate({
        path: 'appointment_id',
        populate: [
          { path: 'patient_id', select: 'first_name last_name phone email' },
          { path: 'doctor_id', select: 'first_name last_name specialty' },
          { path: 'institution_id', select: 'name' }
        ]
      })
      .populate('medication_id', 'name generic_name manufacturer description');

    if (!rx) {
      return res.status(404).json({
        success: false,
        error: 'Prescription not found'
      });
    }

    const prescriptionData = await hydratePrescription(rx);
    prescriptionData.integrity_hash = generateRecordHMAC(prescriptionData);

    res.json({
      success: true,
      data: prescriptionData
    });
  } catch (error) {
    logger.error('Error fetching prescription:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch prescription'
    });
  }
});

// Create new prescription - Restricted to Doctors and Admins
router.post('/', requireDoctorOrAdmin, auditMiddleware('CREATE_PRESCRIPTION', 'PRESCRIPTION_PHI'), async (req, res) => {
  try {
    const {
      appointment_id,
      medication_id,
      dosage,
      frequency,
      duration,
      instructions,
      status = 'active'
    } = req.body;

    if (!appointment_id || !medication_id || !dosage || !frequency || !duration) {
      return res.status(400).json({
        success: false,
        error: 'Appointment, medication, dosage, frequency, and duration are required'
      });
    }

    if (!mongoose.Types.ObjectId.isValid(appointment_id)) {
      return res.status(400).json({ success: false, error: 'Appointment not found' });
    }
    const appointment = await Appointment.findById(appointment_id).select('patient_id');
    if (!appointment) {
      return res.status(400).json({ success: false, error: 'Appointment not found' });
    }

    if (!mongoose.Types.ObjectId.isValid(medication_id)) {
      return res.status(400).json({ success: false, error: 'Medication not found' });
    }
    const medication = await Medication.findById(medication_id).select('name');
    if (!medication) {
      return res.status(400).json({ success: false, error: 'Medication not found' });
    }

    const prescription = await Prescription.create({
      appointment_id,
      medication_id,
      dosage,
      frequency,
      duration,
      instructions: instructions || null
    });

    const noteLine = `${dosage}, ${frequency}, ${duration}${instructions ? ' - ' + instructions : ''}`;
    const existingPM = await PatientMedication.findOne({
      patient_id: appointment.patient_id,
      medication_id
    });

    if (existingPM) {
      existingPM.status = status;
      existingPM.notes = existingPM.notes
        ? `${existingPM.notes}\n--- New Prescription ---\n${noteLine}`
        : noteLine;
      await existingPM.save();
    } else {
      await PatientMedication.create({
        patient_id: appointment.patient_id,
        medication_id,
        status,
        start_date: new Date(),
        notes: noteLine
      });
    }

    res.status(201).json({
      success: true,
      data: prescription.toJSON(),
      message: 'Prescription created successfully'
    });
  } catch (error) {
    logger.error('Error creating prescription:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to create prescription'
    });
  }
});

// Update prescription - Restricted to Doctors and Admins
router.put('/:id', requireDoctorOrAdmin, auditMiddleware('UPDATE_PRESCRIPTION', 'PRESCRIPTION_PHI'), async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ success: false, error: 'Prescription not found' });
    }

    const {
      appointment_id,
      medication_id,
      dosage,
      frequency,
      duration,
      instructions,
      status = 'active'
    } = req.body;

    if (!appointment_id || !medication_id || !dosage || !frequency || !duration) {
      return res.status(400).json({
        success: false,
        error: 'Appointment, medication, dosage, frequency, and duration are required'
      });
    }

    const updated = await Prescription.findByIdAndUpdate(
      id,
      {
        appointment_id,
        medication_id,
        dosage,
        frequency,
        duration,
        instructions: instructions || null
      },
      { new: true, runValidators: true }
    );

    if (!updated) {
      return res.status(404).json({
        success: false,
        error: 'Prescription not found'
      });
    }

    const appointment = await Appointment.findById(appointment_id).select('patient_id');
    if (appointment) {
      await PatientMedication.findOneAndUpdate(
        { patient_id: appointment.patient_id, medication_id },
        {
          $set: { status },
          $setOnInsert: { start_date: new Date() }
        },
        { upsert: true, new: true }
      );
    }

    res.json({
      success: true,
      data: updated.toJSON(),
      message: 'Prescription updated successfully'
    });
  } catch (error) {
    logger.error('Error updating prescription:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to update prescription'
    });
  }
});

// Delete prescription - Restricted to Doctors and Admins
router.delete('/:id', requireDoctorOrAdmin, auditMiddleware('DELETE_PRESCRIPTION', 'PRESCRIPTION_PHI'), async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ success: false, error: 'Prescription not found' });
    }

    const deleted = await Prescription.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: 'Prescription not found'
      });
    }

    res.json({
      success: true,
      message: 'Prescription deleted successfully'
    });
  } catch (error) {
    logger.error('Error deleting prescription:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to delete prescription'
    });
  }
});

module.exports = router;
