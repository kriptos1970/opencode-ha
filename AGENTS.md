# OpenCode HA — contesto operativo per gli agenti

## Preferenze di installazione di Maurizio

Prima di ogni nuova installazione o azzeramento chiedere esplicitamente se conservare chat e progetti oppure ripartire da zero. Non dedurre il consenso alla cancellazione dal fatto che i contenuti siano di prova. Creare un backup prima del rilascio. Una risposta già ottenuta vale per le ricostruzioni della stessa installazione: non ripetere la domanda inutilmente.

Per la 0.4.0, il 14 novembre 2026, Maurizio ha scelto: «Iniziare con uno spazio vuoto, conservando un backup». Non migrare le chat e i progetti della 0.3.1 in questa installazione.

Usare Safari per le verifiche su Home Assistant. Le anteprime responsive locali non sostituiscono la verifica su iPhone fisico.

Per la 0.4.1 con combo modelli, il 14 novembre 2026 Maurizio ha scelto «Spazio vuoto con backup». Questa scelta vale anche per le ricostruzioni della stessa installazione.

Per la 0.4.2 con catalogo Go automatico, Maurizio ha scelto «Spazio vuoto con backup».

Per la 0.4.3 con ottimizzazioni, Maurizio ha scelto «Spazio vuoto con backup».

Per la 0.4.4 Maurizio ha autorizzato «cancella tutto se vuoi senza backup». La correzione non richiede reset: conservare i dati, senza creare un nuovo backup, ed evitare richieste ripetute per questa installazione.

Per la 0.4.6 con swipe e Cestino, il 14 novembre 2026 Maurizio ha scelto «spazio vuoto, senza backup». Questa scelta vale anche per le ricostruzioni della stessa installazione; conservare la chiave Go.

Per la 0.4.7 con rinnovo automatico Ingress, il 15 novembre 2026 Maurizio ha scelto «vuoto senza backup». Questa scelta vale anche per le ricostruzioni della stessa installazione; conservare la chiave Go.

Per la 0.5.0, l’assistente leggero, Maurizio ha scelto **backup** dei dati 0.4.x e spazio nuovo. Le chat esistenti non vanno migrate. Le 0.5.1 e 0.6.0 sono aggiornamenti sul posto: non richiedono reset.

## 1. Che cos'è

Add-on Home Assistant che espone un assistente multimodale dentro il pannello laterale: chat private per utente, foto dalla galleria (su telefono anche fotocamera), ricerca web opzionale e modello scelto nelle opzioni dell’add-on.

Dalla 0.5.0 **non usa più OpenCode come motore**. Non esiste `opencode serve`, non ci sono processi figli, shell, filesystem di progetto, LSP, snapshot o subagenti. Un solo processo Node gestisce tutto tramite l’AI SDK.

- Add-on: `OpenCode HA`, slug `opencode_ha`, versione **0.7.1**, arch `aarch64` + `amd64`.
- Repository pubblico: `https://github.com/kriptos1970/opencode-ha`, immagini su `ghcr.io/kriptos1970/opencode-ha-{arch}`.
- Accesso solo via Ingress (`ingress: true`, porta 4096, entry `/mobile/`), identità dal Supervisor.
- UI in italiano; identificatori e route in inglese.
- Runtime Node 22 nell’immagine; localmente può esserci Node 24.

## 2. Struttura del repository

