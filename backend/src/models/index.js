'use strict';
const mongoose = require('mongoose');

const User = require('./User');
const Patient = require('./Patient');
const Doctor = require('./Doctor');
const Institution = require('./Institution');
const Appointment = require('./Appointment');
const PatientMedication = require('./PatientMedication');
const TestResult = require('./TestResult');
const LabValue = require('./LabValue');
const AuditLog = require('./AuditLog');
const Medication = require('./Medication');
const Prescription = require('./Prescription');
const MedicalCondition = require('./MedicalCondition');
const DiagnosticStudy = require('./DiagnosticStudy');
const LabPanel = require('./LabPanel');
const LabPanelParameter = require('./LabPanelParameter');

module.exports = {
  mongoose,
  User,
  Patient,
  Doctor,
  Institution,
  Appointment,
  PatientMedication,
  TestResult,
  LabValue,
  AuditLog,
  Medication,
  Prescription,
  MedicalCondition,
  DiagnosticStudy,
  LabPanel,
  LabPanelParameter
};
