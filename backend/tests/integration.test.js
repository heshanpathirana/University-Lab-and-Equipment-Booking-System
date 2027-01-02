/**
 * Comprehensive API, RBAC, Validation & Booking Conflict Integration Tests.
 * Uses an in-memory db.query mock so the suite runs anywhere without requiring
 * a live MySQL instance. Live MySQL verification steps are in docs/TESTING.md.
 */
const http = require('http');
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcrypt');
const db = require('../config/db');

const projectRoot = path.resolve(__dirname, '../..');
const today = new Date().toISOString().split('T')[0];
const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
const day3 = new Date(Date.now() + 2 * 86400000).toISOString().split('T')[0];
const day4 = new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0];

const state = {
  users: [],
  labs: [],
  equipment: [],
  labBookings: [],
  eqBookings: [],
  ids: { user: 1, lab: 1, eq: 1, lb: 1, eb: 1 },
};

function enrichLabBooking(b) {
  const l = state.labs.find((x) => x.lab_id === b.lab_id);
  const u = state.users.find((x) => x.user_id === b.user_id);
  const a = state.users.find((x) => x.user_id === b.approved_by);
  return {
    ...b,
    lab_name: l ? l.lab_name : '',
    lab_department: l ? l.department : '',
    lab_location: l ? l.location : '',
    capacity: l ? l.capacity : 0,
    lab_status: l ? l.status : 'inactive',
    requester_name: u ? u.full_name : '',
    requester_email: u ? u.email : '',
    requester_role: u ? u.role : '',
    approver_name: a ? a.full_name : null,
  };
}

function enrichEqBooking(b) {
  const e = state.equipment.find((x) => x.equipment_id === b.equipment_id);
  const u = state.users.find((x) => x.user_id === b.user_id);
  const a = state.users.find((x) => x.user_id === b.approved_by);
  return {
    ...b,
    equipment_name: e ? e.equipment_name : '',
    category: e ? e.category : '',
    equipment_location: e ? e.location : '',
    total_quantity: e ? e.total_quantity : 0,
    equipment_status: e ? e.status : 'inactive',
    requester_name: u ? u.full_name : '',
    requester_email: u ? u.email : '',
    requester_role: u ? u.role : '',
    approver_name: a ? a.full_name : null,
    is_overdue: b.status === 'approved' && b.expected_return_date < today ? 1 : 0,
  };
}

function calcBorrowed(eqId) {
  return state.eqBookings
    .filter((b) => b.equipment_id === eqId && b.status === 'approved' && b.expected_return_date >= today)
    .reduce((sum, b) => sum + b.quantity, 0);
}

