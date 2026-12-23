# Riordino grafico, negozi sulla mappa, recensioni

Data: 2026-12-23
Progetto: Dress (`filo`)

## Perché

Tre richieste dello stesso giorno, fatte in quest'ordine e da costruire in
quest'ordine. Ognuna si rilascia da sola: la seconda non aspetta la terza.

1. **Riordino.** L'app ha due stili che convivono e si vede: pulsanti in
   maiuscolo con l'ombra accanto a pulsanti in minuscolo senza, titoli in due
   forme, Cerca lunga quanto quattro schermi, testo grigio sotto ogni campo.
2. **Gutteridge sulla mappa.** I suoi 48 negozi in Italia sono su
   OpenStreetMap, ma l'app ne riconosce come «nostri» solo quelli col nome
   scritto identico o col sito indicato (4 su 48 hanno il sito).
3. **Recensioni.** Raccoglierle noi, con una media per negozio, e mostrare
   accanto il voto Google, con un filtro per i negozi recensiti molto bene.

Fuori, deciso: recensioni copiate da Trustpilot o altri siti (lo vietano le
loro regole, e le loro API sono a pagamento); una media unica che fonde il
voto Google col nostro (lo vietano le regole di Google Maps Platform); un
rinnovo visivo con colori o caratteri nuovi (scelto il riordino).

---

## Parte 1 — Riordino

### 1.1 Un solo linguaggio, deciso nel foglio di stile

Oggi ci sono due famiglie di classi in `app/globals.css`:

| vecchia, «sito»                      | nuova, «app»                  | usi della vecchia |
|--------------------------------------|-------------------------------|-------------------|
| `.btn` maiuscolo, spaziato, ombra    | `.btn-app` minuscolo, pieno   | 64                |
| `.control` bianco con bordo          | `.control-app` fondo pietra   | 30                |
| `.h2` maiuscolo spaziato             | —                             | 22                |
| `.h3` **non esiste**                 | —                             | 13                |
| `.card` con ombra                    | —                             | 28                |

La correzione si fa **nelle classi, non nelle pagine**: `.btn` prende
l'aspetto di `.btn-app` (minuscolo, peso 500, niente ombra, niente sollevamento
al passaggio) restando largo quanto il suo testo, perché alcune pagine lo
usano in riga; `.btn.ghost` diventa il bordato chiaro di `.btn-app.chiaro`;
`.control` diventa `.control-app`; `.h2` e `.h1` passano a iniziale maiuscola
e resto minuscolo, carattere Outfit, spaziatura normale; `.h3` si definisce
(Outfit, 19 px, peso 500); `.card` perde l'ombra e resta col filo.

Il maiuscolo spaziato resta in un posto solo: `.eyebrow` e le etichette dei
campi, cioè le scritte piccole («ESEMPIO», «COLORE»). È una regola, e va
scritta in cima al file accanto a quella degli angoli squadrati.

Cosa resta uguale: bianco e nero, angoli squadrati, i due caratteri, il
marchio, le animazioni.

**Testi scritti in maiuscolo nel codice.** Verificato: «ENTRA O ISCRIVITI»
(`armadio`, `impostazioni`) è scritto «Entra o iscriviti» e il maiuscolo lo
mette `.btn`, quindi si sistema da solo. L'unico testo maiuscolo scritto a
mano è «PERSONAL STYLING» in `scopri`, che è un'etichetta e diventa
`.eyebrow`.

### 1.2 Meno testo grigio

Regola: sotto un titolo al massimo una riga. Le spiegazioni lunghe non si
cancellano — dicono cose vere, come il perché del filtro per chi o cosa
succede alla posizione — ma si chiudono in un componente nuovo
`components/Perche.js`: una riga «Perché?» sottolineata che apre il testo
sotto di sé. Un `<details>` con il suo `<summary>`: accessibile da tastiera e
da lettore di schermo senza codice in più.

Pagine coinvolte, in ordine di peso: `cerca`, `vicini`, `offers`, `start`
(il questionario: solo il sottotitolo, che è già corto), `vendi`.

### 1.3 Cerca

Ordine nuovo, dall'alto:

