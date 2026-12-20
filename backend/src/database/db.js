'use strict';
require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');
const logger = require('../utils/logger');

let isMongoOffline = false;

function getMongoUri() {
  return process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/mediqux_db';
}

mongoose.connection.on('connected', () => {
  isMongoOffline = false;
  logger.info('Connected to MongoDB database');
});

mongoose.connection.on('disconnected', () => {
  isMongoOffline = true;
});

mongoose.connection.on('error', (err) => {
  isMongoOffline = true;
  logger.warn('MongoDB connection error', { error: err.message });
});

async function connectDB(uri) {
  const mongoUri = uri || getMongoUri();
  if (mongoose.connection.readyState === 1) {
    isMongoOffline = false;
    return mongoose.connection;
  }
  await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: process.env.NODE_ENV === 'test' ? 5000 : 3000
  });
  isMongoOffline = false;
  return mongoose.connection;
}

async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  isMongoOffline = true;
}

function setMongoOffline(val) {
  isMongoOffline = Boolean(val);
}

function isDbConnected() {
  return mongoose.connection.readyState === 1 && !isMongoOffline;
}

module.exports = {
  connectDB,
  disconnectDB,
  getMongoUri,
  setMongoOffline,
  isDbConnected,
  get isMongoOffline() {
    return isMongoOffline || mongoose.connection.readyState !== 1;
  },
  mongoose
};
