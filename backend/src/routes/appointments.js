'use strict';
const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const { Appointment, TestResult } = require('../models');
const { addPatientFilter } = require('../middleware/auth');
const logger = require('../utils/logger');

function formatAppointmentRow(doc) {
  const obj = doc.toJSON();
  const pat = doc.patient_id && typeof doc.patient_id === 'object' && doc.patient_id._id ? doc.patient_id : null;
  const docRef = doc.doctor_id && typeof doc.doctor_id === 'object' && doc.doctor_id._id ? doc.doctor_id : null;
  const inst = doc.institution_id && typeof doc.institution_id === 'object' && doc.institution_id._id ? doc.institution_id : null;

  return {
    ...obj,
    patient_id: pat ? String(pat._id) : (obj.patient_id ? String(obj.patient_id) : null),
    patient_first_name: pat?.first_name || null,
    patient_last_name: pat?.last_name || null,
    patient_phone: pat?.phone || null,
    patient_email: pat?.email || null,
    doctor_id: docRef ? String(docRef._id) : (obj.doctor_id ? String(obj.doctor_id) : null),
    doctor_first_name: docRef?.first_name || null,
    doctor_last_name: docRef?.last_name || null,
    doctor_specialty: docRef?.specialty || null,
    institution_id: inst ? String(inst._id) : (obj.institution_id ? String(obj.institution_id) : null),
    institution_name: inst?.name || null,
    institution_type: inst?.type || null
  };
}

// Get upcoming appointments (for dashboard) - must be before /:id route
router.get('/dashboard/upcoming', addPatientFilter, async (req, res) => {
  try {
    if (req.patientFilter === 'none') {
      return res.json({ success: true, data: [] });
    }

    const filter = {
      appointment_date: { $gte: new Date() },
      status: 'scheduled'
    };

    if (req.patientFilter) {
      if (!mongoose.Types.ObjectId.isValid(req.patientFilter)) {
        return res.json({ success: true, data: [] });
      }
      filter.patient_id = req.patientFilter;
    }

    const appointments = await Appointment.find(filter)
      .populate('patient_id', 'first_name last_name')
      .populate('doctor_id', 'first_name last_name')
      .sort({ appointment_date: 1 })
      .limit(5);

    const data = appointments.map(a => ({
      id: String(a._id),
      appointment_date: a.appointment_date,
      type: a.type,
      status: a.status,
      patient_first_name: a.patient_id?.first_name || null,
      patient_last_name: a.patient_id?.last_name || null,
      doctor_first_name: a.doctor_id?.first_name || null,
      doctor_last_name: a.doctor_id?.last_name || null
    }));

    res.json({ success: true, data });
  } catch (error) {
    logger.error('Error fetching upcoming appointments:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch upcoming appointments'
    });
  }
});

// Get appointment statistics - must be before /:id route
router.get('/stats/summary', addPatientFilter, async (req, res) => {
  try {
    if (req.patientFilter === 'none') {
      return res.json({
        success: true,
        data: { total_appointments: 0, upcoming: 0, completed: 0, cancelled: 0, today: 0 }
      });
    }

    const baseFilter = {};
    if (req.patientFilter) {
      if (!mongoose.Types.ObjectId.isValid(req.patientFilter)) {
        return res.json({
          success: true,
          data: { total_appointments: 0, upcoming: 0, completed: 0, cancelled: 0, today: 0 }
        });
      }
      baseFilter.patient_id = req.patientFilter;
    }

    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);

    const [total_appointments, upcoming, completed, cancelled, today] = await Promise.all([
      Appointment.countDocuments(baseFilter),
      Appointment.countDocuments({ ...baseFilter, status: 'scheduled', appointment_date: { $gte: now } }),
      Appointment.countDocuments({ ...baseFilter, status: 'completed' }),
      Appointment.countDocuments({ ...baseFilter, status: 'cancelled' }),
      Appointment.countDocuments({ ...baseFilter, appointment_date: { $gte: startOfDay, $lt: endOfDay } })
    ]);

    res.json({
      success: true,
      data: { total_appointments, upcoming, completed, cancelled, today }
    });
  } catch (error) {
    logger.error('Error fetching appointment statistics:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch appointment statistics'
    });
  }
});

