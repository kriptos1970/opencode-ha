# Changelog

Cambiamenti visibili all’utente dell’add-on OpenCode HA. Le versioni seguono
MAJOR.MINOR.PATCH; il repository e le release sono su
https://github.com/kriptos1970/opencode-ha .

## 0.7.1 — Ricerca web solo quando serve

- **La ricerca non è più il comportamento predefinito.** L’assistente risponde direttamente per
  spiegazioni, definizioni, calcoli, codice, riassunti, testi forniti dall’utente, opinioni e
  conoscenze generali stabili.
- **Cerca solo se utile o richiesto**: quando la risposta dipende da dati aggiornati (notizie,
  prezzi, disponibilità, meteo, eventi, versioni di software) oppure quando l’utente chiede
  esplicitamente di cercare o verificare online. Nel dubbio chiede prima se desidera una ricerca.
- **Fonti solo quando c’è una ricerca**: link e immagini compaiono sotto la risposta soltanto se il
  tool è stato davvero usato.
- **Verifica**: un test controlla le istruzioni di sistema inviate al modello e la descrizione del
  tool `web_search`.

## 0.7.0 — Repository pubblico e immagini precompilate

Nessuna modifica al comportamento delle chat. Cambia il modo in cui l’add-on si installa e si
aggiorna.

- **Repository pubblico** con `repository.yaml`: l’add-on si aggiunge da Impostazioni → Add-on →
  Repository, senza cartelle locali.
- **Immagini precompilate su GHCR** per `aarch64` e `amd64`, indicate con `image:` in
  `config.yaml`. Installazione e aggiornamento scaricano un’immagine invece di compilare Node e le
  dipendenze sul dispositivo.
- **Vetrina dell’add-on**: icona 128×128, logo 250×100, README mostrato prima dell’installazione e
  etichette inglesi per tutte le opzioni.
- **Documentazione**: README inglese e italiano, `CHANGELOG.md`, guide in `docs/` e opzioni
  complete in `opencode_ha/DOCS.md`.
- **Automazione**: CI sui test a ogni push, release GitHub con archivio e checksum, Dependabot per
  npm e per le action.
- Il numero di versione è allineato in `config.yaml`, `package.json`, footer dell’interfaccia,
  `gateway.mjs` e log di avvio.

## 0.6.0 — Markdown, link, immagini web e modello globale

- **Modello globale nell’add-on.** La scheda Configurazione mostra un elenco dei modelli del provider; `auto` usa il primo disponibile. Non esiste alcun selettore nella chat.
- **Ricerca sempre disponibile.** Quando `web_search_provider` è configurato, il modello riceve il tool e decide quando cercare. Rimosso l’interruttore Web dalla UI.
- **Markdown completo.** Titoli, elenchi, link, URL automatici, citazioni, blocchi di codice, tabelle e immagini vengono renderizzati in modo sicuro; niente HTML grezzo.
- **Immagini trovate sul web.** Tavily restituisce anche immagini; il gateway le serve da un proxy same-origin con controlli su URL, dimensione e formato, e la chat le mostra in galleria sotto la risposta. Non sono immagini generate.
- La lista dei modelli nella Configurazione è statica per release: se il provider aggiunge modelli, va aggiornata con una nuova versione dell’add-on.

## 0.5.1 — Composer più libero

- Rimosso il pulsante **Foto** (fotocamera): resta la graffetta per scegliere un’immagine dalla galleria. Su telefono il selettore permette comunque di scattare.
- Il selettore del modello non è più nella chat. Il modello si imposta in `default_model` nelle opzioni dell’add-on e si cambia riavviando l’add-on.
- Se una foto richiede un modello visivo e il predefinito non lo è, il server usa il primo modello visivo disponibile; senza modelli visivi risponde `400`.
- L’interruttore **Web** è nell’header della chat. Il footer contiene soltanto allegati e composer, con più spazio per i messaggi.

## 0.5.0 — Assistente leggero

Questa versione sostituisce il motore OpenCode con un assistente multimodale leggero. Non viene più avviato `opencode serve`: un solo processo Node gestisce chat, foto e ricerca web. La memoria dell’add-on scende da centinaia di megabyte a poche decine.

- **Chat private per utente Home Assistant.** Non ci sono progetti, nomi di progetto, condivisione o spostamenti: ogni persona vede soltanto le proprie conversazioni.
- **Foto dal telefono.** La galleria normalizza l’immagine (max 1600 px, JPEG) prima dell’invio; su telefono il selettore permette anche di scattare. Le foto sono salvate su disco e servite solo al proprietario della chat.
- **Cronologia paginata.** I messaggi vivono in file JSONL e vengono letti a pagine; il gateway non carica tutte le conversazioni in memoria.
- **Ricerca web opzionale.** Se configuri un provider, il modello può cercare sul web e citare le fonti. Senza configurazione l’assistente risponde con le proprie conoscenze.
- **Modello deciso dall’amministratore.** Il modello globale si sceglie nella scheda Configurazione dell’add-on, da un elenco di modelli del provider. Non c’è alcun selettore nella chat. Se una foto richiede un modello visivo e il predefinito non lo è, il server usa il primo modello visivo disponibile.
- **Cestino.** Una chat eliminata resta recuperabile finché non viene cancellata definitivamente.

Prima di aggiornare da una 0.4.x va scelta esplicitamente una modalità in `installation_action`:
`fresh_0_5_0` salva un backup e prepara uno spazio nuovo, `fresh_0_5_0_no_backup` cancella i dati
una sola volta, `ask` lascia l’add-on in attesa. Le chat della 0.4.x non vengono migrate.

## 0.4.4 — Emoji nello streaming

