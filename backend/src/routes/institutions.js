'use strict';
const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const { Institution, Doctor } = require('../models');
const logger = require('../utils/logger');

// Get all institutions with associated doctors count
router.get('/', async (req, res) => {
  try {
    const [institutions, counts] = await Promise.all([
      Institution.find().sort({ name: 1 }),
      Doctor.aggregate([
        { $unwind: '$institutions' },
        { $group: { _id: '$institutions', count: { $sum: 1 } } }
      ])
    ]);

    const countMap = new Map(counts.map(c => [String(c._id), c.count]));
    const data = institutions.map(inst => {
      const obj = inst.toJSON();
      obj.doctor_count = countMap.get(obj.id) || 0;
      return obj;
    });

    res.json({
      success: true,
      data,
      count: data.length
    });
  } catch (error) {
    logger.error('Error fetching institutions:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch institutions'
    });
  }
});

// Get institution types for dropdown (must be before /:id route)
router.get('/types/available', async (req, res) => {
  try {
    const existingTypes = await Institution.distinct('type', { type: { $nin: [null, ''] } });
    const commonTypes = ['Hospital', 'Clinic', 'Laboratory', 'Pharmacy', 'Diagnostic Center', 'Nursing Home'];
    const allTypes = [...new Set([...commonTypes, ...existingTypes])].sort((a, b) => a.localeCompare(b));

    res.json({
      success: true,
      data: allTypes
    });
  } catch (error) {
    logger.error('Error fetching institution types:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch institution types'
    });
  }
});

// Get single institution by ID with associated doctors
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        error: 'Institution not found'
      });
    }

    const institution = await Institution.findById(id);
    if (!institution) {
      return res.status(404).json({
        success: false,
        error: 'Institution not found'
      });
    }

    const doctors = await Doctor.find({ institutions: id })
      .select('first_name last_name specialty')
      .sort({ last_name: 1, first_name: 1 });

    const data = institution.toJSON();
    data.doctors = doctors.map(d => d.toJSON());

    res.json({
      success: true,
      data
    });
  } catch (error) {
    logger.error('Error fetching institution:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch institution'
    });
  }
});

// Create new institution
router.post('/', async (req, res) => {
  try {
    const {
      name,
      type,
      address,
      phone,
      email,
      website
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        error: 'Institution name is required'
      });
    }

    const institution = await Institution.create({
      name: name.trim(),
      type: type?.trim() || 'Hospital',
      address: address?.trim() || null,
      phone: phone?.trim() || null,
      email: email?.trim() || null,
      website: website?.trim() || null
    });

    res.status(201).json({
      success: true,
      data: institution.toJSON(),
      message: 'Institution created successfully'
    });
  } catch (error) {
    logger.error('Error creating institution:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to create institution'
    });
  }
});

// Update institution
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        error: 'Institution not found'
      });
    }

    const {
      name,
      type,
      address,
      phone,
      email,
      website
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        error: 'Institution name is required'
      });
    }

    const updated = await Institution.findByIdAndUpdate(
      id,
      {
        name: name.trim(),
        type: type?.trim() || 'Hospital',
        address: address?.trim() || null,
        phone: phone?.trim() || null,
        email: email?.trim() || null,
        website: website?.trim() || null
      },
      { new: true, runValidators: true }
    );

    if (!updated) {
      return res.status(404).json({
        success: false,
        error: 'Institution not found'
      });
    }

    res.json({
      success: true,
      data: updated.toJSON(),
      message: 'Institution updated successfully'
    });
  } catch (error) {
    logger.error('Error updating institution:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to update institution'
    });
  }
});

// Delete institution
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        error: 'Institution not found'
      });
    }

    const associationsCount = await Doctor.countDocuments({ institutions: id });
    if (associationsCount > 0) {
      return res.status(400).json({
        success: false,
        error: `Cannot delete institution. It has ${associationsCount} associated doctor(s). Please remove doctor associations first.`
      });
    }

    const deleted = await Institution.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: 'Institution not found'
      });
    }

    res.json({
      success: true,
      message: `Institution "${deleted.name}" deleted successfully`
    });
  } catch (error) {
    logger.error('Error deleting institution:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to delete institution'
    });
  }
});

module.exports = router;
