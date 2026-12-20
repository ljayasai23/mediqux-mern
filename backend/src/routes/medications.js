'use strict';
const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const { Medication, Prescription, PatientMedication } = require('../models');
const logger = require('../utils/logger');

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Get medication dosage forms for dropdown
router.get('/forms/available', async (req, res) => {
  try {
    const agg = await Medication.aggregate([
      { $unwind: '$dosage_forms' },
      { $group: { _id: '$dosage_forms', count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } }
    ]);

    const commonForms = [
      'Tablet', 'Capsule', 'Syrup', 'Suspension', 'Injection', 'Drops',
      'Cream', 'Ointment', 'Gel', 'Patch', 'Inhaler', 'Spray',
      'Powder', 'Granules', 'Lotion', 'Solution', 'Other'
    ];

    const existingForms = agg.map(r => r._id);
    const allForms = [...new Set([...commonForms, ...existingForms])].sort((a, b) => a.localeCompare(b));

    res.json({
      success: true,
      data: allForms
    });
  } catch (error) {
    logger.error('Error fetching dosage forms:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch dosage forms'
    });
  }
});

// Get medication manufacturers for dropdown
router.get('/manufacturers/list', async (req, res) => {
  try {
    const agg = await Medication.aggregate([
      { $match: { manufacturer: { $nin: [null, ''] } } },
      { $group: { _id: '$manufacturer', count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } }
    ]);

    res.json({
      success: true,
      data: agg.map(r => ({ manufacturer: r._id, count: r.count }))
    });
  } catch (error) {
    logger.error('Error fetching manufacturers:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch manufacturers'
    });
  }
});

// Get medication statistics
router.get('/stats/summary', async (req, res) => {
  try {
    const [total_medications, manufacturers, with_generic_names, multiple_forms, multiple_strengths] = await Promise.all([
      Medication.countDocuments(),
      Medication.distinct('manufacturer', { manufacturer: { $nin: [null, ''] } }),
      Medication.countDocuments({ generic_name: { $nin: [null, ''] } }),
      Medication.countDocuments({ 'dosage_forms.1': { $exists: true } }),
      Medication.countDocuments({ 'strengths.1': { $exists: true } })
    ]);

    res.json({
      success: true,
      data: {
        total_medications,
        total_manufacturers: manufacturers.length,
        with_generic_names,
        multiple_forms,
        multiple_strengths
      }
    });
  } catch (error) {
    logger.error('Error fetching medication statistics:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch medication statistics'
    });
  }
});

// Get all medications with usage statistics
router.get('/', async (req, res) => {
  try {
    const { search, dosage_form, manufacturer } = req.query;
    const filter = {};

    if (search) {
      const re = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ name: re }, { generic_name: re }, { manufacturer: re }];
    }

    if (dosage_form) {
      filter.dosage_forms = String(dosage_form);
    }

    if (manufacturer) {
      filter.manufacturer = new RegExp(escapeRegex(manufacturer), 'i');
    }

    const [medications, rxCounts, pmCounts] = await Promise.all([
      Medication.find(filter).sort({ name: 1 }),
      Prescription.aggregate([{ $group: { _id: '$medication_id', count: { $sum: 1 } } }]),
      PatientMedication.aggregate([{ $group: { _id: '$medication_id', count: { $sum: 1 } } }])
    ]);

    const rxMap = new Map(rxCounts.map(r => [String(r._id), r.count]));
    const pmMap = new Map(pmCounts.map(r => [String(r._id), r.count]));

    const data = medications.map(m => {
      const obj = m.toJSON();
      obj.prescription_count = rxMap.get(obj.id) || 0;
      obj.patient_medication_count = pmMap.get(obj.id) || 0;
      return obj;
    });

    res.json({
      success: true,
      data,
      count: data.length
    });
  } catch (error) {
    logger.error('Error fetching medications:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch medications'
    });
  }
});

