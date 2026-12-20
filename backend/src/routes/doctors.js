'use strict';
const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const { Doctor, Institution } = require('../models');
const { requireAdmin } = require('../middleware/auth');
const logger = require('../utils/logger');

// Get all available institutions for dropdown (must be before /:id route)
router.get('/institutions/available', async (req, res) => {
  try {
    const institutions = await Institution.find()
      .select('name type')
      .sort({ name: 1 });

    res.json({
      success: true,
      data: institutions.map(i => i.toJSON())
    });
  } catch (error) {
    logger.error('Error fetching institutions:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch institutions'
    });
  }
});

// Get all doctors with their institutions
router.get('/', async (req, res) => {
  try {
    const doctors = await Doctor.find()
      .populate('institutions', 'name type')
      .sort({ last_name: 1, first_name: 1 });

    const data = doctors.map(d => d.toJSON());

    res.json({
      success: true,
      data,
      count: data.length
    });
  } catch (error) {
    logger.error('Error fetching doctors:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch doctors'
    });
  }
});

// Get single doctor by ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        error: 'Doctor not found'
      });
    }

    const doctor = await Doctor.findById(id).populate('institutions', 'name type');
    if (!doctor) {
      return res.status(404).json({
        success: false,
        error: 'Doctor not found'
      });
    }

    res.json({
      success: true,
      data: doctor.toJSON()
    });
  } catch (error) {
    logger.error('Error fetching doctor:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch doctor'
    });
  }
});

// Create new doctor (admin only)
router.post('/', requireAdmin, async (req, res) => {
  try {
    const {
      first_name,
      last_name,
      specialty,
      license_number,
      phone,
      email,
      institution_ids = []
    } = req.body;

    if (!first_name || !last_name) {
      return res.status(400).json({
        success: false,
        error: 'First name and last name are required'
      });
    }

    const validInstitutions = Array.isArray(institution_ids)
      ? institution_ids.filter(id => mongoose.Types.ObjectId.isValid(id))
      : [];

    const doctor = await Doctor.create({
      first_name,
      last_name,
      specialty: specialty || null,
      license_number: license_number || undefined,
      phone: phone || null,
      email: email || null,
      institutions: validInstitutions
    });

    res.status(201).json({
      success: true,
      data: doctor.toJSON(),
      message: 'Doctor created successfully'
    });
  } catch (error) {
    logger.error('Error creating doctor:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to create doctor'
    });
  }
});

// Update doctor (admin only)
router.put('/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        error: 'Doctor not found'
      });
    }

    const {
      first_name,
      last_name,
      specialty,
      license_number,
      phone,
      email,
      institution_ids = []
    } = req.body;

    const validInstitutions = Array.isArray(institution_ids)
      ? institution_ids.filter(instId => mongoose.Types.ObjectId.isValid(instId))
      : [];

    const updated = await Doctor.findByIdAndUpdate(
      id,
      {
        first_name,
        last_name,
        specialty: specialty || null,
        license_number: license_number || undefined,
        phone: phone || null,
        email: email || null,
        institutions: validInstitutions
      },
      { new: true, runValidators: true }
    );

    if (!updated) {
      return res.status(404).json({
        success: false,
        error: 'Doctor not found'
      });
    }

    res.json({
      success: true,
      data: updated.toJSON(),
      message: 'Doctor updated successfully'
    });
  } catch (error) {
    logger.error('Error updating doctor:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to update doctor'
    });
  }
});

// Delete doctor (admin only)
router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        error: 'Doctor not found'
      });
    }

    const deleted = await Doctor.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: 'Doctor not found'
      });
    }

    res.json({
      success: true,
      message: 'Doctor deleted successfully'
    });
  } catch (error) {
    logger.error('Error deleting doctor:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to delete doctor'
    });
  }
});

module.exports = router;
