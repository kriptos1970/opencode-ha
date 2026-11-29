# Stato della versione

**Versione:** 0.7.0 · **Data:** 29 novembre 2026

## Cosa è verificato

| Area | Esito |
|---|---|
| Test automatici | `npm test` verde: 19 file, provider AI simulato, nessuna rete e nessuna chiave. |
| Sintassi | `node --check` su tutti i moduli `.mjs`. |
| Interfaccia (catture) | Screenshot in `docs/screenshots/readme/` catturati dall’app in esecuzione con `scripts/preview.mjs` e Chrome headless, viewport 1440×900 e 390×844 a 2x. |
| Asset dello store | `icon.png` 128×128 e `logo.png` 250×100 generati da `scripts/make-brand-assets.py`. |
| Opzioni | `translations/it.yaml` e `translations/en.yaml` allineate alle chiavi di `config.yaml`. |
| Versione | Allineata in `config.yaml`, `package.json`, footer, `gateway.mjs`, `application.mjs`, log di avvio e `CHANGELOG.md`. |
| CI su GitHub | Job *Tests and release checks* verde sul commit della 0.7.0. |
| Immagini GHCR | Workflow *Publish add-on images* completato per `aarch64` e `amd64`, tag `0.7.0` e `latest`. |
| Release | Tag `v0.7.0` pubblicato con `opencode-ha-0.7.0.zip` (110 KB) e `.sha256`, note prese dal CHANGELOG. |

## Cosa manca prima di dichiararla matura

- **Installazione in un clic**: provare l’aggiunta del repository su un’istanza Home Assistant
  pulita e verificare che l’immagine GHCR venga scaricata invece di una build locale.
- **Aggiornamento dalla 0.6.0** con dati reali: chat, foto e cestino devono restare intatti.
- **Safari e iPhone fisico** dopo la 0.7.0: apertura del pannello, invio di una foto, tastiera,
  zoom e gesti di swipe. Le catture headless non sostituiscono questa prova.
- **Package GHCR pubblici**: al primo push i package nascono privati e l’accesso anonimo risponde `401`. Vanno resi pubblici da GitHub → Packages → *opencode-ha-aarch64* e *opencode-ha-amd64* → Package settings → Change visibility. Senza questo passaggio l’installazione in un clic chiede credenziali.
- **Badge del repository**: il link `my.home-assistant.io` va aperto una volta per confermare che
  l’URL sia codificato correttamente e che il dialogo del repository compaia.

## Limiti noti e accettati

- L’interfaccia è **solo in italiano**. Le opzioni dell’add-on hanno etichette inglesi; README e
  documentazione sono bilingui. La traduzione delle schermate è in roadmap, non in questa versione.
- La lista dei modelli è **statica per release**: un modello nuovo richiede una nuova versione.
- Non c’è una quota o un conteggio di spesa per utente: l’amministratore vede solo diagnostica
  aggregata.
- Non esiste sincronizzazione tra dispositivi né condivisione di una chat tra utenti.
- La ricerca web non ha un secondo provider di riserva: su 429 il modello viene avvisato che la
  ricerca non è disponibile.
- Le immagini trovate dalla ricerca compaiono alla fine della risposta, non durante lo streaming.

## Come è stata costruita questa versione

Nessuna modifica al codice di chat: la 0.7.0 è un lavoro di confezione e distribuzione. Le uniche
righe di codice toccate sono quelle della versione (`gateway.mjs`, `application.mjs`, footer) e il
`config.yaml` dell’add-on, che ora dichiara `url`, `image` e una descrizione più chiara.
