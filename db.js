// Database PostgreSQL (Replit fornisce DATABASE_URL automaticamente)
const { Pool, types } = require('pg');
// DATE come stringa YYYY-MM-DD (evita slittamenti di fuso orario)
types.setTypeParser(1082, v => v);

if (!process.env.DATABASE_URL) {
  console.error('ERRORE: manca DATABASE_URL. Su Replit aggiungi un database PostgreSQL dal pannello "Database".');
  process.exit(1);
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: /localhost|127\.0\.0\.1|helium/.test(process.env.DATABASE_URL) ? false : { rejectUnauthorized: false },
  max: 10,
});

const q = (text, params) => pool.query(text, params);

const SCHEMA = `
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value JSONB
);
CREATE TABLE IF NOT EXISTS images (
  id SERIAL PRIMARY KEY,
  mime TEXT NOT NULL,
  data BYTEA NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS products (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT DEFAULT 'pesce',
  origin TEXT,
  kind TEXT DEFAULT 'pescato',
  price NUMERIC(10,2),
  unit TEXT DEFAULT 'kg',
  description TEXT,
  cooking_tips TEXT,
  image_id INT,
  image_url TEXT,
  is_daily BOOLEAN DEFAULT false,
  available BOOLEAN DEFAULT true,
  sort INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS boxes (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  contents TEXT,
  price NUMERIC(10,2),
  serves TEXT,
  qty_available INT,
  online BOOLEAN DEFAULT true,
  featured BOOLEAN DEFAULT false,
  image_id INT,
  image_url TEXT,
  sort INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS offers (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  badge TEXT,
  valid_until DATE,
  active BOOLEAN DEFAULT true,
  image_id INT,
  image_url TEXT,
  sort INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS rewards (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  points INT NOT NULL,
  active BOOLEAN DEFAULT true,
  sort INT DEFAULT 0
);
CREATE TABLE IF NOT EXISTS customers (
  id SERIAL PRIMARY KEY,
  card_code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  phone TEXT UNIQUE NOT NULL,
  email TEXT,
  birthday DATE,
  prefs TEXT[] DEFAULT '{}',
  pin_hash TEXT NOT NULL,
  marketing BOOLEAN DEFAULT false,
  points INT DEFAULT 0,
  notes TEXT,
  birthday_bonus_year INT,
  created_at TIMESTAMPTZ DEFAULT now(),
  last_visit TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS points_log (
  id SERIAL PRIMARY KEY,
  customer_id INT REFERENCES customers(id) ON DELETE CASCADE,
  delta INT NOT NULL,
  amount NUMERIC(10,2),
  reason TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS push_subs (
  id SERIAL PRIMARY KEY,
  customer_id INT REFERENCES customers(id) ON DELETE SET NULL,
  endpoint TEXT UNIQUE NOT NULL,
  keys JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS campaigns (
  id SERIAL PRIMARY KEY,
  title TEXT,
  body TEXT,
  url TEXT,
  audience TEXT,
  sent INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE products ADD COLUMN IF NOT EXISTS image_url TEXT;
ALTER TABLE boxes ADD COLUMN IF NOT EXISTS image_url TEXT;
ALTER TABLE offers ADD COLUMN IF NOT EXISTS image_url TEXT;
CREATE INDEX IF NOT EXISTS idx_points_log_customer ON points_log(customer_id, created_at DESC);
`;

const DEFAULT_SETTINGS = {
  shop_name: 'Pescheria Marekiaro',
  owner: 'Raffaele Lupoli',
  tagline: 'Qualità e freschezza ogni giorno, dal mare alla tua tavola',
  years: '14',
  phone: '081 020 2930',
  whatsapp: '393343977050',
  address: 'Via San Massimo 27, 81030 Orta di Atella (CE)',
  maps_query: 'Pescheria Marekiaro, Via San Massimo 27, Orta di Atella',
  instagram: 'https://www.instagram.com/pescheriamarekiaro/',
  facebook: 'https://www.facebook.com/profile.php?id=100054798025556',
  hours: [
    { day: 'Lunedì', value: 'Chiuso' },
    { day: 'Martedì', value: '08:00 – 13:30 · 16:30 – 20:00' },
    { day: 'Mercoledì', value: '08:00 – 13:30 · 16:30 – 20:00' },
    { day: 'Giovedì', value: '08:00 – 13:30 · 16:30 – 20:00' },
    { day: 'Venerdì', value: '08:00 – 13:30 · 16:30 – 20:00' },
    { day: 'Sabato', value: '08:00 – 13:30 · 16:30 – 20:00' },
    { day: 'Domenica', value: '08:00 – 13:30' },
  ],
  daily_note: 'Arrivato stamattina, scelto uno per uno. Prenota su WhatsApp e passa a ritirarlo pulito e pronto da cucinare.',
  announcement: '🎄 Vigilia e Cenone: le prenotazioni sono aperte. Prenota ora la tua Box!',
  points_per_euro: 1,
  welcome_bonus: 10,
  birthday_bonus: 20,
};

