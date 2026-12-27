require('dotenv').config();

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const express = require('express');
const session = require('express-session');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const helmet = require('helmet');
const compression = require('compression');
const multer = require('multer');

const app = express();
const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, path.join(__dirname, 'assets', 'uploads')),
    filename: (_req, file, cb) => {
      const ext = ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)
        ? (file.mimetype === 'image/jpeg' ? '.jpg' : file.mimetype === 'image/png' ? '.png' : '.webp')
        : '.bin';
      cb(null, crypto.randomBytes(16).toString('hex') + ext);
    }
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => cb(null, ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype))
});

const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  database: process.env.DB_NAME || 'fit_master',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  charset: 'utf8mb4',
  waitForConnections: true,
  connectionLimit: 10,
  timezone: 'Z'
});

app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: false }));
app.use(compression());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(session({
  name: 'fitmaster.sid',
  secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', secure: false, maxAge: 24 * 60 * 60 * 1000 }
}));
app.use('/assets', express.static(path.join(__dirname, 'assets')));
app.use(express.static(path.join(__dirname, 'public')));

function csrf(req, res, next) {
  if (!req.session.csrf) req.session.csrf = crypto.randomBytes(32).toString('hex');
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const supplied = req.headers['x-csrf-token'] || req.body?.csrf;
  if (!supplied || !crypto.timingSafeEqual(Buffer.from(supplied), Buffer.from(req.session.csrf))) {
    return res.status(419).json({ ok: false, message: 'Session expired. Please reload and try again.' });
  }
  next();
}

app.use((req, res, next) => { req.session.csrf ||= crypto.randomBytes(32).toString('hex'); next(); });
app.use(csrf);

function requireRole(role) {
  return (req, res, next) => {
    if (req.session.user?.role !== role) return res.status(401).json({ ok: false, message: 'Please sign in.' });
    next();
  };
}

function normalizePhone(value) {
  let phone = String(value || '').replace(/\D/g, '');
  if (phone.startsWith('91') && phone.length === 12) phone = phone.slice(2);
  return phone;
}

async function candidateId() {
  for (let i = 0; i < 100; i++) {
    const id = 'C' + String(crypto.randomInt(1000, 10000)).padStart(4, '0');
    const [rows] = await pool.query(
      'SELECT candidate_id FROM registrations WHERE candidate_id=? UNION SELECT candidate_id FROM members WHERE candidate_id=? LIMIT 1',
      [id, id]
    );
    if (!rows.length) return id;
  }
  throw new Error('Could not generate a unique Candidate ID.');
}

function credentialKey() {
  const keyPath = path.join(__dirname, '.private', 'member-credential.key');
  if (!fs.existsSync(keyPath)) {
    fs.mkdirSync(path.dirname(keyPath), { recursive: true, mode: 0o700 });
    fs.writeFileSync(keyPath, crypto.randomBytes(32).toString('hex'), { mode: 0o600 });
  }
  const hex = fs.readFileSync(keyPath, 'utf8').trim();
  const key = Buffer.from(hex, 'hex');
  if (key.length !== 32) throw new Error('Credential encryption key is unavailable.');
  return key;
}

function encryptPassword(password) {
  const nonce = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', credentialKey(), nonce);
  const encrypted = Buffer.concat([cipher.update(password, 'utf8'), cipher.final()]);
  return Buffer.concat([nonce, cipher.getAuthTag(), encrypted]).toString('base64');
}