// Get all appointments with patient, doctor, and institution details (with RBAC filtering)
router.get('/', addPatientFilter, async (req, res) => {
  try {
    if (req.patientFilter === 'none') {
      return res.json({ success: true, data: [], count: 0 });
    }

    const { status, doctor_id, date_from, date_to } = req.query;
    const filter = {};

    if (req.patientFilter) {
      if (!mongoose.Types.ObjectId.isValid(req.patientFilter)) {
        return res.json({ success: true, data: [], count: 0 });
      }
      filter.patient_id = req.patientFilter;
    }

    if (status) {
      filter.status = String(status);
    }

    if (doctor_id && mongoose.Types.ObjectId.isValid(doctor_id)) {
      filter.doctor_id = doctor_id;
    }

    if (date_from || date_to) {
      filter.appointment_date = {};
      if (date_from) filter.appointment_date.$gte = new Date(date_from);
      if (date_to) filter.appointment_date.$lte = new Date(`${date_to}T23:59:59.999Z`);
    }

    const appointments = await Appointment.find(filter)
      .populate('patient_id', 'first_name last_name phone')
      .populate('doctor_id', 'first_name last_name specialty')
      .populate('institution_id', 'name type')
      .sort({ appointment_date: -1 });

    const data = appointments.map(formatAppointmentRow);

    res.json({
      success: true,
      data,
      count: data.length
    });
  } catch (error) {
    logger.error('Error fetching appointments:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch appointments'
    });
  }
});

// Get single appointment by ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        error: 'Appointment not found'
      });
    }

    const appointment = await Appointment.findById(id)
      .populate('patient_id', 'first_name last_name phone email')
      .populate('doctor_id', 'first_name last_name specialty')
      .populate('institution_id', 'name type');

    if (!appointment) {
      return res.status(404).json({
        success: false,
        error: 'Appointment not found'
      });
    }

    res.json({
      success: true,
      data: formatAppointmentRow(appointment)
    });
  } catch (error) {
    logger.error('Error fetching appointment:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch appointment'
    });
  }
});

// Create new appointment
router.post('/', async (req, res) => {
  try {
    const {
      patient_id,
      doctor_id,
      institution_id,
      appointment_date,
      type,
      status = 'scheduled',
      notes,
      diagnosis
    } = req.body;

    if (!patient_id || !appointment_date) {
      return res.status(400).json({
        success: false,
        error: 'Patient and appointment date are required'
      });
    }

    const appointmentDateTime = new Date(appointment_date);
    if (appointmentDateTime < new Date() && status === 'scheduled') {
      return res.status(400).json({
        success: false,
        error: 'Cannot schedule appointment in the past'
      });
    }

    const appointment = await Appointment.create({
      patient_id,
      doctor_id: doctor_id || null,
      institution_id: institution_id || null,
      appointment_date: appointmentDateTime,
      type: type || null,
      status,
      notes: notes || null,
      diagnosis: diagnosis || null
    });

    res.status(201).json({
      success: true,
      data: appointment.toJSON(),
      message: 'Appointment created successfully'
    });
  } catch (error) {
    logger.error('Error creating appointment:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to create appointment'
    });
  }
});

// Update appointment
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        error: 'Appointment not found'
      });
    }

    const {
      patient_id,
      doctor_id,
      institution_id,
      appointment_date,
      type,
      status,
      notes,
      diagnosis
    } = req.body;

    const updated = await Appointment.findByIdAndUpdate(
      id,
      {
        patient_id,
        doctor_id: doctor_id || null,
        institution_id: institution_id || null,
        appointment_date,
        type: type || null,
        status,
        notes: notes || null,
        diagnosis: diagnosis || null
      },
      { new: true, runValidators: true }
    );

    if (!updated) {
      return res.status(404).json({
        success: false,
        error: 'Appointment not found'
      });
    }

    res.json({
      success: true,
      data: updated.toJSON(),
      message: 'Appointment updated successfully'
    });
  } catch (error) {
    logger.error('Error updating appointment:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to update appointment'
    });
  }
});

// Delete appointment
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        error: 'Appointment not found'
      });
    }

    const linkedCount = await TestResult.countDocuments({ appointment_id: id });
    if (linkedCount > 0) {
      return res.status(409).json({
        success: false,
        error: 'Cannot delete appointment: it has linked test results. Remove the test results first.'
      });
    }

    const deleted = await Appointment.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: 'Appointment not found'
      });
    }

    res.json({
      success: true,
      message: 'Appointment deleted successfully'
    });
  } catch (error) {
    logger.error('Error deleting appointment:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to delete appointment'
    });
  }
});

module.exports = router;