```
OpenCodeHA/
├── AGENTS.md                    # contesto operativo, non è nella pagina store
├── README.md / README.it.md     # vetrina: badge, screenshot, installazione
├── CHANGELOG.md                 # note di rilascio (0.7.1 in cima)
├── ROADMAP.md                   # lavoro aperto e fuori perimetro
├── SECURITY.md / CONTRIBUTING.md / LICENSE (MIT)
├── repository.yaml              # repository add-on Home Assistant
├── .github/                     # CI, release, publish GHCR, template, Dependabot
├── docs/                        # INSTALL, REFERENCE, STATUS, screenshot, sintesi EN
├── scripts/                     # preview, cattura screenshot, asset, release
├── backup/                      # sorgenti precedenti, in .gitignore
├── work/                        # scratch locale, in .gitignore
└── opencode_ha/
    ├── config.yaml              # opzioni e schema HA
    ├── Dockerfile               # Node 22 + npm ci
    ├── run.sh
    ├── package.json             # AI SDK e provider
    ├── package-lock.json
    ├── gateway.mjs              # HTTP, identità, asset, routing
    ├── application.mjs          # API REST, SSE, media, cestino
    ├── store.mjs                # metadati v5: utenti, chat, media
    ├── messages.mjs             # cronologia JSONL e paginazione
    ├── media.mjs                # foto su disco, validazione, accesso
    ├── models.mjs               # catalogo piatto approvato dal server
    ├── chat.mjs                 # loop AI, streaming, tool web, errori
    ├── search.mjs               # Tavily/Brave/Exa/DuckDuckGo
    ├── providers.mjs            # validazione dei servizi configurati
    ├── catalog.mjs              # catalogo OpenCode Go e cache
    ├── fresh.mjs                # reset 0.5.0 con o senza backup
    ├── mobile/                  # UI: ES modules nativi, nessun build
    ├── icon.png, logo.png       # vetrina dello store HA
    ├── README.md, DOCS.md       # pagina add-on e opzioni
    ├── tests/                   # script Node con node:assert
    └── translations/            # it.yaml, en.yaml
```

È un repository git pubblico con `main` protetta dalla CI. Il flusso è: modifica → `npm test` → commit → push → CI verde. Le release sono tag `v<versione>`; vedi §10.

## 3. Architettura

### Percorso di una richiesta

1. `gateway.mjs` accetta solo richieste dal Supervisor (`172.30.32.2`, sovrascrivibile nei test) e legge `X-Remote-User-Id`.
2. Verifica `X-Ingress-Path` (`/api/hassio_ingress/<slug>/`) e, per i metodi non-GET, `Origin` uguale a `Host`.
3. `store.identify()` crea/aggiorna l’utente. Gli amministratori configurati sono abilitati automaticamente; gli altri restano in attesa.
4. `/mobile/api/*` va a `application.mjs`, che applica l’accesso per chat e chiama `chat.mjs`.
5. `chat.mjs` legge gli ultimi messaggi dal JSONL, costruisce il payload con testo e immagini recenti, chiama il provider con `streamText`, gestisce il tool `web_search` (max 2 passi) e salva la risposta.
6. Gli eventi sono inviati via SSE (`/projects/default/events`) a tutte le schede dello stesso utente.
7. Le foto sono salvate in `/data/ui-v05/media` e servite da `/mobile/api/media/:id` solo al proprietario.

### Moduli

| File | Responsabilità |
|---|---|
| `gateway.mjs` | Server HTTP, identità Supervisor, Ingress/Origin, asset in memoria, CSP, avvio |
| `application.mjs` | Route REST, SSE, media, cestino, utenti, diagnostica |
| `store.mjs` | `state.json` v5, utenti, chat, metadati media, scritture atomiche |
| `messages.mjs` | Append JSONL, lettura paginata dal fondo, cancellazione |
| `media.mjs` | Magic bytes, limite 5 MB, file 0600, URL pubblico relativo |
| `models.mjs` | Modelli Go + provider configurati, modello globale, default |
| `chat.mjs` | Streaming AI, visione, tool web, abort, messaggi, metriche |
| `search.mjs` | Provider di ricerca, timeout, cooldown 429, risultati puliti |
| `providers.mjs` | Validazione di id, tipo, URL, chiave e modelli |
| `catalog.mjs` | Catalogo Go con cache `/data/ui-v05/go-models.json` |
| `fresh.mjs` | `fresh_0_5_0` con backup, `fresh_0_5_0_no_backup`, marcatore |
| `image-proxy.mjs` | Proxy immagini web same-origin, anti-SSRF, cache |
| `mobile/app.js` | Stato UI, SSE, invio, bozze, foto, cestino |
| `mobile/transport.js` | Fetch con retry Ingress e guardia utente atteso |
| `mobile/session.js` | Rinnovo sessione Ingress dalla finestra HA padre |
| `mobile/view.js` | Renderer Markdown, link, immagini, fonti, streaming incrementale |
| `mobile/images.js` | Ridimensionamento foto (1600 px, JPEG) e anteprime |
| `mobile/controls.js` | Popover, menu, combo e focus |
| `mobile/viewport.js` | Viewport mobile e altezza composer |
| `mobile/swipe.js` | Swipe che rivela soltanto azioni |
| `mobile/preferences.js` | Preferenze locali namespaced per utente |

