/**
 * Comprehensive API, RBAC, Validation & Booking Conflict Integration Tests.
 * Uses in-memory Mongoose schema/model stubs with real ObjectIds so the suite
 * runs anywhere without requiring a live MongoDB instance.
 */
const http = require('http');
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcrypt');
const mongoose = require('mongoose');

const User = require('../models/schemas/User');
const Laboratory = require('../models/schemas/Laboratory');
const Equipment = require('../models/schemas/Equipment');
const LabBooking = require('../models/schemas/LabBooking');
const EquipmentBooking = require('../models/schemas/EquipmentBooking');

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
};

function oid() {
  return new mongoose.Types.ObjectId();
}

function sameId(a, b) {
  if (!a || !b) return false;
  const sa = typeof a === 'object' && a._id ? a._id.toString() : a.toString();
  const sb = typeof b === 'object' && b._id ? b._id.toString() : b.toString();
  return sa === sb;
}

function matchesFilter(doc, filter = {}) {
  if (!filter || Object.keys(filter).length === 0) return true;
  for (const [key, cond] of Object.entries(filter)) {
    if (key === '$or') {
      if (!cond.some((sub) => matchesFilter(doc, sub))) return false;
      continue;
    }
    const val = doc[key];
    if (cond && typeof cond === 'object' && !(cond instanceof mongoose.Types.ObjectId) && !(cond instanceof RegExp) && !(cond instanceof Date)) {
      if ('$ne' in cond && (val === cond.$ne || sameId(val, cond.$ne))) return false;
      if ('$in' in cond && !cond.$in.some((item) => sameId(val, item) || val === item)) return false;
      if ('$lt' in cond && !(val < cond.$lt)) return false;
      if ('$lte' in cond && !(val <= cond.$lte)) return false;
      if ('$gt' in cond && !(val > cond.$gt)) return false;
      if ('$gte' in cond && !(val >= cond.$gte)) return false;
    } else if (cond instanceof RegExp) {
      if (!cond.test(String(val || ''))) return false;
    } else if (key === '_id' || key.endsWith('_id') || key === 'approved_by') {
      if (!sameId(val, cond)) return false;
    } else if (val !== cond) {
      return false;
    }
  }
  return true;
}

function populateDoc(doc, pathName) {
  if (!doc) return doc;
  const copy = { ...doc };
  if (pathName === 'lab_id' && copy.lab_id) {
    const lab = state.labs.find((l) => sameId(l._id, copy.lab_id));
    copy.lab_id = lab ? { ...lab } : null;
  } else if (pathName === 'equipment_id' && copy.equipment_id) {
    const eq = state.equipment.find((e) => sameId(e._id, copy.equipment_id));
    copy.equipment_id = eq ? { ...eq } : null;
  } else if (pathName === 'user_id' && copy.user_id) {
    const u = state.users.find((x) => sameId(x._id, copy.user_id));
    copy.user_id = u ? { ...u } : null;
  } else if (pathName === 'approved_by' && copy.approved_by) {
    const a = state.users.find((x) => sameId(x._id, copy.approved_by));
    copy.approved_by = a ? { ...a } : null;
  }
  return copy;
}

function makeChain(resultPromise, isArray = false) {
  const populates = [];
  let skipN = 0;
  let limitN = null;

  const chain = {
    populate(field) {
      populates.push(field);
      return chain;
    },
    sort() {
      return chain;
    },
    skip(n) {
      skipN = n || 0;
      return chain;
    },
    limit(n) {
      limitN = n;
      return chain;
    },
    async lean() {
      let data = await resultPromise;
      if (isArray) {
        data = data.slice(skipN, limitN !== null ? skipN + limitN : undefined);
        return data.map((item) => {
          let d = { ...item };
          for (const f of populates) d = populateDoc(d, f);
          return d;
        });
      }
      if (!data) return null;
      let d = { ...data };
      for (const f of populates) d = populateDoc(d, f);
      return d;
    },
  };
  return chain;
}