1. titolo «Cerca un capo» e una riga;
2. il campo di ricerca;
3. «Di moda adesso»: i tagli, come oggi;
4. **«Filtri»**: un pannello chiuso che, aperto, contiene colore, taglia,
   prezzo minimo e massimo, per chi, stile, escludi il fast fashion. Chiuso
   mostra quanti filtri sono attivi e, sotto, quali, in una riga:
   «Filtri · 2 attivi» / «Donna · 20–80 €». Un filtro attivo che non si vede
   è un risultato che non si capisce: il riassunto c'è sempre, e il genere e
   il prezzo che arrivano dal profilo ci compaiono come gli altri;
5. i risultati, subito sotto.

Niente tasto Cerca: verificato nel codice, la ricerca parte da sola mentre
si scrive (con una pausa di 400 ms), quindi un tasto non farebbe niente.
L'avviso sui colori di Google, che oggi sta fra i filtri e i risultati, va
dentro un «Perché?».

Non cambia niente nella logica della ricerca: stessi campi, stessi nomi,
stessa chiamata. Si spostano e si raccolgono.

### 1.4 Armadio: tre schede invece di cinque

In `components/Cornice.js` la voce Armadio passa da cinque schede a tre:
I miei capi, Preferiti, Completi. Abbina (`/wardrobe`) e Vendi (`/vendi`)
restano pagine, e in cima a «I miei capi» compaiono due tasti bordati,
«Abbina un capo» e «Vendi un capo»: sono cose che si fanno sui propri capi.

Le due pagine devono continuare a illuminare la voce Armadio nella barra in
basso: la funzione che decide la sezione oggi la cerca fra le schede, quindi
si aggiunge alla voce un elenco `anche: ["/wardrobe", "/vendi"]` di pagine
che le appartengono senza essere schede. Da Abbina e Vendi si torna con le
schede della voce, che restano visibili.

### 1.5 L'avatar vuoto

`components/Avatar.js` senza foto e senza iniziali disegna un quadrato blu
con un «•». Diventa: fondo `--stone`, la sagoma di persona dell'icona
Profilo, tratto `--greige`. Con le iniziali resta com'è.

### 1.6 Come si verifica

- Foto a schermo intero di tutte le pagine a 390 × 844 prima e dopo, con lo
  stesso script, guardate una per una.
- `npm run prove`: le 210 prove devono restare verdi.
- `npm run build` senza errori.

---

## Parte 2 — Gutteridge e i negozi sulla mappa

### 2.1 Cosa cambia

`nelNostroCatalogo` in `lib/vicini.js` riconosce un negozio dal dominio del
sito, poi dal nome identico. Si aggiungono, in quest'ordine, dopo il
dominio:

1. il tag `brand` di OpenStreetMap, confrontato col nome del negozio;
2. il nome, confrontato **dopo averlo pulito**: minuscolo, senza accenti,
   senza punteggiatura, senza le parole che i mappatori aggiungono intorno
   («store», «outlet», «boutique», «shop», «negozio», e la città se
   coincide con `addr:city`). «Gutteridge Store Milano» → «gutteridge».

Resta vietato il confronto per parola contenuta: «Original Marines» non deve
diventare «Marines». Il nome pulito deve coincidere per intero.

`negoziDaOsm` deve quindi ricevere anche `tag.brand` e `tag["addr:city"]`.

### 2.2 Cosa vuol dire «in catalogo» per un negozio solo-ricerca

Gutteridge sta in `NEGOZI` di `lib/ricerca.js` ma non nel catalogo
importato: il suo sito non espone `/products.json`. Il dettaglio del negozio
oggi dice «in catalogo» e porta ai capi; per Gutteridge non ci sono capi da
mostrare. Si distinguono i due casi: «in catalogo» con il link ai capi per
chi è importato, «lo trovi anche in Cerca» con la ricerca già filtrata su
quel negozio per chi è solo-ricerca.

### 2.3 Come si verifica

Prove nuove in `scripts/prove.mjs` con elementi OSM finti: «Gutteridge»,
«Gutteridge Store», «GUTTERIDGE Milano» con città Milano, un elemento con
`brand=Gutteridge` e nome diverso — riconosciuti; «Original Marines» —
non riconosciuto come «Marines».

---

## Parte 3 — Recensioni

### 3.1 Le nostre

