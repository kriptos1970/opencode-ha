# Documentazione di OpenCode HA

Questa cartella contiene la documentazione del progetto. La sintesi inglese è in
[`docs/en/`](en/README.md).

| Documento | Contenuto |
|---|---|
| [INSTALL.md](INSTALL.md) | Requisiti, installazione dallo store, primo avvio, aggiornamento, reset e problemi comuni. |
| [REFERENCE.md](REFERENCE.md) | Moduli, rotte API, struttura dei dati, invarianti di sicurezza, test. |
| [STATUS.md](STATUS.md) | Versione, cosa è stato verificato, cosa manca, limiti noti. |
| [../opencode_ha/DOCS.md](../opencode_ha/DOCS.md) | Le opzioni dell’add-on, nell’ordine in cui appaiono in Home Assistant. |
| [../CHANGELOG.md](../CHANGELOG.md) | Cronologia delle versioni. |
| [../ROADMAP.md](../ROADMAP.md) | Lavoro aperto e scelte fuori perimetro. |
| [../AGENTS.md](../AGENTS.md) | Contesto operativo per chi sviluppa: struttura, convenzioni, trappole. |

## In due righe

L’add-on espone un assistente multimodale nel pannello laterale di Home Assistant. Ogni utente ha
le proprie chat; le foto sono salvate sul server e servite solo al proprietario; la ricerca web è
opzionale e si configura con una chiave nelle opzioni. Non esiste alcun accesso diretto alla porta
4096: tutto passa da Ingress.

## Immagini

- `screenshots/readme/` — le immagini usate dal README, catturate dall’interfaccia reale con dati
  dimostrativi da `scripts/preview.mjs`.
- `social-preview.png` — la card 1280×640 del repository, rigenerabile con
  `python3 scripts/make-brand-assets.py`.
