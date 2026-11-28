// Pescheria Marekiaro — server
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const webpush = require('web-push');
const db = require('./db');

const PORT = process.env.PORT || 3000;
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '10mb' }));

let SECRET = process.env.SESSION_SECRET || '';
let VAPID = null;

const PREFS = ['Crudo', 'Frittura', 'Crostacei', 'Pesce azzurro', 'Molluschi', 'Pesce al forno', 'Box pronte', 'Offerte della settimana'];

/* ---------- utilità ---------- */
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const bad = (res, msg, code = 400) => res.status(code).json({ error: msg });

function sign(payload) {
  const b = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const s = crypto.createHmac('sha256', SECRET).update(b).digest('base64url');
  return `${b}.${s}`;
}
function verify(token) {
  if (!token || !token.includes('.')) return null;
  const [b, s] = token.split('.');
  const exp = crypto.createHmac('sha256', SECRET).update(b).digest('base64url');
  if (s.length !== exp.length || !crypto.timingSafeEqual(Buffer.from(s), Buffer.from(exp))) return null;
  try {
    const p = JSON.parse(Buffer.from(b, 'base64url').toString());
    if (p.exp && Date.now() > p.exp) return null;
    return p;
  } catch { return null; }
}
const bearer = req => (req.headers.authorization || '').replace(/^Bearer\s+/i, '');

function hashPin(pin) {
  const salt = crypto.randomBytes(16).toString('hex');
  const h = crypto.scryptSync(String(pin), salt, 32).toString('hex');
  return `${salt}:${h}`;
}
function checkPin(pin, stored) {
  const [salt, h] = String(stored).split(':');
  const t = crypto.scryptSync(String(pin), salt, 32).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(h, 'hex'), Buffer.from(t, 'hex'));
}
function normPhone(p) {
  let d = String(p || '').replace(/\D/g, '');
  if (d.startsWith('0039')) d = d.slice(4);
  if (d.length === 12 && d.startsWith('39')) d = d.slice(2);
  return d;
}
function cardCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 6; i++) s += chars[crypto.randomInt(chars.length)];
  return `MK-${s}`;
}
const nz = v => (v === '' || v === undefined ? null : v);

/* ---------- semplice limite tentativi (login) ---------- */
const attempts = new Map();
function tooMany(key) {
  const now = Date.now();
  const a = (attempts.get(key) || []).filter(t => now - t < 15 * 60 * 1000);
  a.push(now);
  attempts.set(key, a);
  return a.length > 10;
}

/* ---------- auth ---------- */
function requireAdmin(req, res, next) {
  const p = verify(bearer(req) || String(req.query.t || ''));
  if (!p || p.role !== 'admin') return bad(res, 'Accesso non autorizzato', 401);
  next();
}
function requireCustomer(req, res, next) {
  const p = verify(bearer(req));
  if (!p || p.role !== 'customer') return bad(res, 'Sessione scaduta, accedi di nuovo', 401);
  req.customerId = p.id;
  next();
}

/* ---------- push ---------- */
async function setupPush() {
  let pub = process.env.VAPID_PUBLIC_KEY, priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) {
    let saved = await db.getSetting('_vapid');
    if (!saved) {
      saved = webpush.generateVAPIDKeys();
      await db.setSetting('_vapid', saved);
      console.log('Chiavi VAPID generate e salvate nel database.');
    }
    pub = saved.publicKey; priv = saved.privateKey;
  }
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:info@promoapp.it', pub, priv);
  VAPID = { publicKey: pub };
}

async function sendPush({ title, body, url, audience }) {
  let sql = 'SELECT s.* FROM push_subs s';
  const params = [];
  if (audience && audience.startsWith('pref:')) {
    sql += ' JOIN customers c ON c.id = s.customer_id WHERE $1 = ANY(c.prefs)';
    params.push(audience.slice(5));
  } else if (audience === 'club') {
    sql += ' WHERE s.customer_id IS NOT NULL';
  }
  const { rows } = await db.q(sql, params);
  const payload = JSON.stringify({ title, body, url: url || '/' });
  let sent = 0;
  await Promise.all(rows.map(async s => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, payload, { TTL: 60 * 60 * 24 });
      sent++;
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) await db.q('DELETE FROM push_subs WHERE id=$1', [s.id]);
      else console.error('Push error', e.statusCode, e.body);
    }
  }));
  return { sent, total: rows.length };
}