function decryptPassword(payload) {
  try {
    const raw = Buffer.from(payload, 'base64');
    const nonce = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const decipher = crypto.createDecipheriv('aes-256-gcm', credentialKey(), nonce);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}

app.get('/api/csrf', (req, res) => res.json({ csrf: req.session.csrf }));

app.get('/api/public', async (_req, res) => {
  try {
    const [[contact], [plans], [services], [gallery]] = await Promise.all([
      pool.query('SELECT * FROM gym_contact_settings WHERE id=1'),
      pool.query('SELECT * FROM membership_plans WHERE active=1 ORDER BY popular DESC,id'),
      pool.query('SELECT * FROM services WHERE active=1 ORDER BY id'),
      pool.query('SELECT * FROM gallery_images WHERE active=1 ORDER BY sort_order,id')
    ]);
    res.json({ contact: contact[0] || null, plans, services, gallery });
  } catch (error) {
    res.status(503).json({ ok: false, message: 'Database unavailable.', detail: error.code || error.message });
  }
});

app.post('/api/register', async (req, res) => {
  const { name, email, phone: rawPhone, age, address, gender, planId } = req.body;
  const phone = normalizePhone(rawPhone);
  const ageNumber = age ? Number(age) : null;
  if (String(name || '').trim().length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '')) ||
      !/^[6-9][0-9]{9}$/.test(phone) ||
      !address || !['Male', 'Female'].includes(gender) || !planId ||
      (ageNumber !== null && (ageNumber < 14 || ageNumber > 100))) {
    return res.status(400).json({ ok: false, message: 'Check all registration details.' });
  }
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[plan]] = await conn.query('SELECT id FROM membership_plans WHERE id=? AND active=1', [planId]);
    if (!plan) throw new Error('Choose an active membership plan.');
    const [dupes] = await conn.query(
      'SELECT id FROM registrations WHERE email=? OR phone=? UNION SELECT id FROM members WHERE email=? OR phone=? LIMIT 1',
      [email.toLowerCase(), phone, email.toLowerCase(), phone]
    );
    if (dupes.length) throw new Error('An application or member account already uses that email or phone number.');
    const id = await candidateId();
    const [result] = await conn.query(
      'INSERT INTO registrations(candidate_id,name,email,phone,age,address,gender,plan_id,status) VALUES(?,?,?,?,?,?,?,?,?)',
      [id, name.trim(), email.toLowerCase(), phone, ageNumber, address.trim(), gender, planId, 'Pending']
    );
    await conn.query(
      "INSERT INTO notifications(user_type,user_id,title,body,category,related_record_id) VALUES('admin',0,?,?, 'New Registration',?)",
      ['New registration', name.trim() + ' submitted application ' + id, result.insertId]
    );
    await conn.commit();
    res.json({ ok: true, candidateId: id });
  } catch (error) {
    await conn.rollback();
    res.status(400).json({ ok: false, message: error.message });
  } finally { conn.release(); }
});

app.get('/api/registration-status/:id', async (req, res) => {
  const [rows] = await pool.query('SELECT candidate_id,status,created_at FROM registrations WHERE candidate_id=?', [req.params.id.toUpperCase()]);
  if (!rows.length) return res.status(404).json({ ok: false, message: 'No application was found for that Candidate ID.' });
  res.json({ ok: true, registration: rows[0] });
});

app.post('/api/setup', async (req, res) => {
  const [countRows] = await pool.query('SELECT COUNT(*) count FROM admins');
  if (countRows[0].count > 0) return res.status(400).json({ ok: false, message: 'Administrator setup is already complete.' });
  const { name, email, password } = req.body;
  if (!name || !email || String(password || '').length < 6) return res.status(400).json({ ok: false, message: 'Enter a valid name, email and 6-character password.' });
  await pool.query('INSERT INTO admins(name,email,password_hash) VALUES(?,?,?)', [name.trim(), email.toLowerCase(), await bcrypt.hash(password, 12)]);
  res.json({ ok: true });
});