const PRODUCTS = [
  ['Spigola di mare', 'pesce', 'Golfo di Gaeta', 'pescato', 24, 'kg', 'Carni bianche, sode e delicate. Pescata, non allevata: si riconosce dall’occhio vivo e dalla pelle brillante.', 'Al forno con patate e pomodorini, all’acqua pazza o al sale. 18–20 minuti a 200°C per una spigola da 600 g.', true],
  ['Gamberi rossi di Mazara', 'crostacei', 'Mazara del Vallo (TP)', 'pescato', 48, 'kg', 'Il re del crudo: dolce, intenso, dal colore rosso vivo.', 'Crudi con un filo d’olio e scorza di limone, oppure appena scottati per un primo. Le teste sono perfette per il fumetto.', true],
  ['Polpo verace', 'molluschi', 'Mar Tirreno', 'pescato', 19, 'kg', 'Il polpo con la doppia fila di ventose, tenero e saporito.', 'Lessalo partendo da acqua fredda, 40 minuti a fuoco dolce, e lascialo raffreddare nella sua acqua. Poi insalata con patate o alla luciana.', true],
  ['Alici fresche', 'pesce', 'Golfo di Napoli', 'pescato', 9, 'kg', 'Pesce azzurro locale, ricco di omega 3. Leggero, economico, buonissimo.', 'Fritte, in tortiera con pangrattato e origano, o marinate al limone. Te le puliamo noi su richiesta.', true],
  ['Vongole veraci', 'molluschi', 'Laguna di Goro', 'allevato', 16, 'kg', 'Spurgate e pronte da cucinare.', 'Spaghetti a vongole: falle aprire in padella coperta con aglio e olio, poi manteca la pasta nel loro sugo.', true],
  ['Orata', 'pesce', 'Allevamento italiano', 'allevato', 14, 'kg', 'Carne compatta e saporita, ideale per tutta la famiglia.', 'Alla griglia, al cartoccio o sfilettata in padella. La puliamo e sfilettiamo noi.', false],
  ['Calamari', 'molluschi', 'Mar Mediterraneo', 'pescato', 22, 'kg', 'Teneri e dolci, freschissimi.', 'Fritti ad anelli, ripieni al forno o in umido con piselli.', false],
  ['Cozze', 'molluschi', 'Mar Adriatico', 'allevato', 4.5, 'kg', 'Già pulite e pronte per la pentola.', 'Impepata con pepe e limone, o soutè con aglio, prezzemolo e un goccio di vino.', false],
  ['Pesce spada', 'pesce', 'Stretto di Messina', 'pescato', 29, 'kg', 'Tranci alti e compatti.', 'Alla griglia con salmoriglio, o involtini alla siciliana.', false],
  ['Salmone norvegese', 'pesce', 'Norvegia', 'allevato', 26, 'kg', 'Filetti e tranci per tutti i gusti.', 'In padella dalla parte della pelle, 4 minuti, poi girato per 1 minuto. Ottimo anche per tartare.', false],
  ['Seppie', 'molluschi', 'Mar Tirreno', 'pescato', 18, 'kg', 'Pulite al momento su richiesta, nero a parte.', 'Con piselli, ripiene, o il nero per un risotto speciale.', false],
  ['Scampi', 'crostacei', 'Mar Adriatico', 'pescato', 55, 'kg', 'Dolcissimi, da crudo o da cottura veloce.', 'Crudi, alla griglia o per un primo. Non cuocerli più di 2 minuti.', false],
];

const BOXES = [
  ['Box Frittura', 'La frittura napoletana di mare, pronta da infarinare.', 'Calamari ad anelli · Gamberi · Alici · Merluzzetti\nTutto già pulito', 25, '2–3 persone', 15, true],
  ['Box Crudo', 'Per gli amanti del crudo: il meglio della giornata, abbattuto a norma.', 'Gamberi rossi di Mazara · Scampi · Tartare di tonno · Ostriche', 45, '2 persone', 8, true],
  ['Box Zuppa di Mare', 'Tutto quello che serve per una zuppa come si deve.', 'Cozze · Vongole veraci · Polpo · Gamberi · Pesce misto da zuppa', 35, '3–4 persone', 10, false],
  ['Box Vigilia', 'La Vigilia di Natale come una volta, preparata da noi e pronta da ritirare.', 'Capitone o anguilla · Baccalà ammollato · Vongole veraci · Gamberi · Calamari\nPrenotazione obbligatoria', 79, '4–6 persone', 30, true],
];

const OFFERS = [
  ['Vigilia e Cenone: prenota ora', 'Ordina entro il 20 dicembre la tua Box Vigilia o il pesce per il Cenone: lo prepariamo noi e lo ritiri pulito e pronto.', 'Natale', null],
  ['Venerdì del crudo', 'Ogni venerdì doppi punti Club su tutto il crudo: gamberi rossi, scampi e ostriche.', 'Doppi punti', null],
  ['Vinci un buono spesa da 20 €', 'Iscriviti al Club Marekiaro: ogni mese estraiamo un buono da 20 € tra gli iscritti.', 'Concorso', null],
];