/* ---------- immagini ---------- */
app.get('/img/:id', wrap(async (req, res) => {
  const { rows } = await db.q('SELECT mime, data FROM images WHERE id=$1', [parseInt(req.params.id, 10) || 0]);
  if (!rows[0]) return res.status(404).end();
  res.set('Content-Type', rows[0].mime);
  res.set('Cache-Control', 'public, max-age=31536000, immutable');
  res.send(rows[0].data);
}));

/* ---------- API pubblica ---------- */
app.get('/api/public', wrap(async (req, res) => {
  const all = await db.allSettings();
  const settings = {};
  Object.keys(all).filter(k => !k.startsWith('_')).forEach(k => { settings[k] = all[k]; });
  const [products, boxes, offers, rewards] = await Promise.all([
    db.q('SELECT * FROM products ORDER BY is_daily DESC, sort, name'),
    db.q('SELECT * FROM boxes WHERE online = true ORDER BY featured DESC, sort, name'),
    db.q('SELECT * FROM offers WHERE active = true AND (valid_until IS NULL OR valid_until >= CURRENT_DATE) ORDER BY sort, id DESC'),
    db.q('SELECT * FROM rewards WHERE active = true ORDER BY points'),
  ]);
  res.json({
    settings, prefs: PREFS,
    products: products.rows, boxes: boxes.rows, offers: offers.rows, rewards: rewards.rows,
    vapidPublicKey: VAPID ? VAPID.publicKey : null,
  });
}));

/* ---------- Club: clienti ---------- */
async function customerView(id) {
  const { rows } = await db.q('SELECT id, card_code, name, phone, email, birthday, prefs, marketing, points, created_at, last_visit FROM customers WHERE id=$1', [id]);
  return rows[0];
}