app.post('/api/login', async (req, res) => {
  const identity = String(req.body.identity || '').trim();
  const password = String(req.body.password || '');
  let [rows] = await pool.query('SELECT id,name,candidate_id,username,password_hash,active,password_changed_at FROM members WHERE (candidate_id=? OR username=? ) AND active=1', [identity, identity]);
  if (rows.length && await bcrypt.compare(password, rows[0].password_hash)) {
    req.session.regenerate(err => {
      if (err) return res.status(500).json({ ok: false, message: 'Session could not be started.' });
      req.session.user = { id: rows[0].id, name: rows[0].name, role: 'member', candidate: rows[0].candidate_id };
      res.json({ ok: true, role: 'member', firstLogin: !rows[0].password_changed_at });
    });
    return;
  }
  [rows] = await pool.query('SELECT id,name,email,password_hash FROM admins WHERE email=?', [identity.toLowerCase()]);
  if (rows.length && await bcrypt.compare(password, rows[0].password_hash)) {
    req.session.regenerate(err => {
      if (err) return res.status(500).json({ ok: false, message: 'Session could not be started.' });
      req.session.user = { id: rows[0].id, name: rows[0].name, role: 'admin' };
      res.json({ ok: true, role: 'admin' });
    });
    return;
  }
  res.status(401).json({ ok: false, message: 'Those credentials were not recognized.' });
});

app.post('/api/logout', (req, res) => req.session.destroy(() => res.json({ ok: true })));
app.get('/api/session', (req, res) => res.json({ user: req.session.user || null, csrf: req.session.csrf }));

app.post('/api/query', async (req, res) => {
  const { name, email, phone, subject, message } = req.body;
  if (!name || !email || !subject || !message) return res.status(400).json({ ok: false, message: 'Complete the enquiry form.' });
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [result] = await conn.query(
      "INSERT INTO queries(name,email,phone,subject,message,source,status) VALUES(?,?,?,?,?,'Public','Open')",
      [name.trim(), email.toLowerCase(), normalizePhone(phone) || null, subject.trim(), message.trim()]
    );
    await conn.query(
      "INSERT INTO notifications(user_type,user_id,title,body,category,related_record_id) VALUES('admin',0,?,?, 'New Query',?)",
      ['New enquiry', name.trim() + ' sent an enquiry', result.insertId]
    );
    await conn.commit();
    res.json({ ok: true, message: 'Your enquiry was sent successfully.' });
  } catch (error) {
    await conn.rollback();
    res.status(500).json({ ok: false, message: 'Could not send your enquiry.' });
  } finally { conn.release(); }
});

app.get('/api/admin/dashboard', requireRole('admin'), async (_req, res) => {
  const [registrations] = await pool.query("SELECT COUNT(*) count FROM registrations WHERE status='Pending'");
  const [members] = await pool.query('SELECT COUNT(*) count FROM members WHERE active=1');
  const [payments] = await pool.query("SELECT COALESCE(SUM(amount),0) revenue FROM payments WHERE status='Recorded'");
  const [orders] = await pool.query("SELECT COUNT(*) count FROM product_orders WHERE status='Pending'");
  const [notifications] = await pool.query("SELECT id,title,body,category,related_record_id,created_at FROM notifications WHERE user_type='admin' AND user_id=0 ORDER BY created_at DESC LIMIT 10");
  res.json({ registrations: registrations[0].count, members: members[0].count, payments: payments[0].revenue, orders: orders[0].count, notifications });
});

app.get('/api/admin/registrations', requireRole('admin'), async (req, res) => {
  let sql = 'SELECT r.*,p.name plan_name FROM registrations r LEFT JOIN membership_plans p ON p.id=r.plan_id';
  const where = [], params = [];
  if (['Pending', 'Approved', 'Rejected'].includes(req.query.status)) { where.push('r.status=?'); params.push(req.query.status); }
  if (req.query.q) { where.push('(r.candidate_id LIKE ? OR r.name LIKE ? OR r.email LIKE ? OR r.phone LIKE ?)'); const q = `%${req.query.q}%`; params.push(q, q, q, q); }
  if (where.length) sql += ' WHERE ' + where.join(' AND ');
  sql += ' ORDER BY r.created_at DESC';
  const [rows] = await pool.query(sql, params);
  res.json({ registrations: rows });
});

