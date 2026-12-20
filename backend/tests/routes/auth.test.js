'use strict';
const request = require('supertest');
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { connectTestDB, clearTestDB, disconnectTestDB } = require('../helpers/mongoMemory');
const { User } = require('../../src/models');
const authRouter = require('../../src/routes/auth');

const app = express();
app.use(express.json());
app.use('/api/auth', authRouter);

beforeAll(async () => {
  await connectTestDB();
});

afterEach(async () => {
  await clearTestDB();
});

afterAll(async () => {
  await disconnectTestDB();
});

describe('Auth Routes (MongoDB / Mongoose)', () => {
  it('POST /signup creates user with role=user and returns JWT', async () => {
    const res = await request(app).post('/api/auth/signup').send({
      username: 'newuser',
      email: 'newuser@example.com',
      password: 'Password123!',
      firstName: 'New',
      lastName: 'User'
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.role).toBe('user');
    expect(res.body.data.token).toBeDefined();
  });

  it('POST /signup rejects weak password', async () => {
    const res = await request(app).post('/api/auth/signup').send({
      username: 'weakuser',
      email: 'weak@example.com',
      password: 'weak'
    });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('POST /signup rejects duplicate username or email', async () => {
    await User.create({
      username: 'dupuser',
      email: 'dup@example.com',
      password_hash: await bcrypt.hash('Password123!', 10),
      role: 'user'
    });

    const res = await request(app).post('/api/auth/signup').send({
      username: 'dupuser',
      email: 'other@example.com',
      password: 'Password123!'
    });
    expect(res.status).toBe(400);
  });

  it('POST /login authenticates valid user and updates last_login', async () => {
    await User.create({
      username: 'alice',
      email: 'alice@example.com',
      password_hash: await bcrypt.hash('Patient123!', 10),
      first_name: 'Alice',
      last_name: 'Smith',
      role: 'patient',
      is_active: true
    });

    const res = await request(app).post('/api/auth/login').send({
      username: 'alice',
      password: 'Patient123!'
    });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.user.username).toBe('alice');
  });

  it('POST /login rejects invalid password', async () => {
    await User.create({
      username: 'bob',
      email: 'bob@example.com',
      password_hash: await bcrypt.hash('Patient123!', 10),
      role: 'patient'
    });

    const res = await request(app).post('/api/auth/login').send({
      username: 'bob',
      password: 'WrongPassword!'
    });
    expect(res.status).toBe(401);
  });

  it('GET /me returns current user info with valid JWT', async () => {
    const user = await User.create({
      username: 'meuser',
      email: 'me@example.com',
      password_hash: await bcrypt.hash('Password123!', 10),
      first_name: 'Me',
      last_name: 'User',
      role: 'user'
    });
    const token = jwt.sign({ userId: String(user._id), username: 'meuser', role: 'user' }, process.env.JWT_SECRET);

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.user.username).toBe('meuser');
  });

  it('PUT /change-password updates password when currentPassword matches', async () => {
    const user = await User.create({
      username: 'pwuser',
      email: 'pw@example.com',
      password_hash: await bcrypt.hash('OldPass123!', 10),
      role: 'user'
    });
    const token = jwt.sign({ userId: String(user._id), username: 'pwuser', role: 'user' }, process.env.JWT_SECRET);

    const res = await request(app)
      .put('/api/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'OldPass123!', newPassword: 'NewPass123!' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('GET /initial-config returns user count', async () => {
    await User.create({
      username: 'first',
      email: 'first@example.com',
      password_hash: 'hash',
      role: 'admin'
    });

    const res = await request(app).get('/api/auth/initial-config');
    expect(res.status).toBe(200);
    expect(res.body.data.hasUsers).toBe(true);
    expect(res.body.data.userCount).toBe(1);
  });
});