app.post('/api/club/register', wrap(async (req, res) => {
  const { name, pin, email, birthday, prefs, marketing, privacy } = req.body || {};
  const phone = normPhone(req.body && req.body.phone);
  if (!name || String(name).trim().length < 2) return bad(res, 'Inserisci nome e cognome');
  if (phone.length < 9 || phone.length > 11) return bad(res, 'Numero di telefono non valido');
  if (!/^\d{4}$/.test(String(pin || ''))) return bad(res, 'Il PIN deve essere di 4 cifre');
  if (!privacy) return bad(res, 'Devi accettare l’informativa privacy');
  const exists = await db.q('SELECT id FROM customers WHERE phone=$1', [phone]);
  if (exists.rows[0]) return bad(res, 'Questo numero è già iscritto: accedi con il tuo PIN');

  const bonus = parseInt(await db.getSetting('welcome_bonus'), 10) || 0;
  let code;
  for (let i = 0; i < 10; i++) {
    code = cardCode();
    const c = await db.q('SELECT 1 FROM customers WHERE card_code=$1', [code]);
    if (!c.rows[0]) break;
  }
  const cleanPrefs = Array.isArray(prefs) ? prefs.filter(p => PREFS.includes(p)) : [];
  const { rows } = await db.q(
    `INSERT INTO customers(card_code, name, phone, email, birthday, prefs, pin_hash, marketing, points)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
    [code, String(name).trim(), phone, nz(email), nz(birthday), cleanPrefs, hashPin(pin), !!marketing, bonus]
  );
  const id = rows[0].id;
  if (bonus) await db.q('INSERT INTO points_log(customer_id, delta, reason) VALUES($1,$2,$3)', [id, bonus, 'Benvenuto nel Club Marekiaro']);
  const token = sign({ role: 'customer', id, exp: Date.now() + 365 * 864e5 });
  res.json({ token, customer: await customerView(id) });
}));

app.post('/api/club/login', wrap(async (req, res) => {
  const phone = normPhone(req.body && req.body.phone);
  if (tooMany('c' + phone + req.ip)) return bad(res, 'Troppi tentativi, riprova tra qualche minuto', 429);
  const { rows } = await db.q('SELECT id, pin_hash FROM customers WHERE phone=$1', [phone]);
  if (!rows[0] || !checkPin(req.body.pin, rows[0].pin_hash)) return bad(res, 'Telefono o PIN non corretti', 401);
  const token = sign({ role: 'customer', id: rows[0].id, exp: Date.now() + 365 * 864e5 });
  res.json({ token, customer: await customerView(rows[0].id) });
}));

app.get('/api/club/me', requireCustomer, wrap(async (req, res) => {
  const id = req.customerId;
  let c = await customerView(id);
  if (!c) return bad(res, 'Cliente non trovato', 401);
  // bonus compleanno (una volta l'anno, nel giorno del compleanno)
  if (c.birthday) {
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome' }).format(new Date()); // YYYY-MM-DD
    const year = parseInt(today.slice(0, 4), 10);
    const { rows } = await db.q('SELECT birthday_bonus_year FROM customers WHERE id=$1', [id]);
    if (String(c.birthday).slice(5, 10) === today.slice(5, 10) && rows[0].birthday_bonus_year !== year) {
      const bonus = parseInt(await db.getSetting('birthday_bonus'), 10) || 0;
      if (bonus) {
        await db.q('UPDATE customers SET points = points + $1, birthday_bonus_year=$2 WHERE id=$3', [bonus, year, id]);
        await db.q('INSERT INTO points_log(customer_id, delta, reason) VALUES($1,$2,$3)', [id, bonus, '🎂 Buon compleanno dal Marekiaro!']);
        c = await customerView(id);
      }
    }
  }
  const log = await db.q('SELECT delta, amount, reason, created_at FROM points_log WHERE customer_id=$1 ORDER BY created_at DESC LIMIT 30', [id]);
  res.json({ customer: c, log: log.rows });
}));

app.put('/api/club/me', requireCustomer, wrap(async (req, res) => {
  const { prefs, marketing, email } = req.body || {};
  const cleanPrefs = Array.isArray(prefs) ? prefs.filter(p => PREFS.includes(p)) : [];
  await db.q('UPDATE customers SET prefs=$1, marketing=$2, email=$3 WHERE id=$4', [cleanPrefs, !!marketing, nz(email), req.customerId]);
  res.json({ customer: await customerView(req.customerId) });
}));

app.delete('/api/club/me', requireCustomer, wrap(async (req, res) => {
  await db.q('DELETE FROM customers WHERE id=$1', [req.customerId]);
  res.json({ ok: true });
}));

app.post('/api/push/subscribe', wrap(async (req, res) => {
  const sub = req.body && req.body.subscription;
  if (!sub || !sub.endpoint || !sub.keys) return bad(res, 'Iscrizione non valida');
  const p = verify(bearer(req));
  const customerId = p && p.role === 'customer' ? p.id : null;
  await db.q(
    `INSERT INTO push_subs(customer_id, endpoint, keys) VALUES($1,$2,$3)
     ON CONFLICT (endpoint) DO UPDATE SET keys=EXCLUDED.keys, customer_id=COALESCE(EXCLUDED.customer_id, push_subs.customer_id)`,
    [customerId, sub.endpoint, sub.keys]
  );
  res.json({ ok: true });
}));

/* ---------- Admin ---------- */
app.post('/api/admin/login', wrap(async (req, res) => {
  if (tooMany('a' + req.ip)) return bad(res, 'Troppi tentativi, riprova tra qualche minuto', 429);
  const pw = String((req.body && req.body.password) || '');
  const expected = process.env.ADMIN_PASSWORD || '';
  if (!expected) return bad(res, 'Imposta il secret ADMIN_PASSWORD su Replit', 500);
  const a = crypto.createHash('sha256').update(pw).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  if (!crypto.timingSafeEqual(a, b)) return bad(res, 'Password errata', 401);
  res.json({ token: sign({ role: 'admin', exp: Date.now() + 30 * 864e5 }) });
}));

const admin = express.Router();
admin.use(requireAdmin);

admin.get('/stats', wrap(async (req, res) => {
  const r = await db.q(`SELECT
    (SELECT COUNT(*) FROM customers)::int AS customers,
    (SELECT COUNT(*) FROM customers WHERE created_at > now() - interval '30 days')::int AS new30,
    (SELECT COUNT(*) FROM customers WHERE last_visit > now() - interval '30 days')::int AS active30,
    (SELECT COALESCE(SUM(delta),0) FROM points_log WHERE delta > 0)::int AS points_given,
    (SELECT COALESCE(-SUM(delta),0) FROM points_log WHERE delta < 0)::int AS points_redeemed,
    (SELECT COALESCE(SUM(amount),0) FROM points_log WHERE created_at > now() - interval '30 days')::float AS spend30,
    (SELECT COUNT(*) FROM push_subs)::int AS push_subs,
    (SELECT COUNT(*) FROM products WHERE is_daily)::int AS daily,
    (SELECT COUNT(*) FROM boxes WHERE online)::int AS boxes_online`);
  const recent = await db.q(`SELECT l.delta, l.amount, l.reason, l.created_at, c.name, c.id AS customer_id
    FROM points_log l JOIN customers c ON c.id = l.customer_id ORDER BY l.created_at DESC LIMIT 12`);
  const prefs = await db.q(`SELECT p, COUNT(*)::int AS n FROM customers, unnest(prefs) p GROUP BY p ORDER BY n DESC`);
  res.json({ ...r.rows[0], recent: recent.rows, prefs: prefs.rows });
}));

admin.get('/customers', wrap(async (req, res) => {
  const s = String(req.query.q || '').trim();
  const params = [];
  let where = '';
  if (s) {
    params.push(`%${s}%`, `%${normPhone(s) || s}%`, s.toUpperCase());
    where = 'WHERE name ILIKE $1 OR phone LIKE $2 OR card_code = $3';
  }
  const { rows } = await db.q(`SELECT id, card_code, name, phone, email, birthday, prefs, marketing, points, created_at, last_visit
    FROM customers ${where} ORDER BY COALESCE(last_visit, created_at) DESC LIMIT 200`, params);
  res.json(rows);
}));

admin.get('/customers.csv', wrap(async (req, res) => {
  const { rows } = await db.q('SELECT card_code, name, phone, email, birthday, prefs, marketing, points, created_at, last_visit FROM customers ORDER BY name');
  const esc = v => `"${String(v == null ? '' : (Array.isArray(v) ? v.join(', ') : v instanceof Date ? v.toISOString().slice(0, 10) : v)).replace(/"/g, '""')}"`;
  const head = ['Tessera', 'Nome', 'Telefono', 'Email', 'Compleanno', 'Preferenze', 'Consenso marketing', 'Punti', 'Iscritto il', 'Ultima visita'];
  const csv = [head.join(';')].concat(rows.map(r => Object.values(r).map(esc).join(';'))).join('\n');
  res.set('Content-Type', 'text/csv; charset=utf-8');
  res.set('Content-Disposition', 'attachment; filename="clienti-marekiaro.csv"');
  res.send('﻿' + csv);
}));