app.post('/api/admin/registrations/:id/approve', requireRole('admin'), async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query(
      "SELECT r.*,p.duration_months FROM registrations r JOIN membership_plans p ON p.id=r.plan_id WHERE r.id=? AND r.status IN ('Pending','Rejected') FOR UPDATE",
      [req.params.id]
    );
    if (!rows.length) throw new Error('Application is already approved or unavailable.');
    const r = rows[0];
    const [existing] = await conn.query('SELECT id FROM members WHERE candidate_id=? FOR UPDATE', [r.candidate_id]);
    if (existing.length) throw new Error('A member account already exists for this candidate.');
    const base = String(r.name).split(/\s+/)[0].toLowerCase().replace(/[^a-z0-9]/g, '') || 'member';
    let username;
    do { username = base + crypto.randomInt(10, 100); const [u] = await conn.query('SELECT 1 FROM members WHERE username=?', [username]); if (!u.length) break; } while (true);
    const password = crypto.randomBytes(6).toString('hex');
    const hash = await bcrypt.hash(password, 12);
    const [member] = await conn.query(
      'INSERT INTO members(candidate_id,name,email,phone,age,address,gender,username,password_hash,initial_password_encrypted,password_changed_at) VALUES(?,?,?,?,?,?,?,?,?,?,NULL)',
      [r.candidate_id, r.name, r.email, r.phone, r.age, r.address, r.gender, username, hash, encryptPassword(password)]
    );
    await conn.query("INSERT INTO subscriptions(member_id,plan_id,start_date,end_date,status) VALUES(?,?,CURDATE(),DATE_ADD(CURDATE(),INTERVAL ? MONTH),'Active')", [member.insertId, r.plan_id, r.duration_months]);
    await conn.query("UPDATE registrations SET status='Approved',reviewed_at=NOW() WHERE id=?", [r.id]);
    await conn.query("INSERT INTO notifications(user_type,user_id,title,body) VALUES('member',?,?,?)", [member.insertId, 'Membership approved', 'Your application is approved. Visit the gym to receive your login details.']);
    await conn.commit();
    res.json({ ok: true, candidateId: r.candidate_id, username, password });
  } catch (error) {
    await conn.rollback();
    res.status(400).json({ ok: false, message: error.message });
  } finally { conn.release(); }
});

app.post('/api/admin/registrations/:id/reject', requireRole('admin'), async (req, res) => {
  await pool.query("UPDATE registrations SET status='Rejected',reviewed_at=NOW() WHERE id=? AND status='Pending'", [req.params.id]);
  res.json({ ok: true });
});

app.get('/api/admin/members', requireRole('admin'), async (req, res) => {
  let sql = `SELECT m.*,s.start_date,s.end_date,p.name plan_name
    FROM members m LEFT JOIN subscriptions s ON s.id=(SELECT MAX(id) FROM subscriptions WHERE member_id=m.id)
    LEFT JOIN membership_plans p ON p.id=s.plan_id`;
  const where = [], params = [];
  if (req.query.search) { where.push('(m.name LIKE ? OR m.email LIKE ? OR m.phone LIKE ? OR m.candidate_id LIKE ? OR m.username LIKE ?)'); const q=`%${req.query.search}%`; params.push(q,q,q,q,q); }
  if (req.query.status === 'active') where.push('m.active=1');
  if (req.query.status === 'inactive') where.push('m.active=0');
  if (where.length) sql += ' WHERE ' + where.join(' AND ');
  sql += ' ORDER BY m.created_at DESC';
  const [rows] = await pool.query(sql, params);
  res.json({ members: rows });
});

app.post('/api/admin/members/:id/status', requireRole('admin'), async (req, res) => {
  await pool.query('UPDATE members SET active=? WHERE id=?', [req.body.active ? 1 : 0, req.params.id]);
  res.json({ ok: true });
});

app.get('/api/admin/plans', requireRole('admin'), async (_req, res) => {
  const [plans] = await pool.query('SELECT * FROM membership_plans ORDER BY id');
  res.json({ plans });
});

