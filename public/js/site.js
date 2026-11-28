/* Sito pubblico — Pescheria Marekiaro */
(async () => {
  const { ICONS, api, esc, eur, media, waLink, modal, date, logo } = MK;
  const $ = s => document.querySelector(s);
  document.querySelectorAll('[data-ic]').forEach(el => { el.outerHTML = ICONS[el.dataset.ic]; });
  $('#logoTop').innerHTML = logo();
  $('#logoFoot').innerHTML = logo('big');
  $('#yr').textContent = new Date().getFullYear();
  if (MK.token.get('mk_customer')) $('#clubBtn').textContent = 'La mia tessera';
  MK.initPWA();

  let data;
  try { data = await api('/api/public'); }
  catch (e) { $('#products').innerHTML = '<div class="empty">Impossibile caricare i prodotti. Riprova tra poco.</div>'; return; }
  const S = data.settings;

  const CATS = { pesce: 'Pesce', crostacei: 'Crostacei', molluschi: 'Molluschi', altro: 'Altro' };
  const KIND = { pescato: 'Pescato', allevato: 'Allevato', decongelato: 'Decongelato' };
  const wa = txt => waLink(S.whatsapp, txt);

  // testi
  if (S.announcement) { $('#announce').innerHTML = `${esc(S.announcement)} <a href="#box">Scopri →</a>`; $('#announce').classList.remove('hidden'); }
  $('#owner').textContent = S.owner || '';
  $('#tagline').textContent = S.tagline || '';
  $('#years').textContent = S.years || '';
  $('#dailyNote').textContent = S.daily_note || '';
  $('#welcome').textContent = S.welcome_bonus || 0;
  const generic = wa('Ciao Marekiaro! Vorrei prenotare: ');
  $('#heroWa').href = generic; $('#dockWa').href = generic;

  // hero: pescato di oggi
  const daily = data.products.filter(p => p.is_daily && p.available);
  const todayStr = new Date().toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
  $('#todayLabel').textContent = 'Sul banco · ' + todayStr;
  $('#heroList').innerHTML = (daily.length ? daily : data.products.filter(p => p.available)).slice(0, 5)
    .map(p => `<li><b>${esc(p.name)}</b><span>${eur(p.price)}${p.price ? '/' + esc(p.unit || 'kg') : ''}</span></li>`).join('')
    || '<li>Chiedici cosa è arrivato oggi!</li>';

  // filtri e prodotti
  let filter = 'oggi';
  const cats = [...new Set(data.products.map(p => p.category))].filter(Boolean);
  const chips = [['oggi', '⭐ Oggi'], ['tutti', 'Tutto'], ...cats.map(c => [c, CATS[c] || c])];
  function renderFilters() {
    $('#filters').innerHTML = chips.map(([k, l]) => `<button class="chip ${filter === k ? 'on' : ''}" data-f="${esc(k)}">${esc(l)}</button>`).join('');
  }
  function productCard(p) {
    return `<article class="card ${p.available ? '' : 'out'}" data-p="${p.id}" style="cursor:pointer">
      <div class="media">${media(p.image_id, p.name)}
        ${p.is_daily ? '<span class="tag daily">Oggi</span>' : `<span class="tag">${esc(KIND[p.kind] || p.kind || '')}</span>`}
        ${p.available ? '' : '<span class="tag out">Esaurito</span>'}
      </div>
      <div class="body">
        <h3>${esc(p.name)}</h3>
        <div class="meta">${esc(p.origin || '')}${p.origin && p.kind ? ' · ' : ''}${esc(KIND[p.kind] || '')}</div>
        <div class="foot">
          <div class="price">${eur(p.price)}${p.price ? `<small> /${esc(p.unit || 'kg')}</small>` : ''}</div>
          ${p.available ? `<a class="btn wa sm" href="${wa(`Ciao Marekiaro! Vorrei prenotare: ${p.name} (quantità: ___ ). Passo a ritirarlo alle ore ___`)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${ICONS.wa} Prenota</a>` : ''}
        </div>
      </div>
    </article>`;
  }
  function renderProducts() {
    let list = data.products;
    if (filter === 'oggi') list = list.filter(p => p.is_daily);
    else if (filter !== 'tutti') list = list.filter(p => p.category === filter);
    $('#products').innerHTML = list.map(productCard).join('') || '<div class="empty">Nessun prodotto in questa categoria oggi. Scrivici su WhatsApp!</div>';
  }
  $('#filters').addEventListener('click', e => {
    const b = e.target.closest('[data-f]'); if (!b) return;
    filter = b.dataset.f; renderFilters(); renderProducts();
  });
  $('#products').addEventListener('click', e => {
    const c = e.target.closest('[data-p]'); if (!c) return;
    const p = data.products.find(x => x.id == c.dataset.p);
    modal(`<div class="media">${media(p.image_id, p.name)}</div>
      <h2>${esc(p.name)}</h2>
      <div class="muted">${esc(p.origin || '')}${p.origin ? ' · ' : ''}${esc(KIND[p.kind] || '')}</div>
      <div class="price" style="font-family:var(--serif);font-size:1.8rem;color:var(--teal);font-weight:700;margin:.5rem 0">${eur(p.price)}${p.price ? ` <small style="font-size:.9rem;color:var(--muted)">/${esc(p.unit || 'kg')}</small>` : ''}</div>
      ${p.description ? `<p>${esc(p.description)}</p>` : ''}
      ${p.cooking_tips ? `<div class="tip"><b>👨‍🍳 Come cucinarlo</b>${esc(p.cooking_tips)}</div>` : ''}
      ${p.available
        ? `<a class="btn wa block" target="_blank" rel="noopener" href="${wa(`Ciao Marekiaro! Vorrei prenotare: ${p.name} (quantità: ___ ). Passo a ritirarlo alle ore ___`)}">${ICONS.wa} Prenota su WhatsApp</a>
           <p class="small muted center" style="margin-top:.7rem">Te lo prepariamo pulito e pronto. Il prezzo finale dipende dal peso.</p>`
        : '<div class="empty">Esaurito per oggi. Scrivici per sapere quando torna!</div>'}`);
  });
  renderFilters(); renderProducts();

  // box
  $('#boxes').innerHTML = data.boxes.map(b => {
    const soldOut = b.qty_available !== null && b.qty_available <= 0;
    return `<article class="card box-card ${soldOut ? 'out' : ''}">
      <div class="media">${media(b.image_id, b.name)}
        ${b.featured ? '<span class="tag daily">In evidenza</span>' : ''}
        ${soldOut ? '<span class="tag out">Esaurita</span>' : (b.qty_available !== null && b.qty_available <= 5 ? `<span class="tag out" style="background:var(--gold)">Ultime ${b.qty_available}</span>` : '')}
      </div>
      <div class="body">
        <h3>${esc(b.name)}</h3>
        ${b.serves ? `<div class="serves">👥 ${esc(b.serves)}</div>` : ''}
        ${b.description ? `<p class="muted small" style="margin:.4rem 0 0">${esc(b.description)}</p>` : ''}
        ${b.contents ? `<div class="contents">${esc(b.contents)}</div>` : ''}
        <div class="foot">
          <div class="price">${eur(b.price)}</div>
          ${soldOut ? '' : `<a class="btn wa sm" target="_blank" rel="noopener" href="${wa(`Ciao Marekiaro! Vorrei prenotare la ${b.name} (${eur(b.price)}). Quantità: 1. Ritiro il giorno ___ alle ore ___`)}">${ICONS.wa} Prenota</a>`}
        </div>
      </div>
    </article>`;
  }).join('') || '<div class="empty">Le nuove box arrivano presto!</div>';

  // offerte
  $('#offers').innerHTML = data.offers.map(o => `<div class="offer">
      ${o.badge ? `<span class="badge">${esc(o.badge)}</span>` : ''}
      <h3>${esc(o.title)}</h3>
      <p>${esc(o.description || '')}</p>
      ${o.valid_until ? `<div class="until">Valida fino al ${date(o.valid_until)}</div>` : ''}
    </div>`).join('') || '<div class="empty">Nessuna offerta attiva in questo momento.</div>';

  // premi
  $('#rewards').innerHTML = '<h3>I premi del Club</h3>' + data.rewards.map(r => `<div class="reward-row"><div><b>${esc(r.name)}</b><div class="small muted">${esc(r.description || '')}</div></div><span class="pts">${r.points} punti</span></div>`).join('');

  // info
  const tel = String(S.phone || '').replace(/\s/g, '');
  $('#contacts').innerHTML = `
    <li><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(S.maps_query || S.address)}" target="_blank" rel="noopener">${ICONS.pin} ${esc(S.address)}</a></li>
    ${S.phone ? `<li><a href="tel:${esc(tel)}">${ICONS.phone} ${esc(S.phone)}</a></li>` : ''}
    <li><a href="${generic}" target="_blank" rel="noopener">${ICONS.wa} WhatsApp ${esc(String(S.whatsapp).replace(/^39/, '').replace(/(\d{3})(\d{3})(\d+)/, '$1 $2 $3'))}</a></li>
    ${S.instagram ? `<li><a href="${esc(S.instagram)}" target="_blank" rel="noopener">${ICONS.ig} Instagram</a></li>` : ''}
    ${S.facebook ? `<li><a href="${esc(S.facebook)}" target="_blank" rel="noopener">${ICONS.fb} Facebook</a></li>` : ''}`;
  const dayIdx = (new Date().getDay() + 6) % 7;
  $('#hours').innerHTML = (S.hours || []).map((h, i) => `<tr class="${i === dayIdx ? 'today' : ''}"><td>${esc(h.day)}</td><td>${esc(h.value)}</td></tr>`).join('');
  $('#map').src = `https://www.google.com/maps?q=${encodeURIComponent(S.maps_query || S.address)}&output=embed`;
  $('#footAddr').textContent = S.address || '';
})();
