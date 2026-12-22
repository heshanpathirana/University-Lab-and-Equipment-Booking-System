const path = require('path');
const bcrypt = require('bcrypt');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const { pool, query } = require('../config/db');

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
    console.log('Seeding default users into MySQL...');

    for (const account of SEED_USERS) {
      const normalizedEmail = account.email.trim().toLowerCase();
      const [existing] = await query(
        'SELECT user_id FROM users WHERE email = ? LIMIT 1',
        [normalizedEmail]
      );

      if (existing.length > 0) {
        console.log(`  [SKIP] ${account.role} already exists: ${normalizedEmail}`);
        continue;
      }

      const passwordHash = await bcrypt.hash(account.password, SALT_ROUNDS);
      await query(
        `INSERT INTO users (full_name, email, password_hash, role, department, account_status)
         VALUES (?, ?, ?, ?, ?, 'active')`,
        [account.fullName, normalizedEmail, passwordHash, account.role, account.department]
      );
      console.log(`  [CREATED] ${account.role}: ${normalizedEmail}`);
    }

    console.log('User seeding completed.');
  } catch (err) {
    console.error('Failed to seed users:', err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

seedUsers();