function installModelStub(Model, getList, collectionName) {
  Model.find = (filter = {}) => makeChain(Promise.resolve(getList().filter((d) => matchesFilter(d, filter))), true);
  Model.findOne = (filter = {}) => makeChain(Promise.resolve(getList().find((d) => matchesFilter(d, filter)) || null), false);
  Model.findById = (id) => makeChain(Promise.resolve(getList().find((d) => sameId(d._id, id)) || null), false);
  Model.countDocuments = async (filter = {}) => getList().filter((d) => matchesFilter(d, filter)).length;
  Model.distinct = async (field, filter = {}) => {
    const vals = new Set(getList().filter((d) => matchesFilter(d, filter)).map((d) => d[field]).filter(Boolean));
    return Array.from(vals);
  };
  Model.create = async (data) => {
    const now = new Date();
    const doc = { _id: oid(), ...data, created_at: now, updated_at: now };
    getList().push(doc);
    return { ...doc, toObject: () => ({ ...doc }) };
  };
  Model.updateOne = async (filter, update) => {
    const doc = getList().find((d) => matchesFilter(d, filter));
    if (!doc) return { matchedCount: 0, modifiedCount: 0 };
    if (update && update.$set) Object.assign(doc, update.$set, { updated_at: new Date() });
    return { matchedCount: 1, modifiedCount: 1 };
  };
  Model.findByIdAndUpdate = (id, update) => {
    const doc = getList().find((d) => sameId(d._id, id));
    if (doc && update && update.$set) Object.assign(doc, update.$set, { updated_at: new Date() });
    return makeChain(Promise.resolve(doc ? { ...doc } : null), false);
  };
  Model.findOneAndUpdate = (filter, update) => {
    const doc = getList().find((d) => matchesFilter(d, filter));
    if (doc && update && update.$set) Object.assign(doc, update.$set, { updated_at: new Date() });
    return makeChain(Promise.resolve(doc ? { ...doc } : null), false);
  };
  Model.aggregate = async (pipeline = []) => {
    const matchStage = pipeline.find((s) => s.$match);
    let rows = matchStage ? getList().filter((d) => matchesFilter(d, matchStage.$match)) : [...getList()];

    if (collectionName === 'equipment_bookings') {
      const group = pipeline.find((s) => s.$group);
      if (group && group.$group.borrowed) {
        if (group.$group._id === '$equipment_id') {
          const map = new Map();
          for (const r of rows) {
            const k = r.equipment_id.toString();
            map.set(k, (map.get(k) || 0) + Number(r.quantity || 0));
          }
          return Array.from(map.entries()).map(([k, borrowed]) => ({ _id: k, borrowed }));
        }
        return [{ _id: null, borrowed: rows.reduce((sum, r) => sum + Number(r.quantity || 0), 0) }];
      }
      if (group && group.$group.reserved_qty) {
        return [{ _id: null, reserved_qty: rows.reduce((sum, r) => sum + Number(r.quantity || 0), 0) }];
      }
      if (group && group.$group._id === '$status') {
        const counts = new Map();
        for (const r of rows) counts.set(r.status, (counts.get(r.status) || 0) + 1);
        return Array.from(counts.entries()).map(([_id, count]) => ({ _id, count }));
      }
      if (group && group.$group._id && group.$group._id.$dateToString) {
        return [{ _id: today, count: rows.length }];
      }
    }

    if (collectionName === 'lab_bookings') {
      const group = pipeline.find((s) => s.$group);
      if (group && group.$group._id === '$status') {
        const counts = new Map();
        for (const r of rows) counts.set(r.status, (counts.get(r.status) || 0) + 1);
        return Array.from(counts.entries()).map(([_id, count]) => ({ _id, count }));
      }
      if (group && group.$group._id && group.$group._id.$dateToString) {
        return [{ _id: today, count: rows.length }];
      }
    }

    if (collectionName === 'laboratories') {
      const group = pipeline.find((s) => s.$group);
      if (group && group.$group.total_labs) {
        return [{
          _id: null,
          total_labs: rows.length,
          available_labs: rows.filter((r) => r.status === 'available').length,
        }];
      }
      const lookup = pipeline.find((s) => s.$lookup);
      if (lookup) {
        return rows.map((l) => ({
          ...l,
          total_bookings: state.labBookings.filter((b) => sameId(b.lab_id, l._id)).length,
          booking_count: state.labBookings.filter((b) => sameId(b.lab_id, l._id)).length,
        }));
      }
    }

    if (collectionName === 'equipment') {
      const group = pipeline.find((s) => s.$group);
      if (group && (group.$group.equipment_types || group.$group.total_equipment_items)) {
        return [{
          _id: null,
          equipment_types: rows.length,
          equipment_units: rows.reduce((s, r) => s + Number(r.total_quantity || 0), 0),
          total_equipment_items: rows.length,
          total_equipment_units: rows.reduce((s, r) => s + Number(r.total_quantity || 0), 0),
        }];
      }
      const lookup = pipeline.find((s) => s.$lookup);
      if (lookup) {
        return rows.map((e) => {
          const bookings = state.eqBookings.filter((b) => sameId(b.equipment_id, e._id));
          return {
            ...e,
            request_count: bookings.length,
            total_units_requested: bookings.reduce((s, b) => s + Number(b.quantity || 0), 0),
          };
        });
      }
    }

    return rows;
  };
}