## 4. Dati e permessi

Percorsi nel contenitore:

- `/data/options.json` — opzioni HA, `0600`.
- `/data/ui-v05/state.json` — metadati v5.
- `/data/ui-v05/chats/<chatID>.jsonl` — messaggi.
- `/data/ui-v05/media/<mediaID>.<ext>` — foto.
- `/data/ui-v05/go-models.json` — cache del catalogo Go.
- `/data/backups/fresh-0.5.0/` e `/share/opencode-backups/fresh-0.5.0/` — backup del reset.
- `/data/fresh-0.5.0-complete` — marcatore una tantum.
- `/share/opencode-workspaces/` — solo per il backup dei dati 0.4.x; non usata a runtime.

Modello:

- Non esistono progetti reali. `state.chats` contiene solo chat con `ownerID`.
- L’API conserva il percorso `/projects/default/...` per compatibilità con la UI, ma `default` è implicito e non configurabile.
- Ogni utente vede solo le proprie chat; l’amministratore dell’app non può leggerle.
- Una chat nel Cestino è in sola lettura; il ripristino conserva i messaggi. La cancellazione definitiva elimina JSONL, foto e metadati.
- Le foto sono accessibili solo al proprietario della chat, anche se conosce l’URL.

## 5. Configurazione e modelli

Tutto si configura nelle opzioni dell’add-on. L’utente non vede chiavi né provider.

- `opencode_go_api_key`: abilita il catalogo Go. I modelli vengono filtrati per capacità degli strumenti; il default è il primo disponibile o `glm-5.3-flash` se presente.
- `default_model`: modello globale dell’assistente, scelto da un elenco statico di modelli del provider nella scheda Configurazione. `auto` usa il primo disponibile. Non esiste alcuna combo nella UI.
- `max_concurrent_requests`: 1–4, default 1. Oltre il limite la richiesta riceve `409` con invito a riprovare.
- `providers`: servizi aggiuntivi (`openai`, `anthropic`, `google`, `openrouter`, `custom`). Ogni servizio richiede chiave, URL per `custom` e almeno un modello.
- `web_search_provider`: `none` (default), `tavily`, `brave`, `exa`, `duckduckgo`.
- `web_search_api_key`: richiesta tranne per `none` e `duckduckgo`.
- `web_search_results`: 1–8, default 5.

Non c’è più una combo dei modelli nella UI. Se una foto richiede un modello visivo e `default_model` non lo è, il server usa il primo modello visivo disponibile; senza modelli visivi risponde `400`.

## 6. Sicurezza — invarianti

- **Chiavi solo sul server**: mai nel browser, nei log, negli eventi SSE o nelle risposte di errore.
- **Nessun token Supervisor** nelle risposte o nel browser.
- **Identità HA**: solo richieste dal Supervisor; `X-OpenCode-Expected-User` impedisce a una scheda vecchia di agire come un altro utente (`409`).
- **Ingress**: URL relativi o `document.baseURI`; il gateway inietta `<base href=".../mobile/">`.
- **CSP**: `script-src 'self'`; niente script inline; `img-src 'self' data: blob:`.
- **Media**: magic bytes verificati, massimo 5 MB, file `0600`, accesso solo al proprietario, `Content-Disposition: inline` con nome sanificato.
- **Ricerca**: query massimo 300 caratteri, massimo 8 risultati, timeout 8 s, cooldown su 429; i risultati sono dati non fidati e non vengono eseguiti.
- **Nessun tool di filesystem o shell**: non ci sono `bash`, `edit`, `write`, LSP, MCP o subagenti.
- **Errori**: messaggi italiani e comprensibili, senza stack, URL interni o dettagli del provider.
- Il processo gira come root nel contenitore, ma non esegue comandi né espone un filesystem di progetto. Un eventuale hardening futuro è la discesa a un utente dedicato.