admin.get('/customers/by-card/:code', wrap(async (req, res) => {
  const { rows } = await db.q('SELECT id FROM customers WHERE card_code=$1', [String(req.params.code).trim().toUpperCase()]);
  if (!rows[0]) return bad(res, 'Tessera non trovata', 404);
  res.json({ id: rows[0].id });
}));

admin.get('/customers/:id', wrap(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const c = await db.q('SELECT id, card_code, name, phone, email, birthday, prefs, marketing, points, notes, created_at, last_visit FROM customers WHERE id=$1', [id]);
  if (!c.rows[0]) return bad(res, 'Cliente non trovato', 404);
  const log = await db.q('SELECT id, delta, amount, reason, created_at FROM points_log WHERE customer_id=$1 ORDER BY created_at DESC LIMIT 50', [id]);
  res.json({ customer: c.rows[0], log: log.rows });
}));

admin.put('/customers/:id', wrap(async (req, res) => {
  const { name, email, birthday, notes } = req.body || {};
  await db.q('UPDATE customers SET name=COALESCE($1,name), email=$2, birthday=$3, notes=$4 WHERE id=$5',
    [nz(name), nz(email), nz(birthday), nz(notes), parseInt(req.params.id, 10)]);
  res.json({ ok: true });
}));

admin.post('/customers/:id/pin', wrap(async (req, res) => {
  const pin = String((req.body && req.body.pin) || '');
  if (!/^\d{4}$/.test(pin)) return bad(res, 'Il PIN deve essere di 4 cifre');
  await db.q('UPDATE customers SET pin_hash=$1 WHERE id=$2', [hashPin(pin), parseInt(req.params.id, 10)]);
  res.json({ ok: true });
}));