installModelStub(User, () => state.users, 'users');
installModelStub(Laboratory, () => state.labs, 'laboratories');
installModelStub(Equipment, () => state.equipment, 'equipment');
installModelStub(LabBooking, () => state.labBookings, 'lab_bookings');
installModelStub(EquipmentBooking, () => state.eqBookings, 'equipment_bookings');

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
  const adminId = oid();
  const lecturerId = oid();
  const lab1Id = oid();
  const lab2Id = oid();
  const eq1Id = oid();
  const eq2Id = oid();

  state.users.push({ _id: adminId, full_name: 'Admin', email: 'admin@sjp.ac.lk', password_hash: await bcrypt.hash('Admin@123', 4), role: 'admin', department: 'Admin', account_status: 'active', created_at: new Date(), updated_at: new Date() });
  state.users.push({ _id: lecturerId, full_name: 'Dr. Perera', email: 'lecturer@sjp.ac.lk', password_hash: await bcrypt.hash('Lecturer@123', 4), role: 'lecturer', department: 'CS', account_status: 'active', created_at: new Date(), updated_at: new Date() });
  state.labs.push({ _id: lab1Id, lab_name: 'CS Lab 01', department: 'CS', location: 'Room 204', capacity: 40, status: 'available', created_at: new Date(), updated_at: new Date() });
  state.labs.push({ _id: lab2Id, lab_name: 'Maint Lab', department: 'Physics', location: 'Room 101', capacity: 20, status: 'maintenance', created_at: new Date(), updated_at: new Date() });
  state.equipment.push({ _id: eq1Id, equipment_name: 'Oscilloscope', category: 'Electronics', location: 'Cab E1', total_quantity: 5, condition: 'good', status: 'available', created_at: new Date(), updated_at: new Date() });
  state.equipment.push({ _id: eq2Id, equipment_name: 'Broken Meter', category: 'Measurement', location: 'Store', total_quantity: 2, condition: 'needs_repair', status: 'unavailable', created_at: new Date(), updated_at: new Date() });

  const srv = app.listen(0);
  const port = srv.address().port;

  let aCookie; let lCookie; let sCookie; let studentId;

  try {
    console.log('Running MongoDB Migration Integration Test Suite...');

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
      assert.ok(mongoose.Types.ObjectId.isValid(reg.json.user.user_id));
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

      // Invalid ObjectId rejected with 400
      assert.strictEqual((await req(port, 'GET', '/api/labs/not-a-mongo-id', null, aCookie)).status, 400);

      // Admin cannot suspend or demote self
      assert.strictEqual((await req(port, 'PATCH', `/api/admin/users/${adminId}/status`, { account_status: 'suspended' }, aCookie)).status, 400);
      assert.strictEqual((await req(port, 'PATCH', `/api/admin/users/${adminId}/role`, { role: 'student' }, aCookie)).status, 400);
    });

    await test('Lab booking rules, overlap conflict recheck, adjacent slots & rejection', async () => {
      assert.strictEqual((await req(port, 'POST', '/api/lab-bookings', { lab_id: lab1Id.toString(), booking_date: yesterday, start_time: '09:00', end_time: '11:00', purpose: 'Past' }, sCookie)).status, 400);
      assert.strictEqual((await req(port, 'POST', '/api/lab-bookings', { lab_id: lab1Id.toString(), booking_date: today, start_time: '11:00', end_time: '09:00', purpose: 'Bad range' }, sCookie)).status, 400);
      assert.strictEqual((await req(port, 'POST', '/api/lab-bookings', { lab_id: lab2Id.toString(), booking_date: today, start_time: '09:00', end_time: '11:00', purpose: 'Maint lab' }, sCookie)).status, 400);

      const b1 = await req(port, 'POST', '/api/lab-bookings', { lab_id: lab1Id.toString(), booking_date: today, start_time: '09:00', end_time: '11:00', purpose: 'Slot 1' }, sCookie);
      const b2 = await req(port, 'POST', '/api/lab-bookings', { lab_id: lab1Id.toString(), booking_date: today, start_time: '10:00', end_time: '12:00', purpose: 'Overlap' }, lCookie);
      const bAdj = await req(port, 'POST', '/api/lab-bookings', { lab_id: lab1Id.toString(), booking_date: today, start_time: '11:00', end_time: '13:00', purpose: 'Adjacent' }, lCookie);
      assert.strictEqual(b1.status, 201);
      assert.strictEqual(b2.status, 201);
      assert.strictEqual(bAdj.status, 201);

      assert.strictEqual((await req(port, 'PATCH', `/api/admin/lab-bookings/${b1.json.booking.booking_id}/approve`, null, aCookie)).status, 200);
      assert.strictEqual((await req(port, 'PATCH', `/api/admin/lab-bookings/${b2.json.booking.booking_id}/approve`, null, aCookie)).status, 409);
      assert.strictEqual((await req(port, 'PATCH', `/api/admin/lab-bookings/${bAdj.json.booking.booking_id}/approve`, null, aCookie)).status, 200);

      assert.strictEqual((await req(port, 'PATCH', `/api/admin/lab-bookings/${b2.json.booking.booking_id}/reject`, { rejection_reason: '' }, aCookie)).status, 400);
      assert.strictEqual((await req(port, 'PATCH', `/api/admin/lab-bookings/${b2.json.booking.booking_id}/reject`, { rejection_reason: 'Overlaps Slot 1' }, aCookie)).status, 200);

      // Cannot cancel already-approved booking
      assert.strictEqual((await req(port, 'PATCH', `/api/lab-bookings/${b1.json.booking.booking_id}/cancel`, null, sCookie)).status, 400);
    });

    await test('Equipment booking stock check, approval recheck, quantity guard & return', async () => {
      assert.strictEqual((await req(port, 'POST', '/api/equipment-bookings', { equipment_id: eq1Id.toString(), quantity: 0, borrow_date: today, expected_return_date: tomorrow, purpose: 'Zero' }, sCookie)).status, 400);
      assert.strictEqual((await req(port, 'POST', '/api/equipment-bookings', { equipment_id: eq1Id.toString(), quantity: 1, borrow_date: tomorrow, expected_return_date: today, purpose: 'Bad dates' }, sCookie)).status, 400);
      assert.strictEqual((await req(port, 'POST', '/api/equipment-bookings', { equipment_id: eq2Id.toString(), quantity: 1, borrow_date: today, expected_return_date: tomorrow, purpose: 'Unavailable' }, sCookie)).status, 400);
      assert.strictEqual((await req(port, 'POST', '/api/equipment-bookings', { equipment_id: eq1Id.toString(), quantity: 6, borrow_date: today, expected_return_date: tomorrow, purpose: 'Over stock' }, sCookie)).status, 409);

      const e1 = await req(port, 'POST', '/api/equipment-bookings', { equipment_id: eq1Id.toString(), quantity: 3, borrow_date: today, expected_return_date: tomorrow, purpose: 'Borrow 1' }, sCookie);
      const e2 = await req(port, 'POST', '/api/equipment-bookings', { equipment_id: eq1Id.toString(), quantity: 3, borrow_date: today, expected_return_date: tomorrow, purpose: 'Borrow 2' }, lCookie);
      const eFuture = await req(port, 'POST', '/api/equipment-bookings', { equipment_id: eq1Id.toString(), quantity: 5, borrow_date: day3, expected_return_date: day4, purpose: 'Non-overlapping' }, lCookie);
      assert.strictEqual(e1.status, 201);
      assert.strictEqual(e2.status, 201);
      assert.strictEqual(eFuture.status, 201);

      assert.strictEqual((await req(port, 'PATCH', `/api/admin/equipment-bookings/${e1.json.booking.booking_id}/approve`, null, aCookie)).status, 200);
      assert.strictEqual((await req(port, 'PATCH', `/api/admin/equipment-bookings/${e2.json.booking.booking_id}/approve`, null, aCookie)).status, 409);
      assert.strictEqual((await req(port, 'PATCH', `/api/admin/equipment-bookings/${eFuture.json.booking.booking_id}/approve`, null, aCookie)).status, 200);

      // Admin cannot lower stock below currently reserved units
      assert.strictEqual((await req(port, 'PATCH', `/api/equipment/${eq1Id}/quantity`, { total_quantity: 2 }, aCookie)).status, 400);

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

    console.log(`\nALL ${passed} MONGODB INTEGRATION TEST GROUPS PASSED!`);
  } finally {
    srv.close();
  }
})().catch((err) => {
  console.error('INTEGRATION TEST FAILED:', err);
  process.exit(1);
});