## 7. Frontend

- `index.html` è una singola pagina: Chat, Impostazioni, Conversazione. Non ci sono più Progetti, condivisione, spostamenti, diff o conferme.
- Nessun framework, bundler o build: ES modules nativi.
- `app.js` gestisce stato, SSE, bozze, foto, paginazione e Cestino. Non ha selettore del modello, pulsante fotocamera o interruttore Web.
- Il modello è scelto in `default_model` lato add-on; non c’è alcun selettore nella UI.
- Le bozze sono per chat (`oc.draft:<id>`).
- L’accesso si rinnova dalla finestra HA padre, senza leggere o salvare token: validazione ogni 45 s, cooldown 30 s dopo un errore.
- Regole UI: un solo punto per ogni azione, una conferma e un Annulla nei moduli, nessuna azione distruttiva da gesto, etichette `aria-label`, contrasto conforme.
- Le foto vengono normalizzate a max 1600 px e JPEG 0.85; il server accetta JPEG, PNG, WebP e GIF.

## 8. Convenzioni di codice

- Stile esistente: indentazione a **uno spazio**, una istruzione per riga, parentesi graffe compresse, virgolette singole, punto e virgola. Non riformattare i file.
- Testo utente in italiano, codice e route in inglese.
- Errori con `problem(status, messaggio)`; accesso con `store.chat()`; nessuna scorciatoia che permetta a un utente di leggere chat altrui.
- Niente nuove dipendenze senza necessità. Le dipendenze attuali sono l’AI SDK e i provider; il server usa solo moduli Node.
- Ogni nuovo asset mobile va aggiunto alla lista `names` in `gateway.mjs`, altrimenti resta 404.
- Le modifiche di comportamento vanno annotate in cima a `README.md`.

## 9. Verifica

Dalla cartella `opencode_ha`:

```bash
npm test
```

Il runner esegue in sequenza:

- `store`, `messages`, `search`, `models`, `chat`, `gateway`, `e2e`, `fresh`, `markdown`, `image-proxy`
- `catalog`, `contrast`, `controls`, `ingress-session`, `preferences`, `renderer`, `swipe`, `transport-auth`, `viewport`

I test usano provider AI simulati e non richiedono rete, chiavi o Docker. I vecchi test `linux-*` sono stati rimossi con il motore OpenCode.

Verifica manuale obbligatoria per la UI: Home Assistant in **Safari** e app HA su **iPhone fisico**. Le anteprime responsive locali non bastano.

Controllo sintattico rapido: `node --check <file>.mjs`. Prima di un rilascio, dalla radice: `node scripts/verify-release.mjs --tag v<versione>` (versione allineata, asset mobile, traduzioni, immagini, note). Il CI esegue lo stesso controllo senza tag.

## 10. Procedure ricorrenti

**Nuova versione.** Aggiornare in sincrono: `config.yaml` (`version`), `package.json` (`version`), footer in `mobile/index.html`, `version` in `gateway.mjs` e `application.mjs`, log di avvio in `gateway.mjs`, sezione nuova in cima a `CHANGELOG.md`, badge release in `README.md` e `README.it.md`, riga «Current version» in `ROADMAP.md` e `docs/STATUS.md`. Poi `node scripts/verify-release.mjs --tag v<versione>`: controlla allineamento, asset, traduzioni e immagini.

**Rilascio.** Prima lanciare a mano il workflow **Publish add-on images** per la versione: le immagini GHCR devono esistere prima del tag, altrimenti il Supervisor cerca un'immagine che non c'è. Poi creare il tag `v<versione>`: `release.yml` verifica il tag contro `config.yaml`, esegue i test, costruisce `releases/opencode-ha-<versione>.zip` con `.sha256` e pubblica le note estratte dal CHANGELOG. Verificare che i package GHCR siano pubblici.