**Tabella** `recensioni_negozi` (nuovo `sql/recensioni.sql`):

| colonna      | tipo        | note                                          |
|--------------|-------------|-----------------------------------------------|
| `id`         | uuid        |                                               |
| `negozio`    | text        | l'id OpenStreetMap del negozio, es. `n123`    |
| `utente`     | uuid        | `auth.users.id`                               |
| `stelle`     | smallint    | da 1 a 5, vincolo nel database                |
| `testo`      | text        | facoltativo, al massimo 600 caratteri         |
| `creata`     | timestamptz |                                               |
| `nascosta`   | boolean     | per togliere a mano una recensione offensiva  |

Una recensione per persona per negozio (vincolo unico `negozio, utente`):
riscriverla la aggiorna. RLS: chiunque legge quelle non nascoste; ognuno
scrive, cambia e cancella solo la sua.

**Media**: una vista `medie_negozi` con media arrotondata a un decimale e
numero di recensioni. La media si mostra solo da **3 recensioni in su**:
una media fatta di un voto solo è il voto di una persona.

**Scrivere**: nel dettaglio del negozio sulla mappa, cinque stelle a tocco e
un campo facoltativo. Serve l'account — chi non ce l'ha vede «Entra per
lasciare una recensione». Si scrive tramite una route nuova
`app/api/recensioni/route.js` con `requireUser`, che controlla stelle e
lunghezza anche lato server.

**Leggere**: la route `/api/vicini` aggiunge a ogni negozio la sua media e
il numero, con una sola query sulla vista per tutti gli id della risposta.
Il dettaglio mostra le ultime cinque recensioni col nome utente.

**Abusi**: limite di dieci recensioni al giorno per persona, contato nella
route. La colonna `nascosta` si usa dal pannello di Supabase; un pannello
di moderazione nell'app è fuori da questo progetto.

### 3.2 Le stelle Google

**Chiave**: `GOOGLE_PLACES_API_KEY` su Vercel e in `.env.local`, solo lato
server. Senza chiave tutta questa sezione si spegne e il resto funziona.
Il costo: Google fattura per richiesta oltre una quota gratuita mensile
(prezzi da verificare sulla pagina di Google Maps Platform il giorno in cui
si crea la chiave); si mette un tetto di spesa nella console Google.

**Come si trova il negozio su Google**: Text Search (New) con il nome e un
cerchio di 100 m intorno al punto OSM, chiedendo solo `id`, `rating`,
`userRatingCount`, `googleMapsUri`. Si accetta il primo risultato solo se il
nome pulito (stessa pulizia di 2.1) coincide.

**Cache**: tabella `google_negozi` (`negozio`, `place_id`, `stelle`,
`quante`, `uri`, `letto`). Le regole di Google permettono di tenere il
`place_id` senza scadenza e il voto **al massimo 30 giorni**: oltre, si
rilegge. Un negozio non trovato si segna e non si richiede per 30 giorni.
Così una pagina della mappa costa richieste solo la prima volta in un mese.

**Come si mostra**: accanto alla nostra media, mai fusa con essa, nella
forma «4,6 ★ su Google (312)», con il link `googleMapsUri` e la scritta
Google come chiedono le loro regole di attribuzione.

**Filtro**: sulla mappa un interruttore «Solo i più apprezzati»: tiene i
negozi con voto Google da 4,5 in su e almeno 50 recensioni, **oppure** la
nostra media da 4,5 con almeno 3 recensioni. È un filtro sui negozi già
trovati intorno, non una ricerca nuova su Google.

### 3.3 Come si verifica

- Prove della pulizia dei nomi e dell'abbinamento OSM–Google con risposte
  finte, della regola delle 3 recensioni, del filtro.
- Route delle recensioni: senza sessione 401, stelle 0 o 6 rifiutate, testo
  troppo lungo rifiutato, seconda recensione dello stesso negozio aggiorna la
  prima.
- Senza `GOOGLE_PLACES_API_KEY` la mappa funziona e non mostra niente di
  Google.

---

## Ordine di lavoro

Parte 1, rilascio, foto prima/dopo. Parte 2, rilascio. Parte 3: prima le
nostre recensioni (rilascio), poi Google quando la chiave esiste.
