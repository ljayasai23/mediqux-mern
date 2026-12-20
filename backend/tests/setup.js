// Test environment configuration
process.env.JWT_SECRET = 'test-secret-key-for-unit-tests';
process.env.INTEGRITY_SECRET = 'test-integrity-secret-key-for-unit-tests';
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'ERROR';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/mediqux_test';