admin.delete('/customers/:id', wrap(async (req, res) => {
  await db.q('DELETE FROM customers WHERE id=$1', [parseInt(req.params.id, 10)]);
  res.json({ ok: true });
}));

admin.post('/customers/:id/points', wrap(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const amount = req.body.amount != null && req.body.amount !== '' ? Number(String(req.body.amount).replace(',', '.')) : null;
  const mult = Number(req.body.multiplier) || 1;
  let pts;
  if (amount != null) {
    if (!(amount > 0)) return bad(res, 'Importo non valido');
    const ppe = Number(await db.getSetting('points_per_euro')) || 1;
    pts = Math.floor(amount * ppe * mult);
  } else {
    pts = parseInt(req.body.points, 10);
  }
  if (!pts) return bad(res, 'Nessun punto da assegnare');
  const reason = req.body.reason || (amount != null ? `Spesa di € ${amount.toFixed(2).replace('.', ',')}${mult > 1 ? ` (x${mult})` : ''}` : (pts > 0 ? 'Punti aggiunti' : 'Punti tolti'));
  const cur = await db.q('SELECT points FROM customers WHERE id=$1', [id]);
  if (!cur.rows[0]) return bad(res, 'Cliente non trovato', 404);
  if (cur.rows[0].points + pts < 0) return bad(res, 'Il cliente non ha abbastanza punti');
  await db.q('UPDATE customers SET points = points + $1, last_visit = now() WHERE id=$2', [pts, id]);
  await db.q('INSERT INTO points_log(customer_id, delta, amount, reason) VALUES($1,$2,$3,$4)', [id, pts, amount, reason]);
  const c = await db.q('SELECT points FROM customers WHERE id=$1', [id]);
  res.json({ added: pts, points: c.rows[0].points });
}));

admin.post('/customers/:id/redeem', wrap(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const r = await db.q('SELECT * FROM rewards WHERE id=$1', [parseInt(req.body.reward_id, 10)]);
  if (!r.rows[0]) return bad(res, 'Premio non trovato', 404);
  const reward = r.rows[0];
  const upd = await db.q('UPDATE customers SET points = points - $1, last_visit = now() WHERE id=$2 AND points >= $1 RETURNING points', [reward.points, id]);
  if (!upd.rows[0]) return bad(res, 'Punti insufficienti per questo premio');
  await db.q('INSERT INTO points_log(customer_id, delta, reason) VALUES($1,$2,$3)', [id, -reward.points, `🎁 Premio ritirato: ${reward.name}`]);
  res.json({ points: upd.rows[0].points, reward: reward.name });
}));

/* CRUD generico per prodotti, box, offerte, premi */
const ENTITIES = {
  products: { fields: ['name', 'category', 'origin', 'kind', 'price', 'unit', 'description', 'cooking_tips', 'image_id', 'image_url', 'is_daily', 'available', 'sort'], order: 'is_daily DESC, sort, name' },
  boxes: { fields: ['name', 'description', 'contents', 'price', 'serves', 'qty_available', 'online', 'featured', 'image_id', 'image_url', 'sort'], order: 'online DESC, featured DESC, sort, name' },
  offers: { fields: ['title', 'description', 'badge', 'valid_until', 'active', 'image_id', 'image_url', 'sort'], order: 'active DESC, sort, id DESC' },
  rewards: { fields: ['name', 'description', 'points', 'active', 'sort'], order: 'points' },
};
const entity = (req, res) => {
  const e = ENTITIES[req.params.entity];
  if (!e) { bad(res, 'Sezione non valida', 404); return null; }
  return e;
};
const pick = (body, fields) => fields.filter(f => Object.prototype.hasOwnProperty.call(body, f)).map(f => [f, nz(body[f])]);