db.query = async (sql, params = []) => {
  const s = sql.replace(/\s+/g, ' ').trim();

  // Users
  if (s.includes('FROM users') && s.includes('WHERE email = ?')) {
    const u = state.users.find((x) => x.email === params[0]);
    return [u ? [{ ...u }] : [], []];
  }
  if (s.includes('FROM users') && s.includes('WHERE user_id = ?')) {
    const u = state.users.find((x) => x.user_id === Number(params[0]));
    if (!u) return [[], []];
    const row = { ...u };
    if (!s.includes('password_hash')) delete row.password_hash;
    return [[row], []];
  }
  if (s.startsWith('INSERT INTO users')) {
    const [full_name, email, password_hash, role, department, account_status] = params;
    const u = { user_id: state.ids.user++, full_name, email, password_hash, role, department, account_status, created_at: today, updated_at: today };
    state.users.push(u);
    return [{ insertId: u.user_id, affectedRows: 1 }, []];
  }
  if (s.startsWith('UPDATE users SET full_name = ?, department = ?')) {
    const [full_name, department, id] = params;
    const u = state.users.find((x) => x.user_id === Number(id));
    if (u) Object.assign(u, { full_name, department });
    return [{ affectedRows: u ? 1 : 0 }, []];
  }
  if (s.startsWith('UPDATE users SET password_hash = ?')) {
    const [password_hash, id] = params;
    const u = state.users.find((x) => x.user_id === Number(id));
    if (u) u.password_hash = password_hash;
    return [{ affectedRows: u ? 1 : 0 }, []];
  }
  if (s.startsWith('UPDATE users SET account_status = ?')) {
    const [account_status, id] = params;
    const u = state.users.find((x) => x.user_id === Number(id));
    if (u) u.account_status = account_status;
    return [{ affectedRows: u ? 1 : 0 }, []];
  }
  if (s.startsWith('UPDATE users SET role = ?')) {
    const [role, id] = params;
    const u = state.users.find((x) => x.user_id === Number(id));
    if (u) u.role = role;
    return [{ affectedRows: u ? 1 : 0 }, []];
  }
  if (s.includes('COUNT(*) AS total_users')) {
    return [[{ total_users: state.users.filter((u) => u.account_status === 'active').length }], []];
  }
  if (s.startsWith('SELECT COUNT(*) AS total FROM users')) {
    return [[{ total: state.users.length }], []];
  }
  if (s.includes('FROM users') && s.includes('ORDER BY created_at DESC')) {
    return [state.users.map(({ password_hash, ...rest }) => rest), []];
  }

  // Public summary
  if (s.includes('AS available_labs') && s.includes('AS departments')) {
    return [[{ available_labs: state.labs.filter((l) => l.status === 'available').length, departments: new Set(state.labs.map((l) => l.department)).size }], []];
  }
  if (s.includes('AS equipment_types')) {
    const avail = state.equipment.filter((e) => e.status === 'available');
    return [[{ equipment_types: avail.length, equipment_units: avail.reduce((a, b) => a + b.total_quantity, 0) }], []];
  }

  // Dashboard / Reports aggregates
  if (s.includes('AS total_labs')) {
    return [[{ total_labs: state.labs.filter((l) => l.status !== 'inactive').length, available_labs: state.labs.filter((l) => l.status === 'available').length }], []];
  }
  if (s.includes('AS total_equipment_items')) {
    const active = state.equipment.filter((e) => e.status !== 'inactive');
    return [[{ total_equipment_items: active.length, total_equipment_units: active.reduce((a, b) => a + b.total_quantity, 0) }], []];
  }
  if (s.includes('FROM lab_bookings') && s.includes('SUM(CASE WHEN')) {
    return [[{
      total: state.labBookings.length,
      pending: state.labBookings.filter((b) => b.status === 'pending').length,
      approved: state.labBookings.filter((b) => b.status === 'approved').length,
      rejected: state.labBookings.filter((b) => b.status === 'rejected').length,
      cancelled: state.labBookings.filter((b) => b.status === 'cancelled').length,
    }], []];
  }
  if (s.includes('FROM equipment_bookings') && s.includes('SUM(CASE WHEN')) {
    return [[{
      total: state.eqBookings.length,
      pending: state.eqBookings.filter((b) => b.status === 'pending').length,
      approved: state.eqBookings.filter((b) => b.status === 'approved').length,
      rejected: state.eqBookings.filter((b) => b.status === 'rejected').length,
      cancelled: state.eqBookings.filter((b) => b.status === 'cancelled').length,
      returned: state.eqBookings.filter((b) => b.status === 'returned').length,
    }], []];
  }
  if (s.includes('LEFT JOIN lab_bookings')) {
    return [state.labs.filter((l) => l.status !== 'inactive').map((l) => ({
      ...l,
      total_bookings: state.labBookings.filter((b) => b.lab_id === l.lab_id).length,
      booking_count: state.labBookings.filter((b) => b.lab_id === l.lab_id).length,
    })), []];
  }
  if (s.includes('LEFT JOIN equipment_bookings')) {
    return [state.equipment.filter((e) => e.status !== 'inactive').map((e) => ({
      ...e,
      request_count: state.eqBookings.filter((b) => b.equipment_id === e.equipment_id).length,
      total_units_requested: state.eqBookings.filter((b) => b.equipment_id === e.equipment_id).reduce((sum, b) => sum + b.quantity, 0),
    })), []];
  }
  if (s.includes('SELECT activity_date')) {
    return [[{ activity_date: today, lab_bookings: state.labBookings.length, equipment_bookings: state.eqBookings.length }], []];
  }
  if (s.includes('AS is_overdue') && s.includes("WHERE eb.status = 'approved'")) {
    return [state.eqBookings.filter((b) => b.status === 'approved').map(enrichEqBooking), []];
  }

  // Labs
  if (s.startsWith('SELECT DISTINCT department FROM laboratories')) {
    return [[...new Set(state.labs.map((l) => l.department))].map((department) => ({ department })), []];
  }
  if (s.startsWith('INSERT INTO laboratories')) {
    const [lab_name, department, location, capacity, description, image_url, status] = params;
    const item = { lab_id: state.ids.lab++, lab_name, department, location, capacity, description, image_url, status, created_at: today };
    state.labs.push(item);
    return [{ insertId: item.lab_id, affectedRows: 1 }, []];
  }
  if (s.includes('FROM laboratories') && s.includes('WHERE lab_id = ?')) {
    const l = state.labs.find((x) => x.lab_id === Number(params[0]));
    return [l ? [{ ...l }] : [], []];
  }
  if (s.startsWith('UPDATE laboratories SET status = ?')) {
    const [status, id] = params;
    const l = state.labs.find((x) => x.lab_id === Number(id));
    if (l) l.status = status;
    return [{ affectedRows: l ? 1 : 0 }, []];
  }
  if (s.startsWith("UPDATE laboratories SET status = 'inactive'")) {
    const l = state.labs.find((x) => x.lab_id === Number(params[0]));
    if (l) l.status = 'inactive';
    return [{ affectedRows: l ? 1 : 0 }, []];
  }
  if (s.startsWith('UPDATE laboratories SET lab_name = ?')) {
    const [lab_name, department, location, capacity, description, image_url, status, id] = params;
    const l = state.labs.find((x) => x.lab_id === Number(id));
    if (l) Object.assign(l, { lab_name, department, location, capacity, description, image_url, status });
    return [{ affectedRows: l ? 1 : 0 }, []];
  }
  if (s.startsWith('SELECT COUNT(*) AS total FROM laboratories')) {
    const list = s.includes("status <> 'inactive'") ? state.labs.filter((l) => l.status !== 'inactive') : state.labs;
    return [[{ total: list.length }], []];
  }
  if (s.includes('FROM laboratories')) {
    const list = s.includes("status <> 'inactive'") ? state.labs.filter((l) => l.status !== 'inactive') : state.labs;
    return [list.map((l) => ({ ...l })), []];
  }

  // Equipment
  if (s.startsWith('SELECT DISTINCT category FROM equipment')) {
    return [[...new Set(state.equipment.map((e) => e.category))].map((category) => ({ category })), []];
  }
  if (s.includes('AS borrowed FROM equipment_bookings')) {
    return [[{ borrowed: calcBorrowed(Number(params[0])) }], []];
  }
  if (s.startsWith('INSERT INTO equipment ')) {
    const [equipment_name, category, description, total_quantity, condition, location, status] = params;
    const item = { equipment_id: state.ids.eq++, equipment_name, category, description, total_quantity, condition, location, status, created_at: today };
    state.equipment.push(item);
    return [{ insertId: item.equipment_id, affectedRows: 1 }, []];
  }
  if (s.includes('FROM equipment e') && s.includes('WHERE e.equipment_id = ?')) {
    const e = state.equipment.find((x) => x.equipment_id === Number(params[0]));
    return [e ? [{ ...e, available_quantity: Math.max(e.total_quantity - calcBorrowed(e.equipment_id), 0) }] : [], []];
  }
  if (s.startsWith('UPDATE equipment SET total_quantity = ?')) {
    const [qty, id] = params;
    const e = state.equipment.find((x) => x.equipment_id === Number(id));
    if (e) e.total_quantity = qty;
    return [{ affectedRows: e ? 1 : 0 }, []];
  }
  if (s.startsWith('UPDATE equipment SET status = ?')) {
    const [status, id] = params;
    const e = state.equipment.find((x) => x.equipment_id === Number(id));
    if (e) e.status = status;
    return [{ affectedRows: e ? 1 : 0 }, []];
  }
  if (s.startsWith("UPDATE equipment SET status = 'inactive'")) {
    const e = state.equipment.find((x) => x.equipment_id === Number(params[0]));
    if (e) e.status = 'inactive';
    return [{ affectedRows: e ? 1 : 0 }, []];
  }
  if (s.startsWith('UPDATE equipment SET equipment_name = ?')) {
    const [equipment_name, category, description, total_quantity, condition, location, status, id] = params;
    const e = state.equipment.find((x) => x.equipment_id === Number(id));
    if (e) Object.assign(e, { equipment_name, category, description, total_quantity, condition, location, status });
    return [{ affectedRows: e ? 1 : 0 }, []];
  }
  if (s.startsWith('SELECT COUNT(*) AS total FROM equipment ')) {
    const list = s.includes("status <> 'inactive'") ? state.equipment.filter((e) => e.status !== 'inactive') : state.equipment;
    return [[{ total: list.length }], []];
  }
  if (s.includes('FROM equipment e')) {
    const list = s.includes("status <> 'inactive'") ? state.equipment.filter((e) => e.status !== 'inactive') : state.equipment;
    return [list.map((e) => ({ ...e, available_quantity: Math.max(e.total_quantity - calcBorrowed(e.equipment_id), 0) })), []];
  }

  // Lab bookings
  if (s.startsWith('SELECT booking_id, start_time, end_time FROM lab_bookings')) {
    const [labId, date, newEnd, newStart, excludeId] = params;
    const hit = state.labBookings.find((b) =>
      b.lab_id === Number(labId) &&
      b.booking_date === date &&
      b.status === 'approved' &&
      b.start_time < newEnd &&
      b.end_time > newStart &&
      (!excludeId || b.booking_id !== Number(excludeId))
    );
    return [hit ? [hit] : [], []];
  }
  if (s.startsWith('SELECT booking_id, booking_date, start_time, end_time, purpose FROM lab_bookings')) {
    const [labId, date] = params;
    return [state.labBookings.filter((b) => b.lab_id === Number(labId) && b.booking_date === date && b.status === 'approved'), []];
  }
  if (s.startsWith('INSERT INTO lab_bookings')) {
    const [user_id, lab_id, booking_date, start_time, end_time, purpose, additional_description] = params;
    const b = { booking_id: state.ids.lb++, user_id, lab_id, booking_date, start_time, end_time, purpose, additional_description, status: 'pending', rejection_reason: null, approved_by: null, created_at: today };
    state.labBookings.push(b);
    return [{ insertId: b.booking_id, affectedRows: 1 }, []];
  }
  if (s.includes('FROM lab_bookings lb') && s.includes('WHERE lb.booking_id = ?')) {
    const b = state.labBookings.find((x) => x.booking_id === Number(params[0]));
    return [b ? [enrichLabBooking(b)] : [], []];
  }
  if (s.startsWith("UPDATE lab_bookings SET status = 'cancelled'")) {
    const [id, userId] = params;
    const b = state.labBookings.find((x) => x.booking_id === Number(id) && x.user_id === Number(userId) && (x.status === 'pending' || x.status === 'approved'));
    if (b) b.status = 'cancelled';
    return [{ affectedRows: b ? 1 : 0 }, []];
  }
  if (s.startsWith("UPDATE lab_bookings SET status = 'approved'")) {
    const [adminId, id] = params;
    const b = state.labBookings.find((x) => x.booking_id === Number(id) && x.status === 'pending');
    if (b) { b.status = 'approved'; b.approved_by = adminId; b.rejection_reason = null; }
    return [{ affectedRows: b ? 1 : 0 }, []];
  }
  if (s.startsWith("UPDATE lab_bookings SET status = 'rejected'")) {
    const [adminId, reason, id] = params;
    const b = state.labBookings.find((x) => x.booking_id === Number(id) && x.status === 'pending');
    if (b) { b.status = 'rejected'; b.approved_by = adminId; b.rejection_reason = reason; }
    return [{ affectedRows: b ? 1 : 0 }, []];
  }
  if (s.startsWith('SELECT COUNT(*) AS total FROM lab_bookings')) {
    return [[{ total: state.labBookings.length }], []];
  }
  if (s.includes('FROM lab_bookings lb')) {
    return [state.labBookings.map(enrichLabBooking), []];
  }

  // Equipment bookings
  if (s.includes('COALESCE(SUM(quantity), 0) AS reserved_qty FROM equipment_bookings')) {
    const [eqId, newEnd, newStart, excludeId] = params;
    const reserved = state.eqBookings
      .filter((b) =>
        b.equipment_id === Number(eqId) &&
        b.status === 'approved' &&
        b.borrow_date <= newEnd &&
        b.expected_return_date >= newStart &&
        (!excludeId || b.booking_id !== Number(excludeId))
      )
      .reduce((acc, b) => acc + b.quantity, 0);
    return [[{ reserved_qty: reserved }], []];
  }
  if (s.startsWith('INSERT INTO equipment_bookings')) {
    const [user_id, equipment_id, quantity, borrow_date, expected_return_date, purpose, additional_description] = params;
    const b = { booking_id: state.ids.eb++, user_id, equipment_id, quantity, borrow_date, expected_return_date, actual_return_date: null, purpose, additional_description, status: 'pending', rejection_reason: null, approved_by: null, created_at: today };
    state.eqBookings.push(b);
    return [{ insertId: b.booking_id, affectedRows: 1 }, []];
  }
  if (s.includes('FROM equipment_bookings eb') && s.includes('WHERE eb.booking_id = ?')) {
    const b = state.eqBookings.find((x) => x.booking_id === Number(params[0]));
    return [b ? [enrichEqBooking(b)] : [], []];
  }
  if (s.startsWith("UPDATE equipment_bookings SET status = 'cancelled'")) {
    const [id, userId] = params;
    const b = state.eqBookings.find((x) => x.booking_id === Number(id) && x.user_id === Number(userId) && x.status === 'pending');
    if (b) b.status = 'cancelled';
    return [{ affectedRows: b ? 1 : 0 }, []];
  }
  if (s.startsWith("UPDATE equipment_bookings SET status = 'approved'")) {
    const [adminId, id] = params;
    const b = state.eqBookings.find((x) => x.booking_id === Number(id) && x.status === 'pending');
    if (b) { b.status = 'approved'; b.approved_by = adminId; b.rejection_reason = null; }
    return [{ affectedRows: b ? 1 : 0 }, []];
  }
  if (s.startsWith("UPDATE equipment_bookings SET status = 'rejected'")) {
    const [adminId, reason, id] = params;
    const b = state.eqBookings.find((x) => x.booking_id === Number(id) && x.status === 'pending');
    if (b) { b.status = 'rejected'; b.approved_by = adminId; b.rejection_reason = reason; }
    return [{ affectedRows: b ? 1 : 0 }, []];
  }
  if (s.startsWith("UPDATE equipment_bookings SET status = 'returned'")) {
    const [actualDate, id] = params;
    const b = state.eqBookings.find((x) => x.booking_id === Number(id) && x.status === 'approved');
    if (b) { b.status = 'returned'; b.actual_return_date = actualDate; }
    return [{ affectedRows: b ? 1 : 0 }, []];
  }
  if (s.startsWith('SELECT COUNT(*) AS total FROM equipment_bookings')) {
    return [[{ total: state.eqBookings.length }], []];
  }
  if (s.includes('FROM equipment_bookings eb')) {
    return [state.eqBookings.map(enrichEqBooking), []];
  }

  // Fallback for UNION ALL recent bookings
  if (s.includes('UNION ALL')) {
    return [[], []];
  }

  throw new Error('Unhandled SQL: ' + s);
};

