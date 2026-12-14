# Routine

Web app (PWA) per gestire la routine da universitario: esami, orario delle lezioni, impegni, palestra e dieta con conteggio calorie. Si installa sull'iPhone come un'app ("Aggiungi alla schermata Home") e funziona anche offline.

## Cosa fa

- **Oggi**: cosa c'è adesso / dopo, conto alla rovescia al prossimo esame, palestra del giorno, calorie.
- **Calendario**: vista mese e settimana con lezioni, esami, impegni (anche settimanali) e palestra.
- **Studio**: esami con conto alla rovescia, voti, media ponderata e base di laurea; orario lezioni settimanale con periodo del semestre e pause (es. vacanze di Natale).
- **Palestra**: per ogni giorno mostra se gli orari ti permettono di allenarti e propone l'orario libero migliore (con margine tra un impegno e l'altro, momento preferito, niente palestra nei giorni d'esame). "Pianifica la settimana" sceglie da solo i giorni, prima quelli preferiti, e ruota la scheda (es. Push/Pull/Gambe).
- **Dieta**: diario per pasto, obiettivi calcolati da profilo (Mifflin-St Jeor), macro, grafico 7 giorni, "ripeti come ieri". Ricerca alimenti su:
  - una base locale di ~100 alimenti comuni (valori medi, funziona anche offline);
  - **Open Food Facts** (database aperto e gratuito, milioni di prodotti confezionati, ricerca per nome o codice a barre);
  - alimenti personali creati da te.
- **Impostazioni**: backup/ripristino dei dati (JSON) ed esportazione `.ics` per Calendario di Apple / Google Calendar.

I dati restano **solo sul dispositivo** (localStorage). Per spostarli tra PC e iPhone usa backup/ripristino.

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
js/ics.js                                  esportazione calendario
js/views/*.js                              le schermate
```