// Foto dimostrative (licenza Unsplash: uso libero anche commerciale)
const SEED_IMAGES = {
  'Spigola di mare': 'https://images.unsplash.com/photo-1760559468026-4b41081f8f61?w=900&q=75&auto=format&fit=crop',
  'Gamberi rossi di Mazara': 'https://images.unsplash.com/photo-1548587468-971ebe4c8c3b?w=900&q=75&auto=format&fit=crop',
  'Polpo verace': 'https://images.unsplash.com/photo-1564492051408-8969bf1b8ffb?w=900&q=75&auto=format&fit=crop',
  'Alici fresche': 'https://images.unsplash.com/photo-1576437293196-fc3080b75964?w=900&q=75&auto=format&fit=crop',
  'Vongole veraci': 'https://images.unsplash.com/photo-1763575392558-7a83929678fd?w=900&q=75&auto=format&fit=crop',
  'Orata': 'https://images.unsplash.com/photo-1628169987089-0380f0437eb3?w=900&q=75&auto=format&fit=crop',
  'Calamari': 'https://images.unsplash.com/photo-1623910270365-9b45727235c4?w=900&q=75&auto=format&fit=crop',
  'Cozze': 'https://images.unsplash.com/photo-1761473463061-b519f9588311?w=900&q=75&auto=format&fit=crop',
  'Pesce spada': 'https://images.unsplash.com/photo-1594299197737-10a1a5573bc6?w=900&q=75&auto=format&fit=crop',
  'Salmone norvegese': 'https://images.unsplash.com/photo-1499125562588-29fb8a56b5d5?w=900&q=75&auto=format&fit=crop',
  'Seppie': 'https://images.unsplash.com/photo-1622228630227-10ea7eb888a3?w=900&q=75&auto=format&fit=crop',
  'Scampi': 'https://images.unsplash.com/photo-1754587488691-23e866cb8643?w=900&q=75&auto=format&fit=crop',
  'Box Frittura': 'https://images.unsplash.com/photo-1682264895449-f75b342cbab6?w=900&q=75&auto=format&fit=crop',
  'Box Crudo': 'https://images.unsplash.com/photo-1651323018466-b36b7df1d2b1?w=900&q=75&auto=format&fit=crop',
  'Box Zuppa di Mare': 'https://images.unsplash.com/photo-1571167366136-b57e07761625?w=900&q=75&auto=format&fit=crop',
  'Box Vigilia': 'https://images.unsplash.com/photo-1713804708016-e1f61ea2c0ca?w=900&q=75&auto=format&fit=crop',
};

const REWARDS = [
  ['Buono 5 €', 'Sconto di 5 € sulla prossima spesa', 100],
  ['Box Frittura omaggio', 'Una Box Frittura in regalo', 250],
  ['Buono 20 €', 'Sconto di 20 € sulla prossima spesa', 350],
  ['Box Crudo omaggio', 'Una Box Crudo in regalo', 450],
];

async function init() {
  await q(SCHEMA);
  // impostazioni: aggiunge solo quelle mancanti
  for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) {
    await q('INSERT INTO settings(key, value) VALUES($1, $2) ON CONFLICT (key) DO NOTHING', [k, JSON.stringify(v)]);
  }
  const { rows } = await q('SELECT COUNT(*)::int AS n FROM products');
  if (rows[0].n === 0) {
    let i = 0;
    for (const p of PRODUCTS) {
      await q(`INSERT INTO products(name, category, origin, kind, price, unit, description, cooking_tips, is_daily, sort)
               VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`, [...p, i++]);
    }
    i = 0;
    for (const b of BOXES) {
      await q(`INSERT INTO boxes(name, description, contents, price, serves, qty_available, featured, sort)
               VALUES($1,$2,$3,$4,$5,$6,$7,$8)`, [...b, i++]);
    }
    i = 0;
    for (const o of OFFERS) {
      await q('INSERT INTO offers(title, description, badge, valid_until, sort) VALUES($1,$2,$3,$4,$5)', [...o, i++]);
    }
    i = 0;
    for (const r of REWARDS) {
      await q('INSERT INTO rewards(name, description, points, sort) VALUES($1,$2,$3,$4)', [...r, i++]);
    }
    console.log('Dati dimostrativi inseriti.');
  }
  // foto dimostrative ai prodotti/box che non ne hanno una
  for (const [name, url] of Object.entries(SEED_IMAGES)) {
    for (const t of ['products', 'boxes']) {
      await q(`UPDATE ${t} SET image_url=$1 WHERE name=$2 AND image_id IS NULL AND (image_url IS NULL OR image_url LIKE 'https://images.unsplash.com/%')`, [url, name]);
    }
  }
}

async function getSetting(key) {
  const { rows } = await q('SELECT value FROM settings WHERE key=$1', [key]);
  return rows[0] ? rows[0].value : undefined;
}
async function setSetting(key, value) {
  await q('INSERT INTO settings(key, value) VALUES($1,$2) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value', [key, JSON.stringify(value)]);
}
async function allSettings() {
  const { rows } = await q('SELECT key, value FROM settings');
  const out = {};
  rows.forEach(r => { out[r.key] = r.value; });
  return out;
}

module.exports = { pool, q, init, getSetting, setSetting, allSettings };