admin.get('/e/:entity', wrap(async (req, res) => {
  const e = entity(req, res); if (!e) return;
  const { rows } = await db.q(`SELECT * FROM ${req.params.entity} ORDER BY ${e.order}`);
  res.json(rows);
}));
admin.post('/e/:entity', wrap(async (req, res) => {
  const e = entity(req, res); if (!e) return;
  const kv = pick(req.body || {}, e.fields);
  if (!kv.length) return bad(res, 'Dati mancanti');
  const cols = kv.map(k => k[0]).join(',');
  const ph = kv.map((_, i) => `$${i + 1}`).join(',');
  const { rows } = await db.q(`INSERT INTO ${req.params.entity}(${cols}) VALUES(${ph}) RETURNING *`, kv.map(k => k[1]));
  res.json(rows[0]);
}));
admin.put('/e/:entity/:id', wrap(async (req, res) => {
  const e = entity(req, res); if (!e) return;
  const kv = pick(req.body || {}, e.fields);
  if (!kv.length) return bad(res, 'Dati mancanti');
  const set = kv.map((k, i) => `${k[0]}=$${i + 1}`).join(',');
  const { rows } = await db.q(`UPDATE ${req.params.entity} SET ${set} WHERE id=$${kv.length + 1} RETURNING *`, [...kv.map(k => k[1]), parseInt(req.params.id, 10)]);
  res.json(rows[0] || {});
}));
admin.delete('/e/:entity/:id', wrap(async (req, res) => {
  const e = entity(req, res); if (!e) return;
  await db.q(`DELETE FROM ${req.params.entity} WHERE id=$1`, [parseInt(req.params.id, 10)]);
  res.json({ ok: true });
}));

admin.post('/images', wrap(async (req, res) => {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec((req.body && req.body.dataUrl) || '');
  if (!m) return bad(res, 'Immagine non valida');
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > 4 * 1024 * 1024) return bad(res, 'Immagine troppo grande');
  const { rows } = await db.q('INSERT INTO images(mime, data) VALUES($1,$2) RETURNING id', [m[1], buf]);
  res.json({ id: rows[0].id, url: `/img/${rows[0].id}` });
}));

admin.get('/settings', wrap(async (req, res) => {
  const all = await db.allSettings();
  Object.keys(all).filter(k => k.startsWith('_')).forEach(k => delete all[k]);
  res.json(all);
}));
admin.put('/settings', wrap(async (req, res) => {
  const body = req.body || {};
  for (const [k, v] of Object.entries(body)) {
    if (k.startsWith('_')) continue;
    await db.setSetting(k, v);
  }
  res.json({ ok: true });
}));

admin.post('/push', wrap(async (req, res) => {
  const { title, body, url, audience } = req.body || {};
  if (!title || !body) return bad(res, 'Titolo e messaggio sono obbligatori');
  const r = await sendPush({ title, body, url, audience });
  await db.q('INSERT INTO campaigns(title, body, url, audience, sent) VALUES($1,$2,$3,$4,$5)', [title, body, url || '/', audience || 'all', r.sent]);
  res.json(r);
}));
admin.get('/campaigns', wrap(async (req, res) => {
  const { rows } = await db.q('SELECT * FROM campaigns ORDER BY created_at DESC LIMIT 50');
  const count = await db.q(`SELECT
     (SELECT COUNT(*) FROM push_subs)::int AS all,
     (SELECT COUNT(*) FROM push_subs WHERE customer_id IS NOT NULL)::int AS club`);
  res.json({ campaigns: rows, subs: count.rows[0], prefs: PREFS });
}));

app.use('/api/admin', admin);

/* ---------- statici e pagine ---------- */
app.use(express.static(path.join(__dirname, 'public'), {
  extensions: ['html'],
  setHeaders: (res, file) => {
    if (file.endsWith('sw.js') || file.endsWith('.html')) res.set('Cache-Control', 'no-cache');
  },
}));
app.get('/club', (req, res) => res.sendFile(path.join(__dirname, 'public', 'club.html')));
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin.html')));

app.use('/api', (req, res) => bad(res, 'Non trovato', 404));
app.use((err, req, res, next) => {
  console.error(err);
  bad(res, 'Errore del server, riprova', 500);
});

(async () => {
  await db.init();
  if (!SECRET) {
    SECRET = await db.getSetting('_secret');
    if (!SECRET) {
      SECRET = crypto.randomBytes(32).toString('hex');
      await db.setSetting('_secret', SECRET);
    }
  }
  await setupPush();
  if (!process.env.ADMIN_PASSWORD) console.warn('ATTENZIONE: imposta il secret ADMIN_PASSWORD per accedere al pannello /admin');
  app.listen(PORT, '0.0.0.0', () => console.log(`Pescheria Marekiaro attiva sulla porta ${PORT}`));
})().catch(e => { console.error(e); process.exit(1); });
