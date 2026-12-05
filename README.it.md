<div align="center">

<img src="opencode_ha/logo.png" alt="OpenCode HA" width="250">

# OpenCode HA

**Chat AI privata per ogni utente di Home Assistant, nella barra laterale.**<br>
Conversazioni per persona, foto dal telefono, Markdown sicuro, ricerca web opzionale.

[![Release](https://img.shields.io/badge/release-0.7.1-0d9488)](https://github.com/kriptos1970/opencode-ha/releases)
[![CI](https://github.com/kriptos1970/opencode-ha/actions/workflows/ci.yml/badge.svg)](https://github.com/kriptos1970/opencode-ha/actions/workflows/ci.yml)
[![Licenza](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
![Architetture](https://img.shields.io/badge/arch-aarch64%20%7C%20amd64-lightgrey)

[![Apri Home Assistant e aggiungi il repository OpenCode HA](https://my.home-assistant.io/badges/supervisor_add_addon_repository.svg)](https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https%3A%2F%2Fgithub.com%2Fkriptos1970%2Fopencode-ha)

<img src="docs/screenshots/readme/desktop-conversation.jpg" alt="Una chat con una foto, una tabella e il link alla fonte" width="880">

<sub>Interfaccia reale, dati dimostrativi.</sub>

</div>

## Perché un altro add-on AI

Chi usa Home Assistant di solito finisce in uno di tre casi: un’integrazione cloud che legge tutta
la casa, una chat sul portatile che non sa nulla di Home Assistant, oppure un motore agentico con
shell e filesystem. OpenCode HA non è nessuno dei tre.

- **Una chat per persona, privata per costruzione.** L’identità arriva dal Supervisor tramite
  Ingress. Non c’è login, non c’è un account condiviso e l’amministratore dell’app non può leggere
  le chat degli altri.
- **Nessun motore agentico.** Un solo processo Node chiama il provider con l’AI SDK. Niente
  `opencode serve`, processi figli, shell, filesystem di progetto, LSP o subagenti. A riposo
  occupa nell’ordine di 70–100 MB.
- **Foto dalla galleria o dalla fotocamera.** L’immagine viene ridimensionata nel browser,
  validata sul server (magic bytes, limite 5 MB), salvata con permessi `0600` e servita solo al
  proprietario della chat.
- **Risposte leggibili.** Titoli, tabelle, blocchi di codice, link, URL automatici e immagini
  passano da un parser Markdown; l’HTML grezzo non viene mai iniettato.
- **Ricerca quando serve.** Con una chiave Tavily, Brave, Exa o DuckDuckGo il modello riceve il
  tool `web_search`, ma lo usa solo se la risposta richiede dati aggiornati o se chiedi di cercare.
  Fonti e immagini compaiono sotto la risposta solo quando la ricerca è stata davvero usata.
- **Le chiavi restano sul server.** Nel browser non finisce nulla: né le chiavi dei provider, né il
  token del Supervisor.

## Screenshot

| Telefono | Elenco chat |
|---|---|
| <img src="docs/screenshots/readme/phone-conversation.jpg" alt="Conversazione su telefono" width="260"> | <img src="docs/screenshots/readme/phone-chats.jpg" alt="Elenco chat su telefono" width="260"> |

## Installazione

1. Home Assistant → **Impostazioni** → **Add-on** → **Negozio di add-on** → ⋮ → **Repository**
2. Aggiungi `https://github.com/kriptos1970/opencode-ha`
3. Installa **OpenCode HA**, avvialo e apri la **Web UI**

L’unico accesso è tramite Ingress: non c’è una porta da esporre né un indirizzo diretto. Le
immagini sono precompilate per `aarch64` e `amd64` su GHCR, quindi sul dispositivo non viene
compilato nulla.

Poi, nella scheda **Configurazione** dell’add-on:

| Opzione | Cosa fare |
|---|---|
| `admin_user_ids` | Il tuo identificativo utente Home Assistant (il primo viene abilitato automaticamente). |
| `opencode_go_api_key` | Incolla la chiave OpenCode Go per caricare il catalogo dei modelli. |
| `default_model` | Scegli il modello usato da tutte le chat; `auto` prende il primo disponibile. |
| `web_search_provider` | Facoltativo: `tavily` (piano gratuito), `brave`, `exa` o `duckduckgo`. |

Riavvia l’add-on dopo aver cambiato modello o provider. Ogni opzione e il percorso dei dati sono
descritti in [opencode_ha/DOCS.md](opencode_ha/DOCS.md).

## Privacy e sicurezza

- Le chiavi dei provider e della ricerca stanno in `/data/options.json` (`0600`) e non raggiungono
  mai il browser, il flusso SSE o un messaggio di errore.
- Il gateway accetta richieste solo dall’indirizzo del Supervisor, solo con un `X-Ingress-Path`
  valido, e controlla `Origin` su ogni richiesta non-GET.
- I file multimediali sono verificati per magic bytes, limitati a 5 MB, salvati `0600` e serviti
  solo al proprietario della chat.
- Le immagini web passano da un proxy same-origin che rifiuta loopback, indirizzi privati,
  contenuti non immagine e file oltre 5 MB.
- I risultati della ricerca sono dati non fidati: vengono mostrati, mai eseguiti.
- Non esistono shell, strumenti di filesystem né modi per leggere la chat di un altro utente,
  nemmeno per l’amministratore dell’app.

L’elenco completo delle invarianti è in [docs/REFERENCE.md](docs/REFERENCE.md).

## Requisiti e consumo

Home Assistant con supporto add-on su `aarch64` o `amd64`. L’immagine usa Node 22; le uniche
dipendenze a runtime sono l’AI SDK e i suoi provider. Una risposta con foto arriva a circa
150–250 MB di picco; a riposo siamo tra 70 e 100 MB. `max_concurrent_requests` resta a 1 per
contenere la memoria.

## Stato, senza illusioni

Versione **0.7.1**, in uso su un’installazione reale, con 19 file di test che non richiedono rete
né chiavi. Resta da fare il collaudo dell’installazione in un clic e dell’aggiornamento dalla
0.6.0, elencato in [ROADMAP.md](ROADMAP.md). Le verifiche manuali dell’interfaccia si fanno in
Safari e nell’app Home Assistant su iPhone fisico: le anteprime responsive locali non bastano.

## Documentazione

- [Installazione e primo avvio](docs/INSTALL.md) · [sintesi inglese](docs/en/INSTALL.md)
- [Opzioni, dati e reset](opencode_ha/DOCS.md)
- [Riferimento: moduli, rotte, permessi](docs/REFERENCE.md)
- [Stato e verifiche](docs/STATUS.md)
- [Changelog](CHANGELOG.md) · [Roadmap](ROADMAP.md)
- English: [README.md](README.md) · [docs/en/README.md](docs/en/README.md)

## Contribuire

Issue e pull request sono benvenute. Leggi prima [CONTRIBUTING.md](CONTRIBUTING.md): lo stile è
volutamente essenziale (indentazione a uno spazio, nessun build, nessuna nuova dipendenza senza
necessità) e le modifiche di comportamento richiedono test. I problemi di sicurezza vanno in
[SECURITY.md](SECURITY.md), non in una issue pubblica.

## Licenza

MIT — vedi [LICENSE](LICENSE). OpenCode HA è un progetto indipendente, non affiliato a Home
Assistant, OpenAI, Anthropic, Google, OpenRouter, OpenCode o ai provider di ricerca.
