const path = require('path');
const bcrypt = require('bcrypt');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const { connectDB, closeConnection } = require('../config/db');
const User = require('../models/schemas/User');

const SALT_ROUNDS = 12;

const SEED_USERS = [
  {
    fullName: 'System Administrator',
    email: process.env.SEED_ADMIN_EMAIL || 'admin@sjp.ac.lk',
    password: process.env.SEED_ADMIN_PASSWORD || 'Admin@123',
    role: 'admin',
    department: 'University Administration',
  },
  {
    fullName: 'Dr. Nimal Perera',
    email: process.env.SEED_LECTURER_EMAIL || 'lecturer@sjp.ac.lk',
    password: process.env.SEED_LECTURER_PASSWORD || 'Lecturer@123',
    role: 'lecturer',
    department: 'Department of Computer Science',
  },
  {
    fullName: 'Amaya Silva',
    email: process.env.SEED_STUDENT_EMAIL || 'student@sjp.ac.lk',
    password: process.env.SEED_STUDENT_PASSWORD || 'Student@123',
    role: 'student',
    department: 'Department of Computer Science',
  },
];

async function seedUsers() {
  try {
    await connectDB();
    console.log('Seeding default users into MongoDB...');

    for (const account of SEED_USERS) {
      const normalizedEmail = account.email.trim().toLowerCase();
      const existing = await User.findOne({ email: normalizedEmail }, { _id: 1 }).lean();

      if (existing) {
        console.log(`  [SKIP] ${account.role} already exists: ${normalizedEmail}`);
        continue;
      }

      const passwordHash = await bcrypt.hash(account.password, SALT_ROUNDS);
      await User.create({
        full_name: account.fullName,
        email: normalizedEmail,
        password_hash: passwordHash,
        role: account.role,
        department: account.department,
        account_status: 'active',
      });
      console.log(`  [CREATED] ${account.role}: ${normalizedEmail}`);
    }

    console.log('User seeding completed.');
  } catch (err) {
    console.error('Failed to seed users:', err.message);
    process.exitCode = 1;
  } finally {
    await closeConnection();
  }
}

seedUsers();
