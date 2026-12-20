'use strict';
require('dotenv').config({ quiet: true });
const bcrypt = require('bcryptjs');
const { connectDB, disconnectDB } = require('./src/database/db');
const { User, Patient } = require('./src/models');

async function seedUsers() {
  try {
    console.log('Seeding Mediqux users into MongoDB...');
    await connectDB();

    let patients = await Patient.find().sort({ created_at: 1 }).limit(2);
    if (patients.length === 0) {
      const alicePatient = await Patient.create({
        first_name: 'Alice',
        last_name: 'Smith',
        date_of_birth: '1985-04-12',
        gender: 'Female',
        phone: '+1-555-0101',
        email: 'alice.smith@example.com',
        address: '742 Evergreen Terrace, Springfield',
        emergency_contact_name: 'Bob Smith',
        emergency_contact_phone: '+1-555-0199'
      });
      const bobPatient = await Patient.create({
        first_name: 'Bob',
        last_name: 'Jones',
        date_of_birth: '1972-11-23',
        gender: 'Male',
        phone: '+1-555-0202',
        email: 'bob.jones@example.com',
        address: '124 Conch Street, Bikini Bottom',
        emergency_contact_name: 'Mary Jones',
        emergency_contact_phone: '+1-555-0299'
      });
      patients = [alicePatient, bobPatient];
    }

    const aliceId = patients[0]?._id || null;
    const bobId = patients[1]?._id || null;

    const users = [
      {
        username: 'admin',
        email: 'admin@mediqux.org',
        password: 'Admin123!',
        first_name: 'System',
        last_name: 'Admin',
        role: 'admin',
        patient_id: null
      },
      {
        username: 'dr_house',
        email: 'house@mediqux.org',
        password: 'Doctor123!',
        first_name: 'Gregory',
        last_name: 'House',
        role: 'doctor',
        patient_id: null
      },
      {
        username: 'alice',
        email: 'alice@example.com',
        password: 'Patient123!',
        first_name: 'Alice',
        last_name: 'Smith',
        role: 'patient',
        patient_id: aliceId
      },
      {
        username: 'bob',
        email: 'bob@example.com',
        password: 'Patient123!',
        first_name: 'Bob',
        last_name: 'Jones',
        role: 'patient',
        patient_id: bobId
      }
    ];

    for (const u of users) {
      const password_hash = await bcrypt.hash(u.password, 12);
      await User.findOneAndUpdate(
        { username: u.username },
        {
          $set: {
            email: u.email,
            password_hash,
            first_name: u.first_name,
            last_name: u.last_name,
            role: u.role,
            patient_id: u.patient_id,
            is_active: true
          }
        },
        { upsert: true, new: true, runValidators: true }
      );
      console.log(`✓ User seeded: ${u.username} (${u.role})`);
    }

    console.log('User seeding completed successfully!');
  } catch (err) {
    console.error('Error seeding users:', err);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
}

if (require.main === module) {
  seedUsers();
}

module.exports = { seedUsers };
