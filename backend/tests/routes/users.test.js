'use strict';
const request = require('supertest');
const bcrypt = require('bcryptjs');
const createApp = require('../helpers/createApp');
const { connectTestDB, clearTestDB, disconnectTestDB } = require('../helpers/mongoMemory');
const { User, Patient } = require('../../src/models');
const usersRouter = require('../../src/routes/users');

const adminApp = createApp(usersRouter, { role: 'admin' });
const userApp = createApp(usersRouter, { role: 'user' });

beforeAll(async () => {
  await connectTestDB();
});

afterEach(async () => {
  await clearTestDB();
});

afterAll(async () => {
  await disconnectTestDB();
});

describe('Users Routes (MongoDB / Mongoose)', () => {
  it('GET / returns all users for admin', async () => {
    await User.create({
      username: 'admin',
      email: 'admin@mediqux.org',
      password_hash: await bcrypt.hash('Admin123!', 10),
      role: 'admin'
    });

    const res = await request(adminApp).get('/');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.count).toBe(1);
  });

  it('GET / blocks non-admin users with 403', async () => {
    const res = await request(userApp).get('/');
    expect(res.status).toBe(403);
  });

  it('POST / creates user linked to patient', async () => {
    const patient = await Patient.create({ first_name: 'Alice', last_name: 'Smith' });
    const res = await request(adminApp).post('/').send({
      username: 'alice',
      email: 'alice@example.com',
      password: 'Password123!',
      firstName: 'Alice',
      lastName: 'Smith',
      role: 'patient',
      patientId: String(patient._id)
    });

    expect(res.status).toBe(201);
    expect(res.body.data.patientId).toBe(String(patient._id));
  });

  it('PUT /:id updates user', async () => {
    const user = await User.create({
      username: 'editme',
      email: 'editme@example.com',
      password_hash: 'hash',
      first_name: 'Old',
      last_name: 'Name',
      role: 'user'
    });

    const res = await request(adminApp).put(`/${user._id}`).send({
      username: 'editme',
      email: 'editme@example.com',
      firstName: 'New',
      lastName: 'Name',
      role: 'doctor',
      isActive: true
    });

    expect(res.status).toBe(200);
    expect(res.body.data.first_name).toBe('New');
  });

  it('DELETE /:id prevents deleting the last admin', async () => {
    const admin = await User.create({
      username: 'onlyadmin',
      email: 'only@mediqux.org',
      password_hash: 'hash',
      role: 'admin'
    });

    const res = await request(adminApp).delete(`/${admin._id}`);
    expect(res.status).toBe(400);
    expect(res.body.error).toContain('last admin');
  });

  it('PUT /:id/reset-password resets password', async () => {
    const user = await User.create({
      username: 'resetme',
      email: 'reset@example.com',
      password_hash: 'hash',
      role: 'user'
    });

    const res = await request(adminApp).put(`/${user._id}/reset-password`).send({
      newPassword: 'NewPassword123!'
    });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});
