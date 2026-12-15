# Routine

Web app (PWA) per gestire la routine da universitario: esami, orario delle lezioni, impegni, palestra e dieta con conteggio calorie. Si installa sull'iPhone come un'app ("Aggiungi alla schermata Home") e funziona anche offline.

## Cosa fa

- **Oggi**: cosa c'è adesso / dopo, conto alla rovescia al prossimo esame, palestra del giorno, calorie, sonno (con l'ora consigliata per andare a letto in base agli impegni di domani), minuti studiati.
- **Calendario**: vista mese e settimana con lezioni, esami, impegni (anche settimanali) e palestra.
- **Studio**:
  - esami (appelli) con conto alla rovescia; il voto inserito finisce nel libretto;
  - orario lezioni settimanale con periodo del semestre e pause (es. vacanze di Natale);
  - **libretto** completo: CFU fatti e mancanti, media ponderata e aritmetica, base di laurea, valore della lode, simulatore "che media mi serve negli esami rimanenti";
  - **Pomodoro**: timer studio/pausa per corso, ore studiate al giorno e per corso. Continua anche se chiudi l'app.
- **Palestra**: per ogni giorno mostra se gli orari ti permettono di allenarti e propone l'orario libero migliore (con margine tra un impegno e l'altro, momento preferito, niente palestra nei giorni d'esame). "Pianifica la settimana" sceglie da solo i giorni, prima quelli preferiti, e ruota la scheda (es. Push/Pull/Gambe). In più: **schede fisse** (Push/Pull/Gambe, Upper/Lower, Full body pronte, oppure le tue) con serie, intervallo di ripetizioni e recupero per esercizio; l'allenamento parte dalla scheda con i carichi dell'ultima volta e propone più peso quando chiudi tutte le serie al massimo delle ripetizioni; il recupero parte da solo quando spunti una serie e grafici dei progressi per esercizio con massimale stimato; **timer di recupero** tra le serie (mostrato anche in alto mentre usi l'app) e **foto dei progressi** con confronto prima/dopo, salvate solo sul telefono (IndexedDB).
- **Dieta**: diario per pasto, obiettivi calcolati da profilo (Mifflin-St Jeor), macro, grafico 7 giorni, "ripeti come ieri". Ricerca alimenti su:
  - una base locale di ~100 alimenti comuni (valori medi, funziona anche offline);
  - **Open Food Facts** (database aperto e gratuito, milioni di prodotti confezionati, ricerca per nome o codice a barre);
  - alimenti personali creati da te;
  - **ricette** composte da più ingredienti, con calorie e macro a porzione (anche col peso cotto);
  - **peso corporeo** con grafico, media su 7 giorni, andamento settimanale e peso obiettivo; quando il peso cambia propone di aggiornare gli obiettivi di calorie.
- **Impostazioni**: **tema** (automatico/chiaro/scuro) e **colore** principale, **backup su iCloud** (su iPhone si apre il pannello Condividi → "Salva in File"; foto incluse se vuoi) con promemoria in "Oggi" ed esportazione `.ics` per Calendario di Apple / Google Calendar.

I dati restano **solo sul dispositivo** (localStorage, foto in IndexedDB). Per spostarli tra PC e iPhone usa backup/ripristino.

## Provarla sul computer

```powershell
cd percorso\della\cartella\RoutineApp
python -m http.server 5173
```

Poi apri http://localhost:5173

## Metterla sull'iPhone

Serve un indirizzo HTTPS. Due modi gratuiti:

1. **Netlify Drop** (il più semplice): vai su https://app.netlify.com/drop e trascina la cartella `RoutineApp`. Ti dà un link `https://….netlify.app`.
2. **GitHub Pages**: crea un repository, carica questi file, poi Settings → Pages → "Deploy from branch".

Sull'iPhone apri il link con **Safari** → Condividi → **Aggiungi alla schermata Home**.

Il codice dell'app è pubblico su quell'indirizzo, ma i tuoi dati no: restano nel telefono.

## Aggiornare l'app

Dopo aver modificato i file, aumenta `VERSION` in `sw.js` (es. `routine-v2`) e ricarica la cartella su Netlify/GitHub.

## Struttura

```
index.html, manifest.webmanifest, sw.js   pagina, manifest PWA, offline
css/style.css                              stile (chiaro/scuro automatico)
js/app.js                                  navigazione tra le schede
js/store.js                                dati e salvataggio
js/agenda.js                               unione impegni, finestre libere, suggerimento palestra
js/editors.js                              form di lezioni/esami/impegni/palestra
js/foods.js                                alimenti base + Open Food Facts
js/timers.js                               Pomodoro e timer di recupero
js/photos.js                               archivio foto (IndexedDB)
js/theme.js                                tema e colori
js/ics.js                                  esportazione calendario
js/views/*.js                              le schermate
```
