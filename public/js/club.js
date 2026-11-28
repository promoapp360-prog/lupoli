/* Club Marekiaro — area cliente */
(async () => {
  const { ICONS, FISH, api, esc, eur, dateTime, toast, token, waLink, enablePush, pushActive, logo } = MK;
  const $ = s => document.querySelector(s);
  const app = $('#app');
  $('#logo').innerHTML = logo();
  MK.initPWA();

  let pub;
  try { pub = await api('/api/public'); } catch { app.innerHTML = '<div class="panel empty">Connessione assente. Riprova tra poco.</div>'; return; }
  const S = pub.settings;

  const prefBoxes = (sel = []) => `<div class="pref-grid">${pub.prefs.map(p =>
    `<label><input type="checkbox" name="prefs" value="${esc(p)}" ${sel.includes(p) ? 'checked' : ''}><span>${esc(p)}</span></label>`).join('')}</div>`;

  /* ---------- Accesso / iscrizione ---------- */
  function renderAuth(tab = 'join') {
    app.innerHTML = `
      <div class="intro">
        <h1>Club Marekiaro</h1>
        <p>La tessera punti della tua pescheria, sempre nel telefono. <b>${S.welcome_bonus || 0} punti</b> in regalo subito.</p>
      </div>
      <div class="panel">
        <div class="tabs"><button data-t="join" class="${tab === 'join' ? 'on' : ''}">Iscriviti</button><button data-t="login" class="${tab === 'login' ? 'on' : ''}">Ho già la tessera</button></div>
        <div id="authBody"></div>
      </div>`;
    app.querySelector('.tabs').onclick = e => { const b = e.target.closest('[data-t]'); if (b) renderAuth(b.dataset.t); };
    const body = $('#authBody');
    if (tab === 'login') {
      body.innerHTML = `<form class="form" id="f">
        <label>Numero di telefono<input name="phone" type="tel" inputmode="tel" autocomplete="tel" required placeholder="333 1234567"></label>
        <label>PIN (4 cifre)<input name="pin" class="pin" type="password" inputmode="numeric" maxlength="4" pattern="\\d{4}" required autocomplete="current-password"></label>
        <button class="btn block">Accedi alla tessera</button>
        <p class="small muted center">PIN dimenticato? Chiedi in pescheria: te lo reimpostiamo in un attimo.</p>
      </form>`;
      $('#f').onsubmit = async e => {
        e.preventDefault();
        const fd = Object.fromEntries(new FormData(e.target));
        try {
          const r = await api('/api/club/login', { method: 'POST', body: fd });
          token.set('mk_customer', r.token); renderCard();
        } catch (err) { toast(err.message, true); }
      };
    } else {
      body.innerHTML = `<form class="form" id="f">
        <label>Nome e cognome<input name="name" required autocomplete="name" placeholder="Mario Rossi"></label>
        <label>Numero di telefono<input name="phone" type="tel" inputmode="tel" autocomplete="tel" required placeholder="333 1234567"></label>
        <label>Scegli un PIN di 4 cifre<input name="pin" class="pin" type="password" inputmode="numeric" maxlength="4" pattern="\\d{4}" required autocomplete="new-password"></label>
        <div class="row2">
          <label>Compleanno <span class="small muted">(regalo 🎂)</span><input name="birthday" type="date"></label>
          <label>Email <span class="small muted">(facoltativa)</span><input name="email" type="email" autocomplete="email"></label>
        </div>
        <div><div style="font-weight:500;font-size:.92rem;color:var(--teal-dark);margin-bottom:.4rem">Cosa ti piace? Ti avvisiamo quando arriva</div>${prefBoxes()}</div>
        <label class="check"><input type="checkbox" name="marketing" checked> Voglio ricevere offerte e novità della pescheria</label>
        <label class="check"><input type="checkbox" name="privacy" required> Ho letto e accetto l’<a href="#" id="priv">informativa privacy</a></label>
        <button class="btn block gold">Crea la mia tessera</button>
      </form>`;
      $('#priv').onclick = e => { e.preventDefault(); privacy(); };
      $('#f').onsubmit = async e => {
        e.preventDefault();
        const f = e.target;
        const body = {
          name: f.elements.name.value, phone: f.elements.phone.value, pin: f.elements.pin.value, birthday: f.elements.birthday.value, email: f.elements.email.value,
          prefs: [...f.querySelectorAll('[name=prefs]:checked')].map(i => i.value),
          marketing: f.elements.marketing.checked, privacy: f.elements.privacy.checked,
        };
        try {
          const r = await api('/api/club/register', { method: 'POST', body });
          token.set('mk_customer', r.token);
          await renderCard(true);
        } catch (err) { toast(err.message, true); }
      };
    }
  }

  function privacy() {
    MK.modal(`<h2>Informativa privacy</h2>
      <p class="small">Titolare del trattamento: ${esc(S.shop_name)}, ${esc(S.address)}.</p>
      <p class="small">Usiamo nome, telefono e (se li inserisci) email, data di nascita e preferenze solo per gestire la tua tessera punti, riconoscerti in cassa e, se lo hai scelto, inviarti offerte e avvisi sui prodotti. I dati non vengono ceduti a terzi.</p>
      <p class="small">Puoi modificare le preferenze, disattivare le comunicazioni o cancellare la tessera in qualsiasi momento dalla tua area o chiedendo in pescheria.</p>
      <button class="btn block" data-close>Ho capito</button>`);
  }

  /* ---------- Tessera ---------- */
  function qrSVG(text) {
    if (typeof qrcode === 'undefined') return `<div style="font-size:.8rem;text-align:center">QR non disponibile offline</div>`;
    const q = qrcode(0, 'M'); q.addData(text); q.make();
    return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  }

  async function renderCard(isNew) {
    let me;
    try { me = await api('/api/club/me', { auth: 'mk_customer' }); }
    catch (e) { if (e.status === 401) { token.set('mk_customer', null); return renderAuth('login'); } throw e; }
    const c = me.customer;
    const rewards = pub.rewards;
    const next = rewards.find(r => r.points > c.points);
    const prev = [...rewards].reverse().find(r => r.points <= c.points);
    const base = prev ? prev.points : 0;
    const pct = next ? Math.max(4, Math.min(100, ((c.points - base) / (next.points - base)) * 100)) : 100;
    const push = await pushActive();
    const first = c.name.split(' ')[0];

    app.innerHTML = `
      <div class="intro"><p style="margin:.2rem 0 1rem">${isNew ? `Benvenuto nel Club, <b>${esc(first)}</b>! 🎉` : `Ciao <b>${esc(first)}</b> 👋`}</p></div>
      <div class="loyalty-card">
        <div class="fish-deco">${FISH('#f8f4ea')}</div>
        <div class="top">
          <div><div class="club">Club Marekiaro</div><div class="name">${esc(c.name)}</div></div>
          <div>${logo().replace('<a ', '<span ').replace('</a>', '</span>')}</div>
        </div>
        <div class="points">${c.points}<small>punti</small></div>
        <div class="bar"><i style="width:${pct}%"></i></div>
        <div class="next">${next ? `Ancora <b>${next.points - c.points}</b> punti per: <b>${esc(next.name)}</b>` : '🎁 Hai raggiunto il premio più alto: chiedilo in cassa!'}</div>
        <div class="qr">
          <div class="code">${qrSVG(c.card_code)}</div>
          <div><div class="small muted">Mostra questo codice in cassa</div><div class="cc">${esc(c.card_code)}</div><div class="small muted">1 € = ${S.points_per_euro || 1} punto</div></div>
        </div>
      </div>

      <div class="quick" style="max-width:480px;margin:1rem auto 0">
        <button class="btn ${push ? 'ghost' : 'gold'}" id="pushBtn">${ICONS.bell} ${push ? 'Notifiche attive' : 'Attiva avvisi'}</button>
        <a class="btn wa" target="_blank" rel="noopener" href="${waLink(S.whatsapp, `Ciao Marekiaro! Sono ${c.name} (tessera ${c.card_code}). Vorrei prenotare: `)}">${ICONS.wa} Prenota</a>
      </div>

      <div class="panel">
        <h3>I tuoi premi</h3>
        ${rewards.map(r => `<div class="rw"><div><b>${esc(r.name)}</b><div class="small muted">${esc(r.description || '')}</div></div>
          <span class="st ${c.points >= r.points ? 'ok' : 'no'}">${c.points >= r.points ? '✓ Disponibile' : r.points + ' pt'}</span></div>`).join('')}
        <p class="small muted" style="margin-top:.8rem">Per ritirare un premio mostra la tessera in cassa.</p>
      </div>

      ${pub.offers.length ? `<div class="panel"><h3>Offerte per te</h3>${pub.offers.map(o => `<div class="rw"><div>${o.badge ? `<span class="st ok" style="background:var(--gold);color:#fff">${esc(o.badge)}</span> ` : ''}<b>${esc(o.title)}</b><div class="small muted">${esc(o.description || '')}</div></div></div>`).join('')}</div>` : ''}

      <div class="panel">
        <h3>Movimenti</h3>
        <ul class="log">${me.log.map(l => `<li><div>${esc(l.reason || '')}<div class="small muted">${dateTime(l.created_at)}</div></div><span class="d ${l.delta > 0 ? 'plus' : 'minus'}">${l.delta > 0 ? '+' : ''}${l.delta}</span></li>`).join('') || '<li class="muted">Ancora nessun movimento</li>'}</ul>
      </div>

      <div class="panel">
        <h3>Le mie preferenze</h3>
        <form class="form" id="pf">
          ${prefBoxes(c.prefs || [])}
          <label>Email<input name="email" type="email" value="${esc(c.email || '')}"></label>
          <label class="check"><input type="checkbox" name="marketing" ${c.marketing ? 'checked' : ''}> Ricevi offerte e novità</label>
          <button class="btn ghost block">Salva preferenze</button>
        </form>
        <div style="display:flex;justify-content:space-between;margin-top:1.2rem">
          <button class="btn sm ghost" id="logout">Esci</button>
          <button class="btn sm" style="background:none;color:var(--red)" id="del">Cancella tessera</button>
        </div>
      </div>`;

    $('#pushBtn').onclick = async () => {
      try { await enablePush(pub.vapidPublicKey, 'mk_customer'); toast('Perfetto! Ti avviseremo quando arriva il pesce che ami 🐟'); renderCard(); }
      catch (e) { toast(e.message, true); }
    };
    $('#pf').onsubmit = async e => {
      e.preventDefault();
      const f = e.target;
      try {
        await api('/api/club/me', { method: 'PUT', auth: 'mk_customer', body: { prefs: [...f.querySelectorAll('[name=prefs]:checked')].map(i => i.value), email: f.elements.email.value, marketing: f.elements.marketing.checked } });
        toast('Preferenze salvate');
      } catch (err) { toast(err.message, true); }
    };
    $('#logout').onclick = () => { token.set('mk_customer', null); renderAuth('login'); };
    $('#del').onclick = async () => {
      if (!confirm('Vuoi davvero cancellare la tessera? Perderai tutti i punti.')) return;
      await api('/api/club/me', { method: 'DELETE', auth: 'mk_customer' });
      token.set('mk_customer', null); renderAuth();
      toast('Tessera cancellata');
    };
    if (isNew && !push) setTimeout(() => toast(`Hai già ${c.points} punti! Attiva gli avvisi per sapere quando arriva il pescato 🐟`), 600);
  }

  if (token.get('mk_customer')) renderCard().catch(() => renderAuth('login'));
  else renderAuth(location.hash === '#login' ? 'login' : 'join');
})();