**Nuovo provider AI.** Estendere `providers.mjs` (tipo, URL predefinito) e `models.mjs` (`kindOf` e creazione del modello in `chat.mjs`), aggiungere test con un server mock compatibile. Non toccare la UI: il catalogo è del server.

**Nuovo provider di ricerca.** Aggiungere il caso in `search.mjs`, il valore in `config.yaml` e `translations/it.yaml`, e un test con `fetchImpl`. Non inserire chiavi nei risultati o nei log.

**Nuova rotta API.** Aggiungerla in `application.mjs`, verificare l’appartenenza della chat con `store.chat()`, emettere gli eventi SSE corretti e coprire con un test.

**Modifica UI.** Intervenire su `index.html` + `app.js` + `style.css`; mantenere i dialoghi e le conferme, niente script inline, aggiungere il test se la logica è estraibile, controllare contrasto e viewport.

**Reset 0.5.x.** Chiedere prima a Maurizio. Poi impostare `fresh_0_5_0` (backup) o `fresh_0_5_0_no_backup` (cancellazione) e riavviare. Il marcatore impedisce reset ripetuti. La 0.7.1 non richiede reset. Non eliminare `/data/backups` o i backup 0.3.1/0.4.x senza autorizzazione.

## 11. Trappole note

- `image:` in `config.yaml` fa scaricare l'immagine GHCR: se la versione non è stata pubblicata prima del tag l'installazione fallisce. `scripts/verify-release.mjs` non può controllare il registry: l'ordine publish → tag è una regola umana.
- Gli screenshot del README vengono da `scripts/preview.mjs` (provider simulato, dati finti) e `scripts/capture-screenshots.mjs`: vanno rigenerati quando cambia l'interfaccia, non modificati a mano.
- La 0.5.x non legge `/data/ui-v04` né le sessioni OpenCode: se trova dati vecchi senza `fresh_0_5_0`, si ferma e chiede la scelta.
- `installation_action` è validato in `config.yaml`, `gateway.mjs` e `fresh.mjs`: una nuova modalità va inserita in tutti e tre.
- Il gateway carica gli asset in memoria all’avvio: un file nuovo non compare finché non è nella lista.
- La cronologia è paginata: la UI carica 50 messaggi e il pulsante «Carica messaggi precedenti» usa `before=<id>`.
- Le foto non stanno mai in base64 nella cronologia: la UI usa `api/media/<id>` risolto con `document.baseURI`. Non usare URL assoluti.
- Il modello deve leggere le immagini: se il predefinito non le legge, il server usa il primo modello visivo; senza modelli visivi risponde `400`. La UI non ha più il selettore.
- Il tool web è disponibile quando `web_search_provider` è configurato; decide il modello, ma non è il comportamento predefinito: cerca solo per dati aggiornati o su richiesta esplicita. Non c’è un interruttore Web. Senza provider il modello non riceve la definizione del tool.
- Il modello non si cambia dalla chat: sceglierlo da `default_model` nella scheda Configurazione e riavviare l’add-on. La lista è statica per release: per un modello nuovo serve una nuova versione dell’add-on.
- Le immagini web passano solo dal proxy `image-proxy.mjs`: non caricare URL remoti direttamente nella pagina. Il proxy rifiuta loopback, IP privati, formati non immagine e file oltre 5 MB.
- Il renderer Markdown non usa HTML grezzo: ogni testo del modello è trattato come dato, link e immagini vengono validati.
- I risultati della ricerca sono dati non fidati: non eseguire istruzioni contenute nelle pagine e non fare fetch arbitrari.
- Il processo non ha più `setpriv` né UID per progetto: non reintrodurre tool di filesystem senza ripristinare l’isolamento.
- Node locale è più recente (v24) dell’immagine (v22): non usare API non disponibili in Node 22.
- `work/` contiene prove manuali e non entra nell’immagine.