// Get single medication by ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        error: 'Medication not found'
      });
    }

    const medication = await Medication.findById(id);
    if (!medication) {
      return res.status(404).json({
        success: false,
        error: 'Medication not found'
      });
    }

    const [prescriptions, pmCount] = await Promise.all([
      Prescription.find({ medication_id: id }).sort({ created_at: -1 }),
      PatientMedication.countDocuments({ medication_id: id })
    ]);

    const data = medication.toJSON();
    data.prescription_count = prescriptions.length;
    data.patient_medication_count = pmCount;
    data.recent_prescriptions = prescriptions.map(p => ({
      prescription_id: String(p._id),
      appointment_id: String(p.appointment_id),
      dosage: p.dosage,
      frequency: p.frequency,
      duration: p.duration
    }));

    res.json({
      success: true,
      data
    });
  } catch (error) {
    logger.error('Error fetching medication:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch medication'
    });
  }
});

// Create new medication
router.post('/', async (req, res) => {
  try {
    const {
      name,
      generic_name,
      dosage_forms,
      strengths,
      active_ingredients,
      manufacturer,
      description
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        error: 'Medication name is required'
      });
    }

    const existingMedication = await Medication.findOne({
      name: new RegExp(`^${escapeRegex(name.trim())}$`, 'i')
    });

    if (existingMedication) {
      return res.status(400).json({
        success: false,
        error: 'A medication with this name already exists'
      });
    }

    const processedDosageForms = Array.isArray(dosage_forms) ? dosage_forms.filter(f => f && f.trim()).map(f => f.trim()) : [];
    const processedStrengths = Array.isArray(strengths) ? strengths.filter(s => s && s.trim()).map(s => s.trim()) : [];
    const processedIngredients = Array.isArray(active_ingredients) ? active_ingredients : [];

    const medication = await Medication.create({
      name: name.trim(),
      generic_name: generic_name?.trim() || null,
      dosage_forms: processedDosageForms,
      strengths: processedStrengths,
      active_ingredients: processedIngredients,
      manufacturer: manufacturer?.trim() || null,
      description: description?.trim() || null
    });

    res.status(201).json({
      success: true,
      data: medication.toJSON(),
      message: 'Medication created successfully'
    });
  } catch (error) {
    logger.error('Error creating medication:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to create medication'
    });
  }
});

// Update medication
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        error: 'Medication not found'
      });
    }

    const {
      name,
      generic_name,
      dosage_forms,
      strengths,
      active_ingredients,
      manufacturer,
      description
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        error: 'Medication name is required'
      });
    }

    const existingMedication = await Medication.findOne({
      _id: { $ne: id },
      name: new RegExp(`^${escapeRegex(name.trim())}$`, 'i')
    });

    if (existingMedication) {
      return res.status(400).json({
        success: false,
        error: 'A medication with this name already exists'
      });
    }

    const processedDosageForms = Array.isArray(dosage_forms) ? dosage_forms.filter(f => f && f.trim()).map(f => f.trim()) : [];
    const processedStrengths = Array.isArray(strengths) ? strengths.filter(s => s && s.trim()).map(s => s.trim()) : [];
    const processedIngredients = Array.isArray(active_ingredients) ? active_ingredients : [];

    const updated = await Medication.findByIdAndUpdate(
      id,
      {
        name: name.trim(),
        generic_name: generic_name?.trim() || null,
        dosage_forms: processedDosageForms,
        strengths: processedStrengths,
        active_ingredients: processedIngredients,
        manufacturer: manufacturer?.trim() || null,
        description: description?.trim() || null
      },
      { new: true, runValidators: true }
    );

    if (!updated) {
      return res.status(404).json({
        success: false,
        error: 'Medication not found'
      });
    }

    res.json({
      success: true,
      data: updated.toJSON(),
      message: 'Medication updated successfully'
    });
  } catch (error) {
    logger.error('Error updating medication:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to update medication'
    });
  }
});

// Delete medication
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        error: 'Medication not found'
      });
    }

    const [prescriptionCount, patientMedicationCount] = await Promise.all([
      Prescription.countDocuments({ medication_id: id }),
      PatientMedication.countDocuments({ medication_id: id })
    ]);

    if (prescriptionCount + patientMedicationCount > 0) {
      return res.status(400).json({
        success: false,
        error: `Cannot delete medication. It is referenced in ${prescriptionCount} prescription(s) and ${patientMedicationCount} patient medication record(s). Please remove these references first.`
      });
    }

    const deleted = await Medication.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: 'Medication not found'
      });
    }

    res.json({
      success: true,
      message: `Medication "${deleted.name}" deleted successfully`
    });
  } catch (error) {
    logger.error('Error deleting medication:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to delete medication'
    });
  }
});

module.exports = router;