Il filtro delle credenziali non divide più una coppia surrogata UTF-16 quando emette blocchi UTF-8. Questo evita che emoji valide diventino due caratteri di sostituzione nella risposta salvata. La correzione preserva il filtro delle chiavi e non modifica il testo delle conversazioni precedenti: le emoji già perse non possono essere ricostruite con certezza.

## 0.4.3 — Riuso del motore e misure dei tempi

Il motore dell’ultimo progetto resta disponibile dopo un minuto di inattività, fino a quando serve il posto a un altro progetto o l’add-on si arresta. Il limite configurato degli ambienti attivi continua a valere e i progetti mantengono UID, directory, database e token separati. L’apertura del progetto prepara l’ambiente in background se c’è un posto libero. I plugin predefiniti di autenticazione e l’interfaccia web nativa, non usati dal gateway, non vengono caricati.

Il polling di controllo passa da una volta al secondo a una ogni cinque secondi; i controlli immediati prima delle modifiche restano presenti. Lo schema del motore viene verificato una sola volta per processo del gateway; il caricamento delle conferme legge l’elenco delle sessioni soltanto quando necessario. Gli aggiornamenti visivi del flusso vengono raggruppati a intervalli di 50 ms.

Diagnostica amministratore: `/mobile/api/admin/performance` restituisce contatori e durate aggregate, senza chiavi, testo delle chat, identificativi degli utenti o dei progetti. In Avanzate sono visibili l’ultimo tempo di avvio e di prima risposta AI. Queste misure separano il servizio remoto dagli avvii locali; non garantiscono una velocità del modello.

## 0.4.2 — Catalogo OpenCode Go automatico

Per usare Go basta inserire **API key OpenCode Go** nelle opzioni dell’add-on e riavviare. Non occorre compilare provider, URL o modelli. Il server legge `https://opencode.ai/inference/go/v1/models` a ogni avvio, conserva una copia del catalogo per i riavvii senza rete e gestisce automaticamente Chat Completions, Responses, Anthropic e Gemini. Il catalogo è pubblico e viene richiesto senza inviare la chiave. La combo mostra i modelli conversazionali con strumenti disponibili nel catalogo, non una verifica del credito o delle restrizioni del singolo account.

Le configurazioni Go precedenti vengono riconosciute dall’endpoint e usate automaticamente. Il modello iniziale è quello configurato se ancora disponibile, altrimenti GLM-5.3 Flash (o il primo disponibile). La scelta per chat resta indipendente. La chiave e l’autenticazione upstream restano sul server; il processo del progetto riceve solo un token locale revocabile. I protocolli e gli endpoint dei modelli vengono verificati contro indirizzi Go fissi.

## 0.4.1 — Modello della chat

La combo sopra il messaggio mostra i modelli configurati dal server, raggruppati per servizio, con ricerca oltre dieci opzioni. La scelta riguarda la conversazione corrente: il modello predefinito del server resta la scelta iniziale delle nuove chat. Le API key restano nell’add-on. Il server verifica il modello a ogni invio e conserva l’ultimo utilizzato nei metadati della chat.

`fresh_0_4_1` esegue soltanto su richiesta un nuovo spazio, spostando prima metadati e ambienti precedenti in `/data/backups/fresh-0.4.1` e `/share/opencode-backups/fresh-0.4.1`. Un marcatore impedisce azzeramenti ai successivi riavvii. Lasciare invariata la scelta precedente per conservare i dati.

## 0.4.0 — Home Assistant e utenti

Aprire OpenCode dalla barra laterale di Home Assistant. Non è più disponibile il vecchio indirizzo diretto sulla porta 4096. L’identità arriva esclusivamente dal Supervisor tramite Ingress; login condiviso e interfaccia originale non sono esposti.

- `admin_user_ids`: identificativi HA degli amministratori dell’app, non nomi da visualizzare.
- `installation_action`: lasciare `ask` finché non è stata scelta esplicitamente l’installazione. `fresh_0_4_0` autorizza soltanto l’inizializzazione dello spazio 0.4.0, una volta; non azzera lo spazio a ogni riavvio.
- `providers`: elenco di servizi con `id`, `name`, `type` (`openai`, `anthropic`, `google`, `openrouter`, `custom` compatibile OpenAI), `api_key`, `base_url` opzionale e `models` (id e nome; `image_input`, `context_window` e `max_output` facoltativi per immagini e limiti del modello).
- `default_model`: `id_servizio/id_modello`. Non viene impostato automaticamente un servizio a pagamento.
- `max_active_projects`: 1 inizialmente. Una richiesta per un altro progetto attende e può essere annullata. Non si interrompono risposte o conferme pendenti per liberare l’ambiente.

Dopo una modifica alla configurazione dei servizi AI riavviare l’add-on. Le chiavi restano nelle opzioni protette dell’add-on; il gateway le usa tramite un intermediario locale e non le comunica al browser o ai processi dell’assistente. Non vengono promesse cifratura autonoma dei backup o quote di spesa per utente. I backup contengono credenziali e vanno custoditi dall’amministratore HA.

Gli utenti aprono l’app per richiedere accesso. L’amministratore li abilita in Impostazioni → Utenti. Ogni utente ha Personale privato. Gestisci progetti → ⋮ → Condividi permette al proprietario di scegliere i partecipanti: tutti i membri accedono a tutte le chat e ai materiali del progetto. Solo il proprietario gestisce partecipanti, archivio, eliminazione e trasferimento delle chat fuori dal progetto. L’amministratore dell’app non ha accesso automatico ai progetti degli altri; chi amministra il sistema HA conserva naturalmente accesso tecnico a filesystem e backup.

Ogni progetto aveva processo, utente Linux, archivio sessioni e directory personale separati. `setpriv` rimuoveva gruppi e capacità e abilitava `no_new_privs`. Questi componenti non esistono più dalla 0.5.0.
