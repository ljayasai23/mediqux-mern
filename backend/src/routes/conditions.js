'use strict';
const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const { MedicalCondition, Appointment } = require('../models');
const logger = require('../utils/logger');

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Get condition categories for dropdown - must be before /:id route
router.get('/categories/list', async (req, res) => {
  try {
    const agg = await MedicalCondition.aggregate([
      { $match: { category: { $nin: [null, ''] } } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { _id: 1 } }
    ]);

    const commonCategories = [
      'Cardiovascular', 'Respiratory', 'Neurological', 'Gastrointestinal',
      'Endocrine', 'Musculoskeletal', 'Dermatological', 'Psychiatric',
      'Infectious Disease', 'Oncological', 'Hematological', 'Renal',
      'Ophthalmological', 'ENT', 'Gynecological', 'Pediatric',
      'Emergency', 'Other'
    ];

    const existingCategories = agg.map(r => r._id);
    const allCategories = [...new Set([...commonCategories, ...existingCategories])].sort((a, b) => a.localeCompare(b));

    res.json({
      success: true,
      data: allCategories.map(category => ({
        category,
        count: agg.find(r => r._id === category)?.count || 0
      }))
    });
  } catch (error) {
    logger.error('Error fetching condition categories:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch condition categories'
    });
  }
});

// Get condition statistics - must be before /:id route
router.get('/stats/summary', async (req, res) => {
  try {
    const [total_conditions, categories, with_icd_codes, high_severity, medium_severity, low_severity] = await Promise.all([
      MedicalCondition.countDocuments(),
      MedicalCondition.distinct('category', { category: { $nin: [null, ''] } }),
      MedicalCondition.countDocuments({ icd_code: { $nin: [null, ''] } }),
      MedicalCondition.countDocuments({ severity: 'High' }),
      MedicalCondition.countDocuments({ severity: 'Medium' }),
      MedicalCondition.countDocuments({ severity: 'Low' })
    ]);

    res.json({
      success: true,
      data: {
        total_conditions,
        total_categories: categories.length,
        with_icd_codes,
        high_severity,
        medium_severity,
        low_severity
      }
    });
  } catch (error) {
    logger.error('Error fetching condition statistics:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch condition statistics'
    });
  }
});

// Get all medical conditions with usage statistics
router.get('/', async (req, res) => {
  try {
    const { category, search } = req.query;
    const filter = {};

    if (category) {
      filter.category = String(category);
    }

    if (search) {
      const re = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ name: re }, { description: re }, { icd_code: re }];
    }

    const conditions = await MedicalCondition.find(filter).sort({ name: 1 });
    const apptsWithDiag = await Appointment.find({ diagnosis: { $nin: [null, ''] } }).select('diagnosis');

    const data = conditions.map(c => {
      const obj = c.toJSON();
      const lowerName = c.name.toLowerCase();
      obj.usage_count = apptsWithDiag.filter(a => {
        const d = a.diagnosis.toLowerCase();
        return d.includes(lowerName) || lowerName.includes(d);
      }).length;
      return obj;
    });

    res.json({
      success: true,
      data,
      count: data.length
    });
  } catch (error) {
    logger.error('Error fetching medical conditions:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch medical conditions'
    });
  }
});

// Get single medical condition by ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        error: 'Medical condition not found'
      });
    }

    const condition = await MedicalCondition.findById(id);
    if (!condition) {
      return res.status(404).json({
        success: false,
        error: 'Medical condition not found'
      });
    }

    const appts = await Appointment.find({
      diagnosis: { $regex: escapeRegex(condition.name), $options: 'i' }
    }).populate('patient_id', 'first_name last_name');

    const data = condition.toJSON();
    data.usage_count = appts.length;
    data.recent_appointments = appts.map(a => ({
      appointment_id: String(a._id),
      patient_name: a.patient_id ? `${a.patient_id.first_name} ${a.patient_id.last_name}` : null,
      appointment_date: a.appointment_date,
      diagnosis: a.diagnosis
    }));

    res.json({
      success: true,
      data
    });
  } catch (error) {
    logger.error('Error fetching medical condition:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch medical condition'
    });
  }
});

// Create new medical condition
router.post('/', async (req, res) => {
  try {
    const { name, description, icd_code, category, severity } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        error: 'Condition name is required'
      });
    }

    const existingCondition = await MedicalCondition.findOne({
      name: new RegExp(`^${escapeRegex(name.trim())}$`, 'i')
    });

    if (existingCondition) {
      return res.status(400).json({
        success: false,
        error: 'A condition with this name already exists'
      });
    }

    if (icd_code && icd_code.trim()) {
      const existingICD = await MedicalCondition.findOne({
        icd_code: new RegExp(`^${escapeRegex(icd_code.trim())}$`, 'i')
      });
      if (existingICD) {
        return res.status(400).json({
          success: false,
          error: 'A condition with this ICD code already exists'
        });
      }
    }

    const condition = await MedicalCondition.create({
      name: name.trim(),
      description: description?.trim() || null,
      icd_code: icd_code?.trim() || null,
      category: category?.trim() || null,
      severity: severity?.trim() || null
    });

    res.status(201).json({
      success: true,
      data: condition.toJSON(),
      message: 'Medical condition created successfully'
    });
  } catch (error) {
    logger.error('Error creating medical condition:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to create medical condition'
    });
  }
});

// Update medical condition
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        error: 'Medical condition not found'
      });
    }

    const { name, description, icd_code, category, severity } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        error: 'Condition name is required'
      });
    }

    const existingCondition = await MedicalCondition.findOne({
      _id: { $ne: id },
      name: new RegExp(`^${escapeRegex(name.trim())}$`, 'i')
    });

    if (existingCondition) {
      return res.status(400).json({
        success: false,
        error: 'A condition with this name already exists'
      });
    }

    if (icd_code && icd_code.trim()) {
      const existingICD = await MedicalCondition.findOne({
        _id: { $ne: id },
        icd_code: new RegExp(`^${escapeRegex(icd_code.trim())}$`, 'i')
      });
      if (existingICD) {
        return res.status(400).json({
          success: false,
          error: 'A condition with this ICD code already exists'
        });
      }
    }

    const updated = await MedicalCondition.findByIdAndUpdate(
      id,
      {
        name: name.trim(),
        description: description?.trim() || null,
        icd_code: icd_code?.trim() || null,
        category: category?.trim() || null,
        severity: severity?.trim() || null
      },
      { new: true, runValidators: true }
    );

    if (!updated) {
      return res.status(404).json({
        success: false,
        error: 'Medical condition not found'
      });
    }

    res.json({
      success: true,
      data: updated.toJSON(),
      message: 'Medical condition updated successfully'
    });
  } catch (error) {
    logger.error('Error updating medical condition:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to update medical condition'
    });
  }
});

// Delete medical condition
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        error: 'Medical condition not found'
      });
    }

    const condition = await MedicalCondition.findById(id);
    if (!condition) {
      return res.status(404).json({
        success: false,
        error: 'Medical condition not found'
      });
    }

    const usageCount = await Appointment.countDocuments({
      diagnosis: { $regex: escapeRegex(condition.name), $options: 'i' }
    });

    if (usageCount > 0) {
      return res.status(400).json({
        success: false,
        error: `Cannot delete condition. It is referenced in ${usageCount} appointment(s). Please update those appointments first.`
      });
    }

    await MedicalCondition.findByIdAndDelete(id);

    res.json({
      success: true,
      message: `Medical condition "${condition.name}" deleted successfully`
    });
  } catch (error) {
    logger.error('Error deleting medical condition:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to delete medical condition'
    });
  }
});

module.exports = router;
