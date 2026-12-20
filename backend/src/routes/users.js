'use strict';
const express = require('express');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const router = express.Router();
const { User, Patient } = require('../models');
const { requireAdmin } = require('../middleware/auth');
const logger = require('../utils/logger');

// Get all users (admin only)
router.get('/', requireAdmin, async (req, res) => {
  try {
    const users = await User.find()
      .select('-password_hash')
      .populate('patient_id', 'first_name last_name')
      .sort({ created_at: -1 });

    const data = users.map(u => {
      const obj = u.toJSON();
      const pat = u.patient_id;
      obj.patient_first_name = pat && pat.first_name ? pat.first_name : null;
      obj.patient_last_name = pat && pat.last_name ? pat.last_name : null;
      obj.patient_id = pat && pat._id ? String(pat._id) : null;
      return obj;
    });

    res.json({
      success: true,
      data,
      count: data.length
    });
  } catch (error) {
    logger.error('Error fetching users:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch users'
    });
  }
});

// Create new user (admin only)
router.post('/', requireAdmin, async (req, res) => {
  try {
    const { username, email, password, firstName, lastName, role, patientId } = req.body;

    if (!username || !email || !password || !firstName || !lastName) {
      return res.status(400).json({
        success: false,
        error: 'Username, email, password, first name, and last name are required'
      });
    }

    const existingUser = await User.findOne({
      $or: [
        { username: String(username).trim() },
        { email: String(email).trim().toLowerCase() }
      ]
    });

    if (existingUser) {
      return res.status(400).json({
        success: false,
        error: 'User already exists with this username or email'
      });
    }

    if (patientId) {
      if (!mongoose.Types.ObjectId.isValid(patientId)) {
        return res.status(400).json({
          success: false,
          error: 'Selected patient not found'
        });
      }
      const patientCheck = await Patient.findById(patientId).select('_id');
      if (!patientCheck) {
        return res.status(400).json({
          success: false,
          error: 'Selected patient not found'
        });
      }
    }

    const saltRounds = 12;
    const password_hash = await bcrypt.hash(password, saltRounds);

    const user = await User.create({
      username: String(username).trim(),
      email: String(email).trim().toLowerCase(),
      password_hash,
      first_name: firstName,
      last_name: lastName,
      role: role || 'user',
      patient_id: patientId || null
    });

    res.status(201).json({
      success: true,
      message: 'User created successfully',
      data: {
        id: String(user._id),
        username: user.username,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        role: user.role,
        patientId: user.patient_id ? String(user.patient_id) : null,
        createdAt: user.created_at
      }
    });
  } catch (error) {
    logger.error('Create user error:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to create user'
    });
  }
});

// Update user (admin only)
router.put('/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { username, email, firstName, lastName, role, patientId, isActive } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    const userCheck = await User.findById(id).select('_id');
    if (!userCheck) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    if (patientId) {
      if (!mongoose.Types.ObjectId.isValid(patientId)) {
        return res.status(400).json({
          success: false,
          error: 'Selected patient not found'
        });
      }
      const patientCheck = await Patient.findById(patientId).select('_id');
      if (!patientCheck) {
        return res.status(400).json({
          success: false,
          error: 'Selected patient not found'
        });
      }
    }

    const updated = await User.findByIdAndUpdate(
      id,
      {
        username,
        email,
        first_name: firstName,
        last_name: lastName,
        role,
        patient_id: patientId || null,
        is_active: isActive
      },
      { new: true, runValidators: true }
    ).select('username email first_name last_name role patient_id is_active');

    res.json({
      success: true,
      message: 'User updated successfully',
      data: updated.toJSON()
    });
  } catch (error) {
    logger.error('Update user error:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to update user'
    });
  }
});

// Delete user (admin only)
router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    const userCheck = await User.findById(id).select('role');
    if (!userCheck) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    if (userCheck.role === 'admin') {
      const adminCount = await User.countDocuments({ role: 'admin' });
      if (adminCount <= 1) {
        return res.status(400).json({
          success: false,
          error: 'Cannot delete the last admin user'
        });
      }
    }

    await User.findByIdAndDelete(id);

    res.json({
      success: true,
      message: 'User deleted successfully'
    });
  } catch (error) {
    logger.error('Delete user error:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to delete user'
    });
  }
});

// Reset user password (admin only)
router.put('/:id/reset-password', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { newPassword } = req.body;

    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        error: 'Password must be at least 6 characters long'
      });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    const userCheck = await User.findById(id).select('_id');
    if (!userCheck) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    const saltRounds = 12;
    const password_hash = await bcrypt.hash(newPassword, saltRounds);

    await User.findByIdAndUpdate(id, { password_hash });

    res.json({
      success: true,
      message: 'Password reset successfully'
    });
  } catch (error) {
    logger.error('Reset password error:', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to reset password'
    });
  }
});

module.exports = router;
