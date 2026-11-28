/* Pannello di gestione — Pescheria Marekiaro */
(() => {
  const { ICONS, api, esc, eur, date, dateTime, toast, token, modal, close, media, resizeImage, logo } = MK;
  const A = 'mk_admin';
  const $ = (s, el = document) => el.querySelector(s);
  const root = $('#root');
  const call = (path, opts = {}) => api('/api/admin' + path, { ...opts, auth: A }).catch(e => {
    if (e.status === 401) { token.set(A, null); renderLogin(); }
    throw e;
  });
  const safe = fn => async (...a) => { try { await fn(...a); } catch (e) { toast(e.message, true); } };

  const CATS = { pesce: 'Pesce', crostacei: 'Crostacei', molluschi: 'Molluschi', altro: 'Altro' };
  const KIND = { pescato: 'Pescato', allevato: 'Allevato', decongelato: 'Decongelato' };
  const UNITS = { kg: 'al kg', pz: 'al pezzo', etto: 'all’etto', vaschetta: 'a vaschetta', porzione: 'a porzione' };

  /* ---------------- Login ---------------- */
  function renderLogin() {
    root.innerHTML = `<div class="login-wrap"><div class="pane">
      <div style="margin-bottom:1rem">${logo('big')}</div>
      <h2>Area di gestione</h2>
      <form class="form" id="lf">
        <input name="password" type="password" placeholder="Password" required autocomplete="current-password">
        <button class="btn block">Entra</button>
      </form></div></div>`;
    $('#lf').onsubmit = safe(async e => {
      e.preventDefault();
      const r = await api('/api/admin/login', { method: 'POST', body: { password: e.target.password.value } });
      token.set(A, r.token); renderShell();
    });
  }

  /* ---------------- Shell ---------------- */
  const TABS = [
    ['home', '📊 Riepilogo'], ['cassa', '💳 Cassa punti'], ['pescato', '🐟 Pescato e prodotti'], ['box', '📦 Box'],
    ['offerte', '🏷️ Offerte'], ['clienti', '👥 Clienti'], ['premi', '🎁 Premi'], ['notifiche', '🔔 Notifiche'], ['impostazioni', '⚙️ Impostazioni'],
  ];
  let current = 'home';
  function renderShell() {
    root.innerHTML = `
      <header class="ad-top"><div class="container">${logo()}<div style="display:flex;gap:1rem;align-items:center"><a class="site" href="/" target="_blank">Vedi il sito ↗</a><button class="btn sm light" id="out">Esci</button></div></div></header>
      <nav class="tabsbar"><div class="container">${TABS.map(([k, l]) => `<button data-tab="${k}">${l}</button>`).join('')}</div></nav>
      <main class="container" id="view"></main>`;
    $('#out').onclick = () => { token.set(A, null); renderLogin(); };
    $('.tabsbar').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) go(b.dataset.tab); };
    go(location.hash.slice(1) || 'home');
  }
  function go(tab, arg) {
    if (!VIEWS[tab]) tab = 'home';
    current = tab;
    history.replaceState(null, '', '#' + tab);
    document.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    const btn = $(`[data-tab="${tab}"]`); if (btn) btn.scrollIntoView({ inline: 'center', block: 'nearest' });
    stopScanner();
    $('#view').innerHTML = '<div class="loader">Caricamento…</div>';
    VIEWS[tab](arg).catch(e => { $('#view').innerHTML = `<div class="pane empty">${esc(e.message)}</div>`; });
  }

  const sw = (name, checked, label, cls = '') => `<label class="sw ${cls}"><input type="checkbox" data-sw="${name}" ${checked ? 'checked' : ''}><i></i>${label}</label>`;

  /* ---------------- Form generico ---------------- */
  const FORMS = {
    products: {
      title: 'prodotto', fields: [
        ['name', 'Nome', 'text', true], ['category', 'Categoria', CATS], ['kind', 'Tipo', KIND], ['origin', 'Provenienza', 'text'],
        ['price', 'Prezzo (€)', 'number'], ['unit', 'Unità', UNITS], ['image_id', 'Foto', 'image'], ['image_url', 'Oppure link a una foto', 'text'],
        ['description', 'Descrizione', 'textarea'], ['cooking_tips', 'Come cucinarlo (consiglio)', 'textarea'],
        ['is_daily', 'Nel pescato di oggi', 'bool'], ['available', 'Disponibile', 'bool'], ['sort', 'Ordine', 'number'],
      ], defaults: { category: 'pesce', kind: 'pescato', unit: 'kg', available: true, is_daily: true, sort: 0 },
    },
    boxes: {
      title: 'box', fields: [
        ['name', 'Nome della box', 'text', true], ['price', 'Prezzo (€)', 'number'], ['serves', 'Per quante persone', 'text'],
        ['qty_available', 'Quantità disponibili (vuoto = illimitate)', 'number'], ['image_id', 'Foto', 'image'], ['image_url', 'Oppure link a una foto', 'text'],
        ['description', 'Descrizione', 'textarea'], ['contents', 'Contenuto (una voce per riga)', 'textarea'],
        ['online', 'Online sul sito', 'bool'], ['featured', 'In evidenza', 'bool'], ['sort', 'Ordine', 'number'],
      ], defaults: { online: true, featured: false, sort: 0 },
    },
    offers: {
      title: 'offerta', fields: [
        ['title', 'Titolo', 'text', true], ['badge', 'Etichetta (es. -20%, Novità)', 'text'], ['description', 'Descrizione', 'textarea'],
        ['valid_until', 'Valida fino al (vuoto = sempre)', 'date'], ['active', 'Attiva', 'bool'], ['sort', 'Ordine', 'number'],
      ], defaults: { active: true, sort: 0 },
    },
    rewards: {
      title: 'premio', fields: [
        ['name', 'Nome del premio', 'text', true], ['points', 'Punti necessari', 'number', true], ['description', 'Descrizione', 'text'],
        ['active', 'Attivo', 'bool'], ['sort', 'Ordine', 'number'],
      ], defaults: { active: true, sort: 0 },
    },
  };

  function editForm(entity, item, onSaved) {
    const F = FORMS[entity];
    const v = item ? { ...item } : { ...F.defaults };
    const field = ([k, label, type, req]) => {
      const val = v[k] == null ? '' : v[k];
      if (type === 'bool') return `<label class="check"><input type="checkbox" name="${k}" ${val ? 'checked' : ''}> ${label}</label>`;
      if (type === 'textarea') return `<label>${label}<textarea name="${k}">${esc(val)}</textarea></label>`;
      if (type === 'image') return `<div class="img-pick"><div class="th" id="imgTh">${media({ image_id: val, image_url: v.image_url, name: v.name }, '')}</div><div><input type="hidden" name="${k}" value="${esc(val)}"><label class="btn sm ghost" style="display:inline-flex">📷 ${val ? 'Cambia foto' : 'Carica foto'}<input type="file" accept="image/*" id="imgIn" hidden></label>${val ? ' <button type="button" class="btn sm" style="background:none;color:var(--red)" id="imgDel">Rimuovi</button>' : ''}</div></div>`;
      if (typeof type === 'object') return `<label>${label}<select name="${k}">${Object.entries(type).map(([o, l]) => `<option value="${o}" ${val === o ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`;
      return `<label>${label}<input name="${k}" type="${type}" ${type === 'number' ? 'step="any" inputmode="decimal"' : ''} value="${esc(type === 'date' ? String(val).slice(0, 10) : val)}" ${req ? 'required' : ''}></label>`;
    };
    const sheet = modal(`<h2>${item ? 'Modifica' : 'Nuovo/a'} ${F.title}</h2>
      <form class="form" id="ef">${F.fields.map(field).join('')}
        <div style="display:flex;gap:.6rem;justify-content:space-between;margin-top:.4rem">
          ${item ? '<button type="button" class="btn danger sm" id="delBtn">Elimina</button>' : '<span></span>'}
          <button class="btn">Salva</button>
        </div></form>`);
    const imgIn = $('#imgIn', sheet);
    if (imgIn) imgIn.onchange = safe(async () => {
      const f = imgIn.files[0]; if (!f) return;
      $('#imgTh', sheet).innerHTML = '<div class="loader" style="padding:1rem;font-size:.8rem">…</div>';
      const dataUrl = await resizeImage(f);
      const r = await call('/images', { method: 'POST', body: { dataUrl } });
      sheet.querySelector('[name=image_id]').value = r.id;
      $('#imgTh', sheet).innerHTML = `<img src="${r.url}" alt="">`;
    });
    const imgDel = $('#imgDel', sheet);
    if (imgDel) imgDel.onclick = () => { sheet.querySelector('[name=image_id]').value = ''; $('#imgTh', sheet).innerHTML = media(null); imgDel.remove(); };
    $('#ef', sheet).onsubmit = safe(async e => {
      e.preventDefault();
      const f = e.target, body = {};
      F.fields.forEach(([k, , type]) => {
        const el = f.elements[k];
        if (type === 'bool') body[k] = el.checked;
        else if (type === 'number' || type === 'image') body[k] = el.value === '' ? null : Number(String(el.value).replace(',', '.'));
        else body[k] = el.value === '' ? null : el.value;
      });
      if (item) await call(`/e/${entity}/${item.id}`, { method: 'PUT', body });
      else await call(`/e/${entity}`, { method: 'POST', body });
      close(); toast('Salvato ✓'); onSaved && onSaved();
    });
    const del = $('#delBtn', sheet);
    if (del) del.onclick = safe(async () => {
      if (!confirm('Eliminare definitivamente?')) return;
      await call(`/e/${entity}/${item.id}`, { method: 'DELETE' });
      close(); toast('Eliminato'); onSaved && onSaved();
    });
  }

  /* toggle e modifiche rapide nelle liste */
  function bindQuick(container, entity, items, reload) {
    container.addEventListener('change', safe(async e => {
      const row = e.target.closest('[data-id]'); if (!row) return;
      const id = row.dataset.id;
      if (e.target.dataset.sw) {
        await call(`/e/${entity}/${id}`, { method: 'PUT', body: { [e.target.dataset.sw]: e.target.checked } });
        toast('Aggiornato ✓');
      } else if (e.target.dataset.field) {
        const val = e.target.value === '' ? null : Number(String(e.target.value).replace(',', '.'));
        await call(`/e/${entity}/${id}`, { method: 'PUT', body: { [e.target.dataset.field]: val } });
        toast('Aggiornato ✓');
      }
    }));
    container.addEventListener('click', e => {
      const b = e.target.closest('[data-edit]'); if (!b) return;
      editForm(entity, items.find(x => x.id == b.dataset.edit), reload);
    });
  }

  /* ---------------- Viste ---------------- */
  const VIEWS = {};

  VIEWS.home = async () => {
    const s = await call('/stats');
    $('#view').innerHTML = `
      <div class="stats">
        <div class="stat"><b>${s.customers}</b><span>Iscritti al Club</span></div>
        <div class="stat"><b>${s.new30}</b><span>Nuovi negli ultimi 30 giorni</span></div>
        <div class="stat"><b>${s.active30}</b><span>Clienti attivi (30 gg)</span></div>
        <div class="stat"><b>${eur(s.spend30) || '€ 0'}</b><span>Spesa registrata (30 gg)</span></div>
        <div class="stat"><b>${s.push_subs}</b><span>Telefoni con notifiche</span></div>
        <div class="stat"><b>${s.points_redeemed}</b><span>Punti riscattati</span></div>
      </div>
      <div class="grid2">
        <div class="pane">
          <h2>Azioni rapide</h2>
          <div style="display:grid;gap:.6rem">
            <button class="btn" data-go="cassa">💳 Carica punti a un cliente</button>
            <button class="btn gold" data-go="pescato">🐟 Aggiorna il pescato di oggi (${s.daily} prodotti)</button>
            <button class="btn ghost" data-go="notifiche">🔔 Invia una notifica ai clienti</button>
            <button class="btn ghost" data-go="box">📦 Gestisci le box (${s.boxes_online} online)</button>
          </div>
        </div>
        <div class="pane">
          <h2>Cosa amano i tuoi clienti</h2>
          ${s.prefs.length ? s.prefs.map(p => `<div class="row"><div class="main">${esc(p.p)}</div><b>${p.n}</b></div>`).join('') : '<p class="muted">Le preferenze appariranno quando i clienti si iscrivono.</p>'}
        </div>
      </div>
      <div class="pane"><h2>Ultimi movimenti</h2>
        ${s.recent.map(r => `<div class="row"><div class="main"><b>${esc(r.name)}</b><span class="small muted">${esc(r.reason || '')} · ${dateTime(r.created_at)}</span></div><b style="color:${r.delta > 0 ? 'var(--sea)' : 'var(--red)'}">${r.delta > 0 ? '+' : ''}${r.delta}</b></div>`).join('') || '<p class="muted">Nessun movimento ancora.</p>'}
      </div>`;
    $('#view').onclick = e => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go); };
  };

  /* ---- Cassa punti ---- */
  let scanner = null;
  function stopScanner() {
    if (scanner) { try { scanner.stop().catch(() => { }); } catch { } scanner = null; }
  }
  VIEWS.cassa = async (customerId) => {
    if (customerId) return cassaCustomer(customerId);
    $('#view').innerHTML = `
      <div class="pane center">
        <h2>Cassa punti</h2>
        <p class="muted">Scansiona il QR della tessera del cliente oppure cercalo per nome o telefono.</p>
        <button class="btn gold" id="scan" style="font-size:1.1rem;padding:1em 1.8em">📷 Scansiona tessera</button>
        <div id="reader" style="margin-top:1rem"></div>
      </div>
      <div class="pane">
        <div class="toolbar"><input class="search" id="q" placeholder="Cerca nome, telefono o codice MK-…" autocomplete="off"><button class="btn ghost" id="newC">+ Iscrivi cliente</button></div>
        <div id="res"></div>
      </div>`;
    $('#scan').onclick = startScan;
    let t;
    $('#q').oninput = () => { clearTimeout(t); t = setTimeout(search, 250); };
    $('#q').focus();
    $('#newC').onclick = newCustomer;
    async function search() {
      const q = $('#q').value.trim();
      if (!q) { $('#res').innerHTML = ''; return; }
      const list = await call('/customers?q=' + encodeURIComponent(q));
      $('#res').innerHTML = list.map(c => `<div class="row" data-c="${c.id}" style="cursor:pointer"><div class="main"><b>${esc(c.name)}</b><span class="small muted">${esc(c.phone)} · ${esc(c.card_code)}</span></div><b style="color:var(--gold)">${c.points} pt</b></div>`).join('') || '<p class="muted">Nessun cliente trovato.</p>';
    }
    $('#res').onclick = e => { const r = e.target.closest('[data-c]'); if (r) cassaCustomer(r.dataset.c); };
  };

  async function startScan() {
    if (typeof Html5Qrcode === 'undefined') return toast('Scanner non disponibile: controlla la connessione', true);
    stopScanner();
    $('#scan').classList.add('hidden');
    scanner = new Html5Qrcode('reader');
    let done = false;
    try {
      await scanner.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 230, height: 230 } }, safe(async text => {
        if (done) return; done = true;
        stopScanner();
        if (navigator.vibrate) navigator.vibrate(80);
        const r = await call('/customers/by-card/' + encodeURIComponent(text.trim()));
        cassaCustomer(r.id);
      }), () => { });
    } catch (e) {
      $('#scan').classList.remove('hidden');
      toast('Impossibile aprire la fotocamera. Consenti l’accesso alla fotocamera.', true);
    }
  }

  function newCustomer() {
    const sheet = modal(`<h2>Iscrivi un cliente al banco</h2>
      <form class="form" id="nf">
        <label>Nome e cognome<input name="name" required></label>
        <label>Telefono<input name="phone" type="tel" required></label>
        <label>PIN di 4 cifre (il cliente lo usa per accedere)<input name="pin" class="pin" inputmode="numeric" maxlength="4" pattern="\\d{4}" required></label>
        <label>Compleanno<input name="birthday" type="date"></label>
        <label class="check"><input type="checkbox" name="marketing" checked> Il cliente vuole ricevere offerte</label>
        <label class="check"><input type="checkbox" name="privacy" required> Il cliente ha letto e accettato l’informativa privacy</label>
        <button class="btn block">Crea tessera</button>
      </form>`);
    $('#nf', sheet).onsubmit = safe(async e => {
      e.preventDefault();
      const f = e.target;
      const r = await api('/api/club/register', { method: 'POST', body: { name: f.elements.name.value, phone: f.elements.phone.value, pin: f.elements.pin.value, birthday: f.elements.birthday.value, marketing: f.elements.marketing.checked, privacy: f.elements.privacy.checked } });
      close(); toast('Tessera creata: ' + r.customer.card_code);
      cassaCustomer(r.customer.id);
    });
  }

  async function cassaCustomer(id) {
    stopScanner();
    const [d, rewards, settings] = await Promise.all([call('/customers/' + id), call('/e/rewards'), call('/settings')]);
    const c = d.customer;
    const ppe = Number(settings.points_per_euro) || 1;
    let amount = '', mult = 1;
    $('#view').innerHTML = `
      <div class="grid2">
        <div>
          <div class="cassa-cust">
            <div class="small" style="opacity:.8">${esc(c.card_code)} · ${esc(c.phone)}</div>
            <h2>${esc(c.name)}</h2>
            <div class="pts" id="pts">${c.points} <small style="font-size:1rem;color:var(--cream)">punti</small></div>
            ${(c.prefs || []).map(p => `<span class="tagp">${esc(p)}</span>`).join('')}
          </div>
          <div class="pane" style="margin-top:1rem">
            <h3>Importo della spesa</h3>
            <input class="amount" id="amt" value="" placeholder="€ 0" inputmode="decimal">
            <div class="keypad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, ',', 0, '⌫'].map(k => `<button data-k="${k}">${k}</button>`).join('')}</div>
            <label class="sw gold" style="margin-bottom:.8rem"><input type="checkbox" id="dbl"><i></i>Doppi punti (promo)</label>
            <button class="btn block gold" id="add" style="font-size:1.1rem">Carica <span id="prev">0</span> punti</button>
          </div>
        </div>
        <div>
          <div class="pane">
            <h3>Premi</h3>
            <div id="rw"></div>
          </div>
          <div class="pane">
            <h3>Correzione manuale</h3>
            <div style="display:flex;gap:.5rem"><input class="search" id="manual" type="number" placeholder="es. 10 oppure -10" style="min-width:0"><button class="btn sm" id="manBtn">Applica</button></div>
          </div>
          <div class="pane">
            <h3>Ultimi movimenti</h3>
            <div id="log"></div>
          </div>
          <button class="btn ghost block" id="other">← Altro cliente</button>
        </div>
      </div>`;
    let points = c.points;
    const renderRw = () => {
      $('#rw').innerHTML = rewards.filter(r => r.active).map(r => `<button class="rw-btn" data-r="${r.id}" ${points < r.points ? 'disabled' : ''}><span>${esc(r.name)}</span><b>${r.points} pt</b></button>`).join('') || '<p class="muted">Nessun premio configurato.</p>';
      $('#pts').firstChild.textContent = points + ' ';
    };
    const renderLog = log => { $('#log').innerHTML = log.slice(0, 8).map(l => `<div class="row"><div class="main"><span class="small">${esc(l.reason || '')}</span><span class="small muted" style="display:block">${dateTime(l.created_at)}</span></div><b style="color:${l.delta > 0 ? 'var(--sea)' : 'var(--red)'}">${l.delta > 0 ? '+' : ''}${l.delta}</b></div>`).join('') || '<p class="muted">Nessun movimento.</p>'; };
    renderRw(); renderLog(d.log);
    const upd = () => {
      const n = Number(String(amount).replace(',', '.')) || 0;
      $('#amt').value = amount ? '€ ' + amount : '';
      $('#prev').textContent = Math.floor(n * ppe * mult);
    };
    $('.keypad').onclick = e => {
      const k = e.target.closest('[data-k]'); if (!k) return;
      const v = k.dataset.k;
      if (v === '⌫') amount = amount.slice(0, -1);
      else if (v === ',') { if (!amount.includes(',')) amount = (amount || '0') + ','; }
      else if (!(amount.includes(',') && amount.split(',')[1].length >= 2)) amount += v;
      upd();
    };
    $('#amt').oninput = e => { amount = e.target.value.replace(/[^\d,\.]/g, '').replace('.', ','); upd(); };
    $('#dbl').onchange = e => { mult = e.target.checked ? 2 : 1; upd(); };
    $('#add').onclick = safe(async () => {
      if (!amount) return toast('Inserisci l’importo della spesa', true);
      const r = await call(`/customers/${id}/points`, { method: 'POST', body: { amount: amount.replace(',', '.'), multiplier: mult } });
      points = r.points; amount = ''; upd(); renderRw();
      toast(`+${r.added} punti caricati a ${c.name.split(' ')[0]} ✓`);
      renderLog((await call('/customers/' + id)).log);
    });
    $('#rw').onclick = safe(async e => {
      const b = e.target.closest('[data-r]'); if (!b || b.disabled) return;
      const rw = rewards.find(r => r.id == b.dataset.r);
      if (!confirm(`Consegnare "${rw.name}" a ${c.name}? Verranno scalati ${rw.points} punti.`)) return;
      const r = await call(`/customers/${id}/redeem`, { method: 'POST', body: { reward_id: rw.id } });
      points = r.points; renderRw(); toast('🎁 Premio consegnato');
      renderLog((await call('/customers/' + id)).log);
    });
    $('#manBtn').onclick = safe(async () => {
      const p = parseInt($('#manual').value, 10); if (!p) return;
      const r = await call(`/customers/${id}/points`, { method: 'POST', body: { points: p, reason: p > 0 ? 'Correzione: punti aggiunti' : 'Correzione: punti tolti' } });
      points = r.points; $('#manual').value = ''; renderRw(); toast('Punti aggiornati');
      renderLog((await call('/customers/' + id)).log);
    });
    $('#other').onclick = () => go('cassa');
  }

  /* ---- Pescato e prodotti ---- */
  VIEWS.pescato = async () => {
    const items = await call('/e/products');
    const daily = items.filter(p => p.is_daily);
    $('#view').innerHTML = `
      <div class="pane">
        <div class="toolbar">
          <div><h2 style="margin:0">Pescato e prodotti</h2><p class="muted small" style="margin:0">Accendi “Oggi” per mettere un prodotto nel pescato del giorno. Il prezzo si salva da solo.</p></div>
          <div style="display:flex;gap:.5rem;flex-wrap:wrap"><button class="btn gold" id="notify">📣 Avvisa i clienti</button><button class="btn" id="add">+ Nuovo prodotto</button></div>
        </div>
        <input class="search" id="q" placeholder="Cerca prodotto…" style="width:100%;margin-bottom:.6rem">
        <div id="list"></div>
      </div>`;
    const render = () => {
      const q = $('#q').value.toLowerCase();
      $('#list').innerHTML = items.filter(p => !q || p.name.toLowerCase().includes(q)).map(p => `
        <div class="row" data-id="${p.id}">
          <div class="th">${media(p, p.name)}</div>
          <div class="main"><b>${esc(p.name)}</b><span class="small muted">${esc(CATS[p.category] || '')} · ${esc(KIND[p.kind] || '')}${p.origin ? ' · ' + esc(p.origin) : ''}</span></div>
          <div class="acts">
            <input class="price-in" data-field="price" value="${p.price == null ? '' : Number(p.price)}" inputmode="decimal" title="Prezzo €/${esc(p.unit)}">
            ${sw('is_daily', p.is_daily, 'Oggi', 'gold')}
            ${sw('available', p.available, 'Disponibile')}
            <button class="btn sm ghost" data-edit="${p.id}">Modifica</button>
          </div>
        </div>`).join('') || '<p class="muted">Nessun prodotto.</p>';
    };
    render();
    $('#q').oninput = render;
    bindQuick($('#list'), 'products', items, () => go('pescato'));
    $('#list').addEventListener('change', e => {
      const row = e.target.closest('[data-id]'); if (!row) return;
      const p = items.find(x => x.id == row.dataset.id);
      if (e.target.dataset.sw) p[e.target.dataset.sw] = e.target.checked;
      if (e.target.dataset.field) p[e.target.dataset.field] = e.target.value;
    });
    $('#add').onclick = () => editForm('products', null, () => go('pescato'));
    $('#notify').onclick = () => {
      const names = items.filter(p => p.is_daily && p.available).map(p => p.name);
      go('notifiche', {
        title: '🐟 È arrivato il pescato di oggi!',
        body: names.length ? `Sul banco: ${names.slice(0, 5).join(', ')}${names.length > 5 ? '…' : ''}. Prenota su WhatsApp!` : 'Scopri cosa è arrivato stamattina.',
        url: '/#pescato',
      });
    };
  };

  /* ---- Box ---- */
  VIEWS.box = async () => {
    const items = await call('/e/boxes');
    $('#view').innerHTML = `
      <div class="pane">
        <div class="toolbar"><div><h2 style="margin:0">Box di mare</h2><p class="muted small" style="margin:0">Metti online o offline una box con un tocco, senza cancellarla.</p></div><button class="btn" id="add">+ Nuova box</button></div>
        <div id="list">${items.map(b => `
          <div class="row" data-id="${b.id}">
            <div class="th">${media(b, b.name)}</div>
            <div class="main"><b>${esc(b.name)}</b><span class="small muted">${eur(b.price)}${b.serves ? ' · ' + esc(b.serves) : ''}</span></div>
            <div class="acts">
              <input class="price-in" data-field="qty_available" value="${b.qty_available == null ? '' : b.qty_available}" placeholder="∞" inputmode="numeric" title="Quantità disponibili" style="width:60px">
              ${sw('online', b.online, 'Online')}
              ${sw('featured', b.featured, 'Evidenza', 'gold')}
              <button class="btn sm ghost" data-edit="${b.id}">Modifica</button>
            </div>
          </div>`).join('') || '<p class="muted">Nessuna box. Creane una!</p>'}</div>
      </div>`;
    bindQuick($('#list'), 'boxes', items, () => go('box'));
    $('#add').onclick = () => editForm('boxes', null, () => go('box'));
  };

  /* ---- Offerte ---- */
  VIEWS.offerte = async () => {
    const items = await call('/e/offers');
    $('#view').innerHTML = `
      <div class="pane">
        <div class="toolbar"><h2 style="margin:0">Offerte e promozioni</h2><button class="btn" id="add">+ Nuova offerta</button></div>
        <div id="list">${items.map(o => `
          <div class="row" data-id="${o.id}">
            <div class="main"><b>${o.badge ? `<span class="tagp">${esc(o.badge)}</span> ` : ''}${esc(o.title)}</b><span class="small muted">${o.valid_until ? 'Fino al ' + date(o.valid_until) : 'Senza scadenza'}</span></div>
            <div class="acts">${sw('active', o.active, 'Attiva')}<button class="btn sm ghost" data-edit="${o.id}">Modifica</button></div>
          </div>`).join('') || '<p class="muted">Nessuna offerta.</p>'}</div>
      </div>`;
    bindQuick($('#list'), 'offers', items, () => go('offerte'));
    $('#add').onclick = () => editForm('offers', null, () => go('offerte'));
  };

  /* ---- Premi ---- */
  VIEWS.premi = async () => {
    const [items, s] = await Promise.all([call('/e/rewards'), call('/settings')]);
    $('#view').innerHTML = `
      <div class="pane">
        <h2>Regole punti</h2>
        <form class="form" id="rules">
          <div class="row2"><label>Punti per ogni € speso<input name="points_per_euro" type="number" step="any" value="${esc(s.points_per_euro)}"></label>
          <label>Punti di benvenuto<input name="welcome_bonus" type="number" value="${esc(s.welcome_bonus)}"></label></div>
          <label>Punti regalo per il compleanno<input name="birthday_bonus" type="number" value="${esc(s.birthday_bonus)}"></label>
          <button class="btn">Salva regole</button>
        </form>
      </div>
      <div class="pane">
        <div class="toolbar"><h2 style="margin:0">Premi</h2><button class="btn" id="add">+ Nuovo premio</button></div>
        <div id="list">${items.map(r => `
          <div class="row" data-id="${r.id}">
            <div class="main"><b>${esc(r.name)}</b><span class="small muted">${esc(r.description || '')}</span></div>
            <div class="acts"><b style="color:var(--gold)">${r.points} pt</b>${sw('active', r.active, 'Attivo')}<button class="btn sm ghost" data-edit="${r.id}">Modifica</button></div>
          </div>`).join('')}</div>
      </div>`;
    $('#rules').onsubmit = safe(async e => {
      e.preventDefault();
      const f = e.target;
      await call('/settings', { method: 'PUT', body: { points_per_euro: Number(f.elements.points_per_euro.value) || 1, welcome_bonus: parseInt(f.elements.welcome_bonus.value, 10) || 0, birthday_bonus: parseInt(f.elements.birthday_bonus.value, 10) || 0 } });
      toast('Regole salvate ✓');
    });
    bindQuick($('#list'), 'rewards', items, () => go('premi'));
    $('#add').onclick = () => editForm('rewards', null, () => go('premi'));
  };

  /* ---- Clienti ---- */
  VIEWS.clienti = async () => {
    $('#view').innerHTML = `
      <div class="pane">
        <div class="toolbar"><input class="search" id="q" placeholder="Cerca nome, telefono o codice tessera…"><a class="btn ghost" href="/api/admin/customers.csv?t=${encodeURIComponent(token.get(A))}">⬇️ Esporta Excel (CSV)</a></div>
        <div style="overflow-x:auto"><table class="list"><thead><tr><th>Cliente</th><th>Telefono</th><th>Punti</th><th>Ultima visita</th></tr></thead><tbody id="tb"></tbody></table></div>
      </div>`;
    const load = async () => {
      const list = await call('/customers?q=' + encodeURIComponent($('#q').value.trim()));
      $('#tb').innerHTML = list.map(c => `<tr data-c="${c.id}"><td><b>${esc(c.name)}</b><div class="small muted">${esc(c.card_code)}</div></td><td>${esc(c.phone)}</td><td><b style="color:var(--gold)">${c.points}</b></td><td class="small">${c.last_visit ? date(c.last_visit) : '—'}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">Nessun cliente.</td></tr>';
    };
    let t; $('#q').oninput = () => { clearTimeout(t); t = setTimeout(safe(load), 250); };
    $('#tb').onclick = e => { const r = e.target.closest('[data-c]'); if (r) customerDetail(r.dataset.c, load); };
    await load();
  };

  async function customerDetail(id, reload) {
    const { customer: c, log } = await call('/customers/' + id);
    const sheet = modal(`<h2>${esc(c.name)}</h2>
      <p class="muted small">${esc(c.card_code)} · iscritto il ${date(c.created_at)} · ${c.marketing ? '✅ consenso offerte' : '❌ niente offerte'}</p>
      <div style="font-family:var(--serif);font-size:2rem;color:var(--gold)">${c.points} punti</div>
      <div style="margin:.4rem 0 1rem">${(c.prefs || []).map(p => `<span class="tagp">${esc(p)}</span>`).join('')}</div>
      <form class="form" id="cf">
        <label>Nome<input name="name" value="${esc(c.name)}"></label>
        <div class="row2"><label>Email<input name="email" type="email" value="${esc(c.email || '')}"></label><label>Compleanno<input name="birthday" type="date" value="${esc(c.birthday || '')}"></label></div>
        <label>Note (visibili solo a te)<textarea name="notes" placeholder="es. preferisce le alici pulite, ritira il sabato">${esc(c.notes || '')}</textarea></label>
        <button class="btn ghost">Salva</button>
      </form>
      <div style="display:flex;gap:.5rem;flex-wrap:wrap;margin:1rem 0">
        <button class="btn" id="toCassa">💳 Apri in cassa</button>
        <a class="btn wa" target="_blank" rel="noopener" href="https://wa.me/39${esc(c.phone)}">${ICONS.wa} WhatsApp</a>
        <button class="btn ghost" id="pin">Reimposta PIN</button>
        <button class="btn" style="background:none;color:var(--red)" id="del">Elimina</button>
      </div>
      <h3>Movimenti</h3>
      ${log.map(l => `<div class="row"><div class="main"><span class="small">${esc(l.reason || '')}</span><span class="small muted" style="display:block">${dateTime(l.created_at)}</span></div><b style="color:${l.delta > 0 ? 'var(--sea)' : 'var(--red)'}">${l.delta > 0 ? '+' : ''}${l.delta}</b></div>`).join('') || '<p class="muted">Nessun movimento.</p>'}`);
    $('#cf', sheet).onsubmit = safe(async e => {
      e.preventDefault(); const f = e.target;
      await call('/customers/' + id, { method: 'PUT', body: { name: f.elements.name.value, email: f.elements.email.value, birthday: f.elements.birthday.value, notes: f.elements.notes.value } });
      toast('Salvato ✓'); reload && reload();
    });
    $('#toCassa', sheet).onclick = () => { close(); go('cassa', id); };
    $('#pin', sheet).onclick = safe(async () => {
      const pin = prompt('Nuovo PIN di 4 cifre per ' + c.name); if (!pin) return;
      await call(`/customers/${id}/pin`, { method: 'POST', body: { pin } }); toast('PIN aggiornato ✓');
    });
    $('#del', sheet).onclick = safe(async () => {
      if (!confirm(`Eliminare definitivamente ${c.name} e tutti i suoi punti?`)) return;
      await call('/customers/' + id, { method: 'DELETE' }); close(); toast('Cliente eliminato'); reload && reload();
    });
  }

  /* ---- Notifiche ---- */
  VIEWS.notifiche = async (prefill) => {
    const d = await call('/campaigns');
    const p = prefill || {};
    const templates = [
      ['🐟 Pescato del giorno', '🐟 È arrivato il pescato di oggi!', 'Freschissimo, appena sbarcato. Prenota su WhatsApp e passa a ritirarlo.', '/#pescato'],
      ['📦 Box della settimana', '📦 Nuova Box della settimana', 'Abbiamo preparato una nuova box di mare. Scoprila e prenotala!', '/#box'],
      ['⚡ Offerta flash', '⚡ Offerta flash solo oggi', 'Solo per oggi un’offerta speciale al banco. Ti aspettiamo!', '/#offerte'],
      ['⭐ Doppi punti', '⭐ Oggi doppi punti Club', 'Solo oggi ogni euro vale doppio sulla tua tessera Marekiaro.', '/club'],
    ];
    $('#view').innerHTML = `
      <div class="stats">
        <div class="stat"><b>${d.subs.all}</b><span>Telefoni con notifiche attive</span></div>
        <div class="stat"><b>${d.subs.club}</b><span>di cui iscritti al Club</span></div>
      </div>
      <div class="grid2">
        <div class="pane">
          <h2>Invia una notifica</h2>
          <div style="display:flex;gap:.4rem;flex-wrap:wrap;margin-bottom:1rem">${templates.map((t, i) => `<button class="chip" data-t="${i}">${t[0]}</button>`).join('')}</div>
          <form class="form" id="nf">
            <label>Titolo<input name="title" required maxlength="60" value="${esc(p.title || '')}"></label>
            <label>Messaggio<textarea name="body" required maxlength="180">${esc(p.body || '')}</textarea></label>
            <div class="row2">
              <label>Al tocco apre<select name="url">
                ${[['/#pescato', 'Pescato del giorno'], ['/#box', 'Box'], ['/#offerte', 'Offerte'], ['/club', 'Tessera punti'], ['/', 'Home']].map(([v, l]) => `<option value="${v}" ${p.url === v ? 'selected' : ''}>${l}</option>`).join('')}
              </select></label>
              <label>A chi<select name="audience">
                <option value="all">Tutti</option><option value="club">Solo iscritti al Club</option>
                ${d.prefs.map(x => `<option value="pref:${esc(x)}">Chi ama: ${esc(x)}</option>`).join('')}
              </select></label>
            </div>
            <button class="btn gold block">🔔 Invia ora</button>
          </form>
        </div>
        <div class="pane">
          <h2>Inviate</h2>
          ${d.campaigns.map(c => `<div class="row"><div class="main"><b>${esc(c.title)}</b><span class="small muted">${esc(c.body)}</span><span class="small muted" style="display:block">${dateTime(c.created_at)} · ${esc(c.audience)}</span></div><b>${c.sent}</b></div>`).join('') || '<p class="muted">Nessuna notifica inviata.</p>'}
        </div>
      </div>`;
    $('#view').querySelectorAll('[data-t]').forEach(b => b.onclick = () => {
      const t = templates[b.dataset.t], f = $('#nf');
      f.elements.title.value = t[1]; f.elements.body.value = t[2]; f.elements.url.value = t[3];
    });
    $('#nf').onsubmit = safe(async e => {
      e.preventDefault(); const f = e.target;
      if (!confirm('Inviare la notifica adesso?')) return;
      const r = await call('/push', { method: 'POST', body: { title: f.elements.title.value, body: f.elements.body.value, url: f.elements.url.value, audience: f.elements.audience.value } });
      toast(`Notifica inviata a ${r.sent} telefoni ✓`);
      go('notifiche');
    });
  };

  /* ---- Impostazioni ---- */
  VIEWS.impostazioni = async () => {
    const s = await call('/settings');
    const F = [['shop_name', 'Nome attività'], ['owner', 'Titolare'], ['tagline', 'Slogan'], ['years', 'Anni di attività'],
      ['phone', 'Telefono fisso'], ['whatsapp', 'Numero WhatsApp (con 39 davanti)'], ['address', 'Indirizzo'], ['maps_query', 'Ricerca su Google Maps'],
      ['instagram', 'Link Instagram'], ['facebook', 'Link Facebook']];
    $('#view').innerHTML = `
      <form class="form" id="sf">
        <div class="pane">
          <h2>Messaggi sul sito</h2>
          <label>Avviso in cima al sito (vuoto = nascosto)<input name="announcement" value="${esc(s.announcement || '')}"></label>
          <label>Frase del pescato del giorno<textarea name="daily_note">${esc(s.daily_note || '')}</textarea></label>
        </div>
        <div class="pane">
          <h2>Orari</h2>
          ${(s.hours || []).map((h, i) => `<label>${esc(h.day)}<input data-h="${i}" value="${esc(h.value)}"></label>`).join('')}
        </div>
        <div class="pane">
          <h2>Dati della pescheria</h2>
          ${F.map(([k, l]) => `<label>${l}<input name="${k}" value="${esc(s[k] || '')}"></label>`).join('')}
        </div>
        <button class="btn block">Salva impostazioni</button>
      </form>`;
    $('#sf').onsubmit = safe(async e => {
      e.preventDefault();
      const f = e.target, body = { announcement: f.elements.announcement.value, daily_note: f.elements.daily_note.value };
      F.forEach(([k]) => { body[k] = f.elements[k].value; });
      body.hours = (s.hours || []).map((h, i) => ({ day: h.day, value: f.querySelector(`[data-h="${i}"]`).value }));
      await call('/settings', { method: 'PUT', body });
      toast('Impostazioni salvate ✓');
    });
  };

  /* avvio */
  if (token.get(A)) renderShell(); else renderLogin();
})();
