# Riferimento tecnico

Struttura, rotte, dati e invarianti. Per il contesto operativo di sviluppo (convenzioni, trappole,
procedure) la fonte è [../AGENTS.md](../AGENTS.md).

## Moduli

| File | Responsabilità |
|---|---|
| `gateway.mjs` | Server HTTP, identità Supervisor, controllo Ingress e `Origin`, asset in memoria, CSP, avvio |
| `application.mjs` | Rotte REST, SSE, media, cestino, utenti, diagnostica |
| `store.mjs` | `state.json` v5: utenti, chat, metadati media, scritture atomiche |
| `messages.mjs` | Append JSONL, lettura paginata dal fondo, cancellazione |
| `media.mjs` | Magic bytes, limite 5 MB, file `0600`, URL relativo |
| `models.mjs` | Modelli del catalogo Go più i provider configurati, modello globale |
| `chat.mjs` | Streaming AI, visione, tool di ricerca, abort, salvataggio, metriche |
| `search.mjs` | Provider di ricerca, timeout, cooldown su 429, risultati normalizzati |
| `providers.mjs` | Validazione di id, tipo, URL, chiave e modelli |
| `catalog.mjs` | Catalogo OpenCode Go con cache su disco |
| `image-proxy.mjs` | Proxy immagini same-origin, anti-SSRF, cache |
| `fresh.mjs` | Reset 0.5.0 con o senza backup, marcatore una tantum |
| `mobile/` | Interfaccia: ES modules nativi, nessun build |

## Rotte

Tutte sotto `/mobile/api`, raggiungibili solo tramite Ingress.

| Metodo e percorso | Funzione |
|---|---|
| `GET /projects` | Progetto implicito `default`, usato dalla UI per compatibilità |
| `GET /chats` | Chat dell’utente corrente, cestino compreso |
| `POST /chats` | Nuova chat |
| `PATCH /chats/:id` | Titolo |
| `DELETE /chats/:id` | Sposta nel cestino |
| `GET /chats/:id/messages?limit=&before=` | Cronologia paginata |
| `POST /chats/:id/send` | Invia un messaggio, con eventuali allegati |
| `POST /chats/:id/abort` | Interrompe la risposta in corso |
| `POST /trash/empty` | Cancellazione definitiva delle chat nel cestino |
| `GET /media/:id` | Foto, solo al proprietario della chat |
| `GET /image?url=` | Immagine web attraverso il proxy |
| `GET /assistant` | Modello predefinito e provider disponibili per la UI |
| `GET /projects/default/events` | Flusso SSE per le schede dello stesso utente |
| `GET /admin/users`, `PATCH /admin/users/:id` | Abilitazione utenti, solo amministratori |
| `GET /admin/performance` | Contatori aggregati, senza testo delle chat né chiavi |

Le rotte di compatibilità con la UI precedente (`requests`, `queue/cancel`, `diff`, `move`)
rispondono con valori neutri o con un 409 esplicito: non esistono code, permessi per singola
richiesta, diff o spostamenti tra progetti.

## Dati

Percorsi nel contenitore:

- `/data/options.json` — opzioni dell’add-on, `0600`.
- `/data/ui-v05/state.json` — metadati v5.
- `/data/ui-v05/chats/<chatID>.jsonl` — messaggi, una riga JSON per evento.
- `/data/ui-v05/media/<mediaID>.<ext>` — foto.
- `/data/ui-v05/go-models.json` — cache del catalogo Go.
- `/data/backups/fresh-0.5.0/` e `/share/opencode-backups/fresh-0.5.0/` — backup del reset.
- `/data/fresh-0.5.0-complete` — marcatore del reset già eseguito.
- `/share/opencode-workspaces/` — solo per il backup dei dati 0.4.x; non usata a runtime.

## Invarianti di sicurezza

- **Chiavi solo sul server**: mai nel browser, nei log, negli eventi SSE o nelle risposte di errore.
- **Nessun token Supervisor** nelle risposte o nel browser.
- **Identità Home Assistant** solo dal Supervisor; `X-OpenCode-Expected-User` impedisce a una scheda
  vecchia di agire come un altro utente (`409`).
- **Ingress**: URL relativi o `document.baseURI`; il gateway inietta `<base href=".../mobile/">`;
  `X-Ingress-Path` deve rispettare `^/api/hassio_ingress/<slug>/?$`.
- **Origin**: per ogni richiesta non-GET deve corrispondere all’`Host`.
- **CSP**: `script-src 'self'`; nessuno script inline; `img-src 'self' data: blob:`.
- **Media**: magic bytes verificati, massimo 5 MB, file `0600`, accesso solo al proprietario,
  `Content-Disposition: inline` con nome sanificato.
- **Ricerca**: query massimo 300 caratteri, massimo 8 risultati, timeout 8 s, cooldown su 429; i
  risultati sono dati non fidati e non vengono eseguiti.
- **Nessun tool di filesystem o shell**: niente `bash`, `edit`, `write`, LSP, MCP o subagenti.
- **Errori**: messaggi italiani e comprensibili, senza stack, URL interni o dettagli del provider.
- Il processo gira come root nel contenitore, ma non esegue comandi né espone un filesystem di
  progetto. Un eventuale hardening futuro è la discesa a un utente dedicato.

## Test

Dalla cartella `opencode_ha`:

```sh
npm test
```

Il runner esegue in sequenza: `store`, `messages`, `search`, `models`, `chat`, `gateway`, `e2e`,
`fresh`, `markdown`, `image-proxy`, `catalog`, `contrast`, `controls`, `ingress-session`,
`preferences`, `renderer`, `swipe`, `transport-auth`, `viewport`.

I test usano provider AI simulati e non richiedono rete, chiavi o Docker. Controllo sintattico
rapido: `node --check <file>.mjs`. Le prove di interfaccia che contano restano Safari e l’app Home
Assistant su iPhone fisico.

## Rilascio

1. Aggiornare in sincrono: `config.yaml`, `package.json`, footer in `mobile/index.html`, versione in
   `gateway.mjs` e `application.mjs`, log di avvio, `CHANGELOG.md`.
2. `npm test` verde in locale.
3. Lancio manuale di **Publish add-on images**: le immagini per `aarch64` e `amd64` devono esistere
   su GHCR per la versione prima del tag, altrimenti il Supervisor cerca un’immagine che non c’è.
4. Tag `v<versione>`: `release.yml` verifica che il tag corrisponda a `config.yaml`, esegue i test,
   crea `opencode-ha-<versione>.zip` con `.sha256` e pubblica la release.
5. Controllo che i package GHCR siano pubblici e che il badge `my.home-assistant.io` apra il
   dialogo del repository.
