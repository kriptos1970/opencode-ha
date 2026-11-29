# Installazione

## Requisiti

- Home Assistant con supporto add-on (Supervisor), su `aarch64` o `amd64`.
- Un utente Home Assistant. L’add-on non crea account: usa l’identità del Supervisor.
- Almeno una chiave di un provider AI: OpenCode Go (`opencode_go_api_key`) oppure un servizio
  configurato in `providers`.
- Facoltativo: una chiave per la ricerca web (Tavily ha un piano gratuito da 1.000 ricerche al
  mese; DuckDuckGo non richiede chiave).

Non serve esporre porte, non serve un reverse proxy e non serve un token long-lived.

## Installazione dallo store

1. **Impostazioni → Add-on → Negozio di add-on**.
2. Menu ⋮ in alto a destra → **Repository**.
3. Aggiungi `https://github.com/kriptos1970/opencode-ha`.
4. Aggiorna la pagina: compare la sezione **OpenCode HA Add-ons**.
5. Installa **OpenCode HA** e avvialo.

Il README dello store descrive l’add-on prima dell’installazione; la scheda **Documentazione**
mostra `DOCS.md` con tutte le opzioni.

In alternativa, il badge nel [README](../README.md) apre direttamente il dialogo del repository con
l’URL già compilato.

## Primo avvio

1. Apri il pannello **Assistente** dalla barra laterale.
2. Se non sei tra gli amministratori, la richiesta resta in attesa: un amministratore la abilita in
   **Impostazioni → Utenti** dentro il pannello.
3. Nella scheda **Configurazione** dell’add-on incolla la chiave del provider e scegli il modello in
   `default_model`.
4. Riavvia l’add-on: il catalogo dei modelli e il modello predefinito vengono letti all’avvio.
5. Facoltativo: imposta `web_search_provider` e `web_search_api_key` per attivare la ricerca.

## Aggiornamento

Gli aggiornamenti arrivano dallo store. Con `image:` in `config.yaml` il Supervisor scarica
l’immagine già compilata per la tua architettura: non c’è una build `npm ci` sul dispositivo.

Se aggiorni da una 0.4.x leggi prima la sezione **Reset**: la 0.5.0 e successive non leggono i dati
della 0.4.x e serve una scelta esplicita.

## Reset e dati

`installation_action` è una scelta una tantum, validata a ogni avvio:

| Valore | Effetto |
|---|---|
| `ask` | Se trova dati 0.4.x l’add-on si ferma e non tocca nulla. È il valore predefinito. |
| `fresh_0_5_0` | Salva un backup dei dati 0.4.x in `/data/backups/fresh-0.5.0` e `/share/opencode-backups/fresh-0.5.0`, poi prepara uno spazio nuovo. |
| `fresh_0_5_0_no_backup` | Cancella i dati 0.4.x una sola volta, senza backup. |

I valori `fresh_0_4_*` sono accettati solo per compatibilità con installazioni precedenti. Un
marcatore impedisce che il reset si ripeta ai riavvii successivi.

I dati della 0.5.0 e successive stanno tutti in `/data/ui-v05` (metadati, messaggi in JSONL,
foto, cache del catalogo). Un backup dell’add-on li include; un backup completo di Home Assistant
li include a maggior ragione. Disinstallare l’add-on non cancella il volume dati: per eliminare le
chat serve rimuovere anche i dati dell’add-on disinstallato.

## Problemi comuni

**Il pannello dice che la sessione Home Assistant non è disponibile.** La richiesta non arriva dal
Supervisor o manca `X-Ingress-Path`. Apri l’add-on dalla barra laterale, non da un indirizzo
salvato a mano.

**Nessun modello disponibile.** `opencode_go_api_key` è vuota o il catalogo non è raggiungibile.
L’add-on conserva l’ultima copia del catalogo per i riavvii senza rete; senza alcuna copia e senza
rete serve una connessione.

**La foto restituisce un errore 400.** Il modello scelto non legge immagini e non esiste un modello
visivo disponibile. Scegli un modello con supporto immagini in `default_model`.

**La ricerca non parte.** `web_search_provider` è `none`, oppure manca la chiave (tranne per
DuckDuckGo). Il tool viene definito solo quando un provider è configurato.

**Una richiesta riceve 409.** `max_concurrent_requests` è stato raggiunto: attendi la fine della
risposta in corso e riprova.

**Il fuso orario delle notifiche è sbagliato.** L’add-on usa il fuso di Home Assistant; verifica la
configurazione del sistema, non dell’add-on.

## Verifica manuale

Dopo un aggiornamento dell’interfaccia: apri il pannello in **Safari** su Home Assistant e nell’app
Home Assistant su **iPhone fisico**. Le anteprime responsive sul Mac non sostituiscono questa prova:
servono a vedere il layout, non il comportamento di tastiera, zoom e gesti reali.