const app = require('../server');

function req(port, method, reqPath, body, cookie, rawBody = null) {
  return new Promise((resolve, reject) => {
    const payload = rawBody !== null ? rawBody : (body ? JSON.stringify(body) : null);
    const r = http.request({
      hostname: '127.0.0.1', port, method, path: reqPath,
      headers: {
        ...(payload ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
      },
    }, (res) => {
      let data = '';
      res.on('data', (c) => { data += c; });
      res.on('end', () => {
        const setCookie = res.headers['set-cookie'];
        resolve({
          status: res.statusCode,
          headers: res.headers,
          cookie: setCookie ? setCookie[0].split(';')[0] : cookie,
          json: (() => { try { return JSON.parse(data); } catch { return null; } })(),
        });
      });
    });
    r.on('error', reject);
    if (payload) r.write(payload);
    r.end();
  });
}

let passed = 0;
async function test(name, fn) {
  await fn();
  passed += 1;
  console.log(`  [PASS] ${name}`);
}

(async () => {
  state.users.push({ user_id: state.ids.user++, full_name: 'Admin', email: 'admin@sjp.ac.lk', password_hash: await bcrypt.hash('Admin@123', 4), role: 'admin', department: 'Admin', account_status: 'active', created_at: today });
  state.users.push({ user_id: state.ids.user++, full_name: 'Dr. Perera', email: 'lecturer@sjp.ac.lk', password_hash: await bcrypt.hash('Lecturer@123', 4), role: 'lecturer', department: 'CS', account_status: 'active', created_at: today });
  state.labs.push({ lab_id: state.ids.lab++, lab_name: 'CS Lab 01', department: 'CS', location: 'Room 204', capacity: 40, status: 'available', created_at: today });
  state.labs.push({ lab_id: state.ids.lab++, lab_name: 'Maint Lab', department: 'Physics', location: 'Room 101', capacity: 20, status: 'maintenance', created_at: today });
  state.equipment.push({ equipment_id: state.ids.eq++, equipment_name: 'Oscilloscope', category: 'Electronics', location: 'Cab E1', total_quantity: 5, condition: 'good', status: 'available', created_at: today });
  state.equipment.push({ equipment_id: state.ids.eq++, equipment_name: 'Broken Meter', category: 'Measurement', location: 'Store', total_quantity: 2, condition: 'needs_repair', status: 'unavailable', created_at: today });

  const srv = app.listen(0);
  const port = srv.address().port;

  let aCookie; let lCookie; let sCookie; let studentId;

  try {
    console.log('Running Stage 7 Full Integration Test Suite...');

    await test('Server 404 & malformed JSON error handling', async () => {
      assert.strictEqual((await req(port, 'GET', '/api/does-not-exist')).status, 404);
      assert.strictEqual((await req(port, 'POST', '/api/auth/login', null, null, '{bad-json')).status, 400);
    });

    await test('Unauthenticated requests blocked (401 API, 302 HTML)', async () => {
      assert.strictEqual((await req(port, 'GET', '/api/auth/me')).status, 401);
      assert.strictEqual((await req(port, 'GET', '/api/labs')).status, 401);
      assert.strictEqual((await req(port, 'GET', '/api/equipment')).status, 401);
      assert.strictEqual((await req(port, 'GET', '/api/dashboard/stats')).status, 401);
      assert.strictEqual((await req(port, 'GET', '/api/admin/users')).status, 401);
      assert.strictEqual((await req(port, 'GET', '/api/admin/lab-bookings')).status, 401);
      assert.strictEqual((await req(port, 'GET', '/api/admin/equipment-bookings')).status, 401);
      assert.strictEqual((await req(port, 'GET', '/api/reports/summary')).status, 401);
      assert.strictEqual((await req(port, 'GET', '/admin/dashboard.html')).status, 302);
      assert.strictEqual((await req(port, 'GET', '/student/dashboard.html')).status, 302);
      assert.strictEqual((await req(port, 'GET', '/lecturer/dashboard.html')).status, 302);
    });

    await test('Registration blocks privilege escalation, weak passwords & duplicates', async () => {
      assert.strictEqual((await req(port, 'POST', '/api/auth/register', { full_name: 'X', email: 'x@sjp.ac.lk', password: 'Password@1', department: 'CS', role: 'admin' })).status, 400);
      assert.strictEqual((await req(port, 'POST', '/api/auth/register', { full_name: 'X', email: 'x@sjp.ac.lk', password: 'weak', department: 'CS' })).status, 400);
      const reg = await req(port, 'POST', '/api/auth/register', { full_name: 'Amaya Silva', email: 'student@sjp.ac.lk', password: 'Student@123', confirm_password: 'Student@123', department: 'CS' });
      assert.strictEqual(reg.status, 201);
      assert.strictEqual(reg.json.user.role, 'student');
      assert.strictEqual(reg.json.user.password_hash, undefined);
      sCookie = reg.cookie;
      studentId = reg.json.user.user_id;
      assert.strictEqual((await req(port, 'POST', '/api/auth/register', { full_name: 'Dup', email: 'student@sjp.ac.lk', password: 'Student@123', department: 'CS' })).status, 409);
    });

    await test('Login & RBAC enforced across student, lecturer and admin', async () => {
      assert.strictEqual((await req(port, 'POST', '/api/auth/login', { email: 'admin@sjp.ac.lk', password: 'wrong' })).status, 401);
      aCookie = (await req(port, 'POST', '/api/auth/login', { email: 'admin@sjp.ac.lk', password: 'Admin@123' })).cookie;
      lCookie = (await req(port, 'POST', '/api/auth/login', { email: 'lecturer@sjp.ac.lk', password: 'Lecturer@123' })).cookie;

      for (const c of [sCookie, lCookie]) {
        assert.strictEqual((await req(port, 'GET', '/api/admin/users', null, c)).status, 403);
        assert.strictEqual((await req(port, 'POST', '/api/labs', { lab_name: 'X', department: 'Y', location: 'Z', capacity: 10 }, c)).status, 403);
        assert.strictEqual((await req(port, 'POST', '/api/equipment', { equipment_name: 'X', category: 'Y', total_quantity: 1, location: 'Z' }, c)).status, 403);
        assert.strictEqual((await req(port, 'GET', '/api/admin/lab-bookings', null, c)).status, 403);
        assert.strictEqual((await req(port, 'GET', '/api/admin/equipment-bookings', null, c)).status, 403);
        assert.strictEqual((await req(port, 'GET', '/api/reports/summary', null, c)).status, 403);
      }

      // Admin cannot suspend or demote self
      assert.strictEqual((await req(port, 'PATCH', '/api/admin/users/1/status', { account_status: 'suspended' }, aCookie)).status, 400);
      assert.strictEqual((await req(port, 'PATCH', '/api/admin/users/1/role', { role: 'student' }, aCookie)).status, 400);
    });

    await test('Lab booking rules, overlap conflict recheck, adjacent slots & rejection', async () => {
      assert.strictEqual((await req(port, 'POST', '/api/lab-bookings', { lab_id: 1, booking_date: yesterday, start_time: '09:00', end_time: '11:00', purpose: 'Past' }, sCookie)).status, 400);
      assert.strictEqual((await req(port, 'POST', '/api/lab-bookings', { lab_id: 1, booking_date: today, start_time: '11:00', end_time: '09:00', purpose: 'Bad range' }, sCookie)).status, 400);
      assert.strictEqual((await req(port, 'POST', '/api/lab-bookings', { lab_id: 2, booking_date: today, start_time: '09:00', end_time: '11:00', purpose: 'Maint lab' }, sCookie)).status, 400);

      const b1 = await req(port, 'POST', '/api/lab-bookings', { lab_id: 1, booking_date: today, start_time: '09:00', end_time: '11:00', purpose: 'Slot 1' }, sCookie);
      const b2 = await req(port, 'POST', '/api/lab-bookings', { lab_id: 1, booking_date: today, start_time: '10:00', end_time: '12:00', purpose: 'Overlap' }, lCookie);
      const bAdj = await req(port, 'POST', '/api/lab-bookings', { lab_id: 1, booking_date: today, start_time: '11:00', end_time: '13:00', purpose: 'Adjacent' }, lCookie);
      assert.strictEqual(b1.status, 201);
      assert.strictEqual(b2.status, 201);
      assert.strictEqual(bAdj.status, 201);

      assert.strictEqual((await req(port, 'PATCH', `/api/admin/lab-bookings/${b1.json.booking.booking_id}/approve`, null, aCookie)).status, 200);
      assert.strictEqual((await req(port, 'PATCH', `/api/admin/lab-bookings/${b2.json.booking.booking_id}/approve`, null, aCookie)).status, 409);
      assert.strictEqual((await req(port, 'PATCH', `/api/admin/lab-bookings/${bAdj.json.booking.booking_id}/approve`, null, aCookie)).status, 200);

      assert.strictEqual((await req(port, 'PATCH', `/api/admin/lab-bookings/${b2.json.booking.booking_id}/reject`, { rejection_reason: '' }, aCookie)).status, 400);
      assert.strictEqual((await req(port, 'PATCH', `/api/admin/lab-bookings/${b2.json.booking.booking_id}/reject`, { rejection_reason: 'Overlaps Slot 1' }, aCookie)).status, 200);

      // Approved lab booking can be cancelled; cancelling again is blocked
      assert.strictEqual((await req(port, 'PATCH', `/api/lab-bookings/${b1.json.booking.booking_id}/cancel`, null, sCookie)).status, 200);
      assert.strictEqual((await req(port, 'PATCH', `/api/lab-bookings/${b1.json.booking.booking_id}/cancel`, null, sCookie)).status, 400);
    });

    await test('Equipment booking stock check, approval recheck, quantity guard & return', async () => {
      assert.strictEqual((await req(port, 'POST', '/api/equipment-bookings', { equipment_id: 1, quantity: 0, borrow_date: today, expected_return_date: tomorrow, purpose: 'Zero' }, sCookie)).status, 400);
      assert.strictEqual((await req(port, 'POST', '/api/equipment-bookings', { equipment_id: 1, quantity: 1, borrow_date: tomorrow, expected_return_date: today, purpose: 'Bad dates' }, sCookie)).status, 400);
      assert.strictEqual((await req(port, 'POST', '/api/equipment-bookings', { equipment_id: 2, quantity: 1, borrow_date: today, expected_return_date: tomorrow, purpose: 'Unavailable' }, sCookie)).status, 400);
      assert.strictEqual((await req(port, 'POST', '/api/equipment-bookings', { equipment_id: 1, quantity: 6, borrow_date: today, expected_return_date: tomorrow, purpose: 'Over stock' }, sCookie)).status, 409);

      const e1 = await req(port, 'POST', '/api/equipment-bookings', { equipment_id: 1, quantity: 3, borrow_date: today, expected_return_date: tomorrow, purpose: 'Borrow 1' }, sCookie);
      const e2 = await req(port, 'POST', '/api/equipment-bookings', { equipment_id: 1, quantity: 3, borrow_date: today, expected_return_date: tomorrow, purpose: 'Borrow 2' }, lCookie);
      const eFuture = await req(port, 'POST', '/api/equipment-bookings', { equipment_id: 1, quantity: 5, borrow_date: day3, expected_return_date: day4, purpose: 'Non-overlapping' }, lCookie);
      assert.strictEqual(e1.status, 201);
      assert.strictEqual(e2.status, 201);
      assert.strictEqual(eFuture.status, 201);

      assert.strictEqual((await req(port, 'PATCH', `/api/admin/equipment-bookings/${e1.json.booking.booking_id}/approve`, null, aCookie)).status, 200);
      assert.strictEqual((await req(port, 'PATCH', `/api/admin/equipment-bookings/${e2.json.booking.booking_id}/approve`, null, aCookie)).status, 409);
      assert.strictEqual((await req(port, 'PATCH', `/api/admin/equipment-bookings/${eFuture.json.booking.booking_id}/approve`, null, aCookie)).status, 200);

      // Admin cannot lower stock below currently reserved units (3 active overlapping today..tomorrow + 5 future = 8)
      assert.strictEqual((await req(port, 'PATCH', '/api/equipment/1/quantity', { total_quantity: 2 }, aCookie)).status, 400);

      // Return e1 -> stock restored; double-return blocked
      assert.strictEqual((await req(port, 'PATCH', `/api/admin/equipment-bookings/${e1.json.booking.booking_id}/return`, { actual_return_date: today }, aCookie)).status, 200);
      assert.strictEqual((await req(port, 'PATCH', `/api/admin/equipment-bookings/${e1.json.booking.booking_id}/return`, { actual_return_date: today }, aCookie)).status, 400);
    });

    await test('Dashboards, reports & account suspension revocation', async () => {
      assert.strictEqual((await req(port, 'GET', '/api/dashboard/public-summary')).status, 200);
      assert.strictEqual((await req(port, 'GET', '/api/dashboard/stats', null, sCookie)).status, 200);
      assert.strictEqual((await req(port, 'GET', '/api/dashboard/stats', null, aCookie)).status, 200);

      const rep = await req(port, 'GET', '/api/reports/summary', null, aCookie);
      assert.strictEqual(rep.status, 200);
      assert.strictEqual(rep.json.totals.lab_bookings.total, 3);
      assert.strictEqual(rep.json.totals.equipment_bookings.returned, 1);

      // Suspend student -> immediate session revocation
      assert.strictEqual((await req(port, 'PATCH', `/api/admin/users/${studentId}/status`, { account_status: 'suspended' }, aCookie)).status, 200);
      assert.strictEqual((await req(port, 'GET', '/api/auth/me', null, sCookie)).status, 403);
    });

    await test('All internal HTML links and scripts resolve cleanly', async () => {
      const frontendDir = path.join(projectRoot, 'frontend');
      const htmlFiles = [];
      const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) walk(full);
          else if (entry.name.endsWith('.html')) htmlFiles.push(full);
        }
      };
      walk(frontendDir);
      const missing = [];
      for (const file of htmlFiles) {
        const html = fs.readFileSync(file, 'utf8');
        for (const m of html.matchAll(/(?:href|src)="(\/[^"#?]+)"/g)) {
          const rel = m[1];
          if (rel === '/') continue;
          if (!fs.existsSync(path.join(frontendDir, rel))) missing.push(`${path.relative(projectRoot, file)} -> ${rel}`);
        }
      }
      assert.strictEqual(missing.length, 0, 'Broken links: ' + missing.join(', '));
    });

    console.log(`\nALL ${passed} STAGE 7 TEST GROUPS PASSED!`);
  } finally {
    srv.close();
  }
})().catch((err) => {
  console.error('INTEGRATION TEST FAILED:', err);
  process.exit(1);
});
