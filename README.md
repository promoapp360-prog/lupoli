# Pescheria Marekiaro — Web app

Sito pubblico + web app installabile (PWA) + **Club Marekiaro** (tessera punti digitale) + pannello di gestione.
Realizzato da PromoApp · www.promoapp.it

## Cosa c'è dentro

| Percorso | A cosa serve |
|---|---|
| `/` | Sito pubblico: pescato del giorno, catalogo prodotti con consigli di cucina, Box di mare, offerte, orari, mappa, prenotazione su WhatsApp |
| `/club` | Tessera punti del cliente: iscrizione (telefono + PIN), QR da mostrare in cassa, punti, premi, movimenti, preferenze, notifiche push |
| `/admin` | Pannello del titolare: cassa punti con scanner QR, pescato del giorno, prodotti, box online/offline, offerte, clienti (export CSV), premi e regole punti, notifiche push, impostazioni |

## Avvio su Replit

1. Importa il repository da GitHub.
2. Aggiungi un database **PostgreSQL** dal pannello *Database* di Replit (crea in automatico `DATABASE_URL`).
3. In **Secrets** aggiungi:

| Secret | Obbligatorio | Note |
|---|---|---|
| `ADMIN_PASSWORD` | sì | Password del pannello `/admin` |
| `SESSION_SECRET` | consigliato | Una stringa lunga a caso (se manca viene generata e salvata nel database) |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | no | Chiavi per le notifiche push. Se mancano vengono generate e salvate nel database al primo avvio |
| `VAPID_SUBJECT` | no | Es. `mailto:info@promoapp.it` |

4. Premi **Run** (`npm start`). Al primo avvio le tabelle si creano da sole e vengono inseriti prodotti, box, offerte e premi dimostrativi (modificabili dal pannello).
5. Per il link pubblico usa **Deploy** (autoscale). Le notifiche push e l'installazione dell'app richiedono HTTPS, già fornito da Replit.

## Note

- **Notifiche su iPhone**: funzionano solo dopo aver aggiunto l'app alla schermata Home (Condividi → Aggiungi alla schermata Home), iOS 16.4 o successivo. Il sito lo spiega al cliente.
- **Foto**: si caricano dal pannello e vengono ridimensionate e salvate nel database.
- **Punti**: regola predefinita 1 € = 1 punto, 10 punti di benvenuto, 20 punti al compleanno. Tutto modificabile in *Premi*.
- **Prenotazioni**: tramite WhatsApp con messaggio già compilato (nessun pagamento online).
- Gli orari e i prezzi inseriti sono dimostrativi: vanno confermati con il titolare.

## Struttura

```
server.js        API e server Express
db.js            schema PostgreSQL + dati iniziali
public/          sito, club, admin, service worker, manifest, icone
```
