/* Funzioni condivise — Pescheria Marekiaro */
const MK = (() => {
  const ICONS = {
    wa: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M17.5 14.4c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.1-.7.1-.2.3-.8.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.5.1-.6l.4-.5c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.7-.7 2-1.4.2-.7.2-1.2.2-1.4-.1-.1-.3-.2-.6-.3zM12 21.8c-1.8 0-3.5-.5-5-1.4l-.4-.2-3.7 1 1-3.6-.2-.4c-1-1.6-1.5-3.4-1.5-5.2 0-5.4 4.4-9.9 9.9-9.9 2.6 0 5.1 1 7 2.9 1.9 1.9 2.9 4.4 2.9 7 0 5.4-4.5 9.8-10 9.8zm8.4-18.3C18.2 1.3 15.2 0 12 0 5.5 0 .2 5.3.2 11.8c0 2.1.5 4.1 1.6 5.9L0 24l6.5-1.7c1.7.9 3.7 1.4 5.6 1.4 6.5 0 11.8-5.3 11.8-11.8.1-3.2-1.2-6.1-3.5-8.4z"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>',
    ig: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>',
    fb: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M14 8V6c0-.9.6-1.1 1-1.1h2.5V1H14c-3.6 0-4.5 2.7-4.5 4.4V8H7v4h2.5v11h4.5V12h3.2l.4-4H14z"/></svg>',
    card: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20M6 15h4"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>',
    lighthouse: '<svg viewBox="0 0 32 32" fill="currentColor"><path d="M14 3h4l1 3h-6zM12.5 7h7l.6 2h-8.2zM12 10h8l2 19H10zm2.2 4-.4 4h4.4l-.4-4zm-.7 7-.5 5h6l-.5-5z"/><path d="M4 8l7 1.5M28 8l-7 1.5" stroke="currentColor" stroke-width="1.2" opacity=".7"/></svg>',
  };

  const FISH = c => `<svg viewBox="0 0 200 110" fill="none" stroke="${c || '#1d5e5a'}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M18 55c25-32 70-42 112-30 18 5 32 16 42 30-10 14-24 25-42 30-42 12-87 2-112-30z" fill="${c ? 'none' : '#f8f4ea'}"/><path d="M172 55l22-22v44z"/><circle cx="52" cy="47" r="4" fill="${c || '#1d5e5a'}"/><path d="M75 33c8 14 8 30 0 44M98 30c6 16 6 34 0 50M121 31c5 15 5 33 0 48" opacity=".55"/><path d="M90 25c10-12 28-16 40-12M95 85c10 10 25 12 35 8" opacity=".6"/></svg>`;

  const token = {
    get: k => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { } },
  };

  async function api(path, { method = 'GET', body, auth } = {}) {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const t = auth ? token.get(auth) : null;
    if (t) headers.Authorization = 'Bearer ' + t;
    const r = await fetch(path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
    let data = null;
    try { data = await r.json(); } catch { }
    if (!r.ok) {
      const e = new Error((data && data.error) || 'Errore di rete');
      e.status = r.status;
      throw e;
    }
    return data;
  }

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const eur = n => (n == null || n === '') ? '' : '€ ' + Number(n).toFixed(2).replace('.', ',').replace(',00', '');
  const date = d => d ? new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const dateTime = d => d ? new Date(d).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
  // Foto di riferimento per nome del pesce (licenza Unsplash, uso libero anche commerciale).
  // Vale per ogni prodotto o box senza una foto caricata: basta che il nome contenga la parola.
  const REF = [
    [/gamber\w* ross|mazara|gamberon/i, '1548587468-971ebe4c8c3b'],
    [/gamberett|mazzancoll|gamber/i, '1504309250229-4f08315f3b5c'],
    [/spigol|branzin/i, '1760559468026-4b41081f8f61'],
    [/orat/i, '1628169987089-0380f0437eb3'],
    [/polp|moscardin/i, '1564492051408-8969bf1b8ffb'],
    [/alic|acciug/i, '1576437293196-fc3080b75964'],
    [/sard/i, '1567087978459-8a8eeac7bc75'],
    [/vongol|lupin|tellin/i, '1763575392558-7a83929678fd'],
    [/cozz/i, '1761473463061-b519f9588311'],
    [/ostric/i, '1578882422378-9ed72be08b5e'],
    [/calamar|totan/i, '1623910270365-9b45727235c4'],
    [/sepp/i, '1622228630227-10ea7eb888a3'],
    [/spada/i, '1594299197737-10a1a5573bc6'],
    [/tonn/i, '1626056087728-05c3d180911a'],
    [/salmon/i, '1499125562588-29fb8a56b5d5'],
    [/baccal|stoccafiss/i, '1578135532148-56da9726952b'],
    [/merluzz|nasell/i, '1498654200943-1088dd4438ae'],
    [/trigli/i, '1566575071977-42fab7fae5c8'],
    [/scamp/i, '1754587488691-23e866cb8643'],
    [/astic|aragost/i, '1707995546451-26652656d51c'],
    [/granch/i, '1553659971-f01207815844'],
    [/ricc/i, '1604242741015-9f3aee94824b'],
    [/frittur/i, '1682264895449-f75b342cbab6'],
    [/crud/i, '1651323018466-b36b7df1d2b1'],
    [/zupp|guazzett/i, '1571167366136-b57e07761625'],
    [/vigili|natal|cenon/i, '1713804708016-e1f61ea2c0ca'],
    [/pesc|box|misto/i, '1615141982883-c7ad0e69fd62'],
  ];
  const refPhoto = name => {
    const hit = REF.find(([re]) => re.test(String(name || '')));
    return hit ? `https://images.unsplash.com/photo-${hit[1]}?w=900&q=75&auto=format&fit=crop` : null;
  };

  // accetta un id immagine oppure un oggetto con image_id / image_url / name
  const media = (x, alt) => {
    const obj = x && typeof x === 'object' ? x : null;
    const id = obj ? obj.image_id : x;
    const url = (obj && obj.image_url) || (obj ? refPhoto(obj.name || obj.title || alt) : null);
    if (id) return `<img src="/img/${id}" alt="${esc(alt)}" loading="lazy">`;
    if (url) return `<img src="${esc(url)}" alt="${esc(alt)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'ph',innerHTML:MK.FISH()}))">`;
    return `<div class="ph">${FISH()}</div>`;
  };

  let toastTimer;
  function toast(msg, err) {
    let el = document.getElementById('toast');
    if (!el) { el = document.createElement('div'); el.id = 'toast'; document.body.appendChild(el); }
    el.textContent = msg;
    el.className = err ? 'err show' : 'show';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.className = el.className.replace('show', ''); }, 3200);
  }

  function waLink(number, text) {
    return `https://wa.me/${String(number || '').replace(/\D/g, '')}?text=${encodeURIComponent(text || '')}`;
  }

  function modal(html) {
    let m = document.getElementById('modal');
    if (!m) {
      m = document.createElement('div');
      m.id = 'modal'; m.className = 'modal';
      m.innerHTML = '<div class="sheet"></div>';
      m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-close]')) close(); });
      document.body.appendChild(m);
    }
    m.querySelector('.sheet').innerHTML = `<button class="close" data-close aria-label="Chiudi">×</button>${html}`;
    m.classList.add('open');
    document.body.style.overflow = 'hidden';
    return m.querySelector('.sheet');
  }
  function close() {
    const m = document.getElementById('modal');
    if (m) m.classList.remove('open');
    document.body.style.overflow = '';
  }

  /* Service worker + installazione */
  let deferredPrompt = null;
  function initPWA() {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => { });
    window.addEventListener('beforeinstallprompt', e => {
      e.preventDefault(); deferredPrompt = e;
      setTimeout(showInstall, 4000);
    });
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    if (isIOS && !standalone) setTimeout(showInstall, 6000);
  }
  function showInstall() {
    if (token.get('mk_install_dismissed') || document.querySelector('.install-banner')) return;
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const b = document.createElement('div');
    b.className = 'install-banner';
    b.innerHTML = `<img class="ic" src="/icons/icon-192.png" alt="">
      <div class="txt"><b>Installa Marekiaro sul telefono</b><br>${isIOS && !deferredPrompt
        ? 'Tocca <b>Condividi</b> ⬆️ e poi <b>“Aggiungi alla schermata Home”</b>.'
        : 'Pescato del giorno, offerte e tessera punti sempre a portata di mano.'}</div>
      ${deferredPrompt ? '<button class="btn sm" data-i>Installa</button>' : ''}
      <button class="x" aria-label="Chiudi">×</button>`;
    document.body.appendChild(b);
    b.querySelector('.x').onclick = () => { token.set('mk_install_dismissed', '1'); b.remove(); };
    const i = b.querySelector('[data-i]');
    if (i) i.onclick = async () => { deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt = null; b.remove(); };
  }

  /* Notifiche push */
  function urlB64ToUint8(base64) {
    const pad = '='.repeat((4 - base64.length % 4) % 4);
    const raw = atob((base64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from([...raw].map(c => c.charCodeAt(0)));
  }
  async function enablePush(vapidKey, auth) {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
      throw new Error(isIOS
        ? 'Su iPhone prima aggiungi l’app alla schermata Home (Condividi → Aggiungi alla schermata Home), poi aprila da lì e attiva le notifiche.'
        : 'Il tuo browser non supporta le notifiche.');
    }
    if (!vapidKey) throw new Error('Notifiche non ancora configurate');
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') throw new Error('Permesso notifiche negato. Puoi attivarlo dalle impostazioni del browser.');
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToUint8(vapidKey) });
    await api('/api/push/subscribe', { method: 'POST', body: { subscription: sub.toJSON() }, auth });
    token.set('mk_push', '1');
    return true;
  }
  async function pushActive() {
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || Notification.permission !== 'granted') return false;
      const reg = await navigator.serviceWorker.ready;
      return !!(await reg.pushManager.getSubscription());
    } catch { return false; }
  }

  /* Ridimensiona immagine lato client prima dell'upload */
  function resizeImage(file, max = 1400, quality = .82) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const s = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', quality));
        URL.revokeObjectURL(img.src);
      };
      img.onerror = () => reject(new Error('Immagine non leggibile'));
      img.src = URL.createObjectURL(file);
    });
  }

  const logo = (cls = '') => `<a class="logo ${cls}" href="/">${ICONS.lighthouse}<span class="l-top">Pescheria</span><span class="l-script">Marekiaro</span></a>`;

  return { ICONS, FISH, refPhoto, api, esc, eur, date, dateTime, media, toast, waLink, modal, close, initPWA, enablePush, pushActive, resizeImage, token, logo };
})();