app.post('/api/admin/plans', requireRole('admin'), async (req, res) => {
  const { name, duration, price, selling, description, benefits, active, popular } = req.body;
  const months = Number(duration), actual = Number(price), sellingPrice = Number(selling);
  if (!name || months < 1 || months > 120 || actual <= 0 || sellingPrice <= 0 || sellingPrice > actual) return res.status(400).json({ ok:false,message:'Check the plan values.' });
  await pool.query('INSERT INTO membership_plans(name,duration_months,price,discount_percent,description,benefits,active,popular) VALUES(?,?,?,?,?,?,?,?,?)', [name.trim(), months, actual, Number((((actual-sellingPrice)/actual)*100).toFixed(2)), description || '', benefits || '', active ? 1 : 0, popular ? 1 : 0]);
  res.json({ ok: true });
});

app.patch('/api/admin/plans/:id', requireRole('admin'), async (req, res) => {
  const { name, duration, price, selling, description, benefits, active, popular } = req.body;
  const months = Number(duration), actual = Number(price), sellingPrice = Number(selling);
  await pool.query('UPDATE membership_plans SET name=?,duration_months=?,price=?,discount_percent=?,description=?,benefits=?,active=?,popular=? WHERE id=?',
    [name.trim(), months, actual, Number((((actual-sellingPrice)/actual)*100).toFixed(2)), description || '', benefits || '', active ? 1 : 0, popular ? 1 : 0, req.params.id]);
  res.json({ ok: true });
});

app.get('/api/admin/payments', requireRole('admin'), async (_req, res) => {
  const [payments] = await pool.query('SELECT p.*,m.name member_name,m.candidate_id FROM payments p JOIN members m ON m.id=p.member_id ORDER BY p.payment_date DESC');
  const [[stats]] = await pool.query("SELECT COALESCE(SUM(amount),0) revenue FROM payments WHERE status='Recorded'");
  res.json({ payments, revenue: stats.revenue });
});

app.post('/api/admin/payments', requireRole('admin'), async (req, res) => {
  const { memberId, subscriptionId, amount, paymentDate, reference, paymentMethod } = req.body;
  if (!memberId || Number(amount) <= 0) return res.status(400).json({ ok:false,message:'Choose a member and valid amount.' });
  await pool.query('INSERT INTO payments(member_id,subscription_id,amount,payment_date,reference,payment_method) VALUES(?,?,?,?,?,?)',
    [memberId, subscriptionId || null, amount, paymentDate || new Date(), reference || null, paymentMethod || 'Cash']);
  res.json({ ok: true });
});

app.get('/api/admin/services', requireRole('admin'), async (_req, res) => {
  const [services] = await pool.query('SELECT * FROM services ORDER BY id');
  res.json({ services });
});

app.post('/api/admin/services', requireRole('admin'), upload.single('image'), async (req, res) => {
  const { title, description, active, imagePath } = req.body;
  const filePath = req.file ? 'assets/uploads/' + req.file.filename : imagePath;
  if (!title || !description || !filePath) return res.status(400).json({ ok:false,message:'Title, description and image are required.' });
  await pool.query('INSERT INTO services(title,description,image_path,active) VALUES(?,?,?,?)', [title, description, filePath, active === 'false' ? 0 : 1]);
  res.json({ ok:true });
});

app.get('/api/admin/gallery', requireRole('admin'), async (_req, res) => {
  const [gallery] = await pool.query('SELECT * FROM gallery_images ORDER BY sort_order,id');
  res.json({ gallery });
});

app.post('/api/admin/gallery', requireRole('admin'), upload.single('image'), async (req, res) => {
  const { title, description, sortOrder, active } = req.body;
  if (!req.file || !title) return res.status(400).json({ ok:false,message:'Title and image are required.' });
  await pool.query('INSERT INTO gallery_images(title,description,image_path,active,sort_order) VALUES(?,?,?,?,?)',
    [title, description || '', 'assets/uploads/' + req.file.filename, active === 'false' ? 0 : 1, Number(sortOrder || 0)]);
  res.json({ ok:true });
});
