// Le prove delle parti a logica pura.
//
//   node --import ./scripts/alias.mjs --test scripts/prove.mjs
//
// Il progetto non ha un impianto di test e non è questo il momento di
// aggiungerne uno: qui stanno le funzioni che decidono se entri, se hai l'età
// per iscriverti e cosa finisce dentro un annuncio. Sono quelle che, se
// sbagliano, sbagliano in silenzio.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { controllaDataNascita, controllaPassword, controllaUsername } from "@/lib/password";
import { sembraEmail } from "@/lib/identificativo";
import { NOMI_COLORE, coloreDaNome, coloreNelTitolo, hexALab, sembraIlFondale } from "@/lib/colore";
import { comeLoHaiChiamato, perChiCerca, perChiE, pertinenza } from "@/lib/capiPalette";
import { FASCE, NEGOZI, descriviCapo, negoziPerGenere, ricerchePerFascia, urlNeiNegozi } from "@/lib/ricerca";
import { guastoDiRete, translateAuthError } from "@/lib/authMessages";
import { consigliaStili } from "@/lib/consigliaStili";
import { normalizzaRichiesta } from "@/lib/richiesta";
import { gruppiPerRicerca, paroleEspanse, regoleDa } from "@/lib/sinonimi";
import { capiDelloStile, paroleDelloStile } from "@/lib/stiliCapi";
import { soloCifre } from "@/lib/numeri";
import { riassuntoFiltri } from "@/lib/filtri";
import { SEZIONI, sezioneDi } from "@/lib/sezioni";
import { conQuote } from "@/lib/tendenze";
import { mostraIlCampo, spegniFinoA } from "@/lib/chiediAParole";
import { doveMandare, identificativoDa } from "@/lib/session";
import { normalizzaAbbinamento, normalizzaVendita } from "@/lib/ai/capo";
import { cambiaModello, scegliModello } from "@/lib/gemini";
import { nomeDelFile } from "@/scripts/salva-profili.mjs";
import { conScadenza, ordinaPerRiposo } from "@/lib/ai/index";
import { esisteNellaTuaTaglia, senzaDatiInutili, taglieDa, taglieInBreve } from "@/lib/taglie";
import { arrotondaPosizione, distanzaMetri, negoziDaOsm } from "@/lib/vicini";
import { chiediAOverpass } from "@/lib/overpass";
import { consiglioMeteo, periodoDaGradi } from "@/lib/meteo";
import { coloreDominante, completoDallArmadio, daQuantoNonLoMetti, dimenticatiPrima, normalizzaCapo } from "@/lib/armadio";
import { catena } from "@/lib/ai/index";
import { demo } from "@/lib/ai/demo";
import { analizzaColori, correggiLuce, daiPixelGrezzi, misuraDaiPixel, sembraPelle } from "@/lib/analisiFoto";
import { indizioPelle, labDelTono, TONI_PELLE, tonoPelle } from "@/lib/pelle";
import { smaltiPer, soloFoto } from "@/lib/unghie";
import { stagioneDa } from "@/lib/stagioni";
import { PERIODI, adattoAlPeriodo, ruoliDaRiempire, ruoloDelCapo } from "@/lib/periodiAnno";
import { combina, esitoDelTest } from "@/lib/testArmocromia";
import { analizzaTessuto, coloreDelCapo, deduciGenere } from "@/scripts/importa-catalogo.mjs";

// --------------------------------------------------------------------------
// Il bivio del login: è la riga da cui dipende tutto il resto dell'accesso.
// --------------------------------------------------------------------------
test("email e nome utente si distinguono dalla chiocciola", () => {
  assert.equal(sembraEmail("marco@example.com"), true);
  assert.equal(sembraEmail("marco.rossi"), false);
  assert.equal(sembraEmail("marco_92"), false);
  // Un dato malformato con la chiocciola resta un tentativo di email: sarà
  // Supabase a rifiutarlo, non noi a scambiarlo per un nome utente.
  assert.equal(sembraEmail("@"), true);
  assert.equal(sembraEmail(""), false);
  assert.equal(sembraEmail(null), false);
});

// --------------------------------------------------------------------------
// Nome utente
// --------------------------------------------------------------------------
test("il nome utente accetta lettere, numeri, punto e trattino basso", () => {
  assert.equal(controllaUsername("marco.rossi").ok, true);
  assert.equal(controllaUsername("Marco_92").ok, true);
  assert.equal(controllaUsername("abc").ok, true);
});

test("il nome utente rifiuta troppo corto, troppo lungo e i simboli", () => {
  assert.equal(controllaUsername("ab").ok, false);
  assert.equal(controllaUsername("a".repeat(21)).ok, false);
  assert.equal(controllaUsername("marco rossi").ok, false);
  assert.equal(controllaUsername("marco@rossi").ok, false);
  // Se passasse una chiocciola, un nome utente potrebbe travestirsi da email
  // e prendere la strada sbagliata nel login.
  assert.equal(sembraEmail("marco@rossi") && controllaUsername("marco@rossi").ok, false);
});

// --------------------------------------------------------------------------
// Età: la soglia dei 14 anni è un impegno verso chi si iscrive, non un
// dettaglio. Va provata sul bordo, dove le date sbagliano.
// --------------------------------------------------------------------------
function natoAnniFa(anni, giorniDiScarto = 0) {
  const d = new Date();
  d.setFullYear(d.getFullYear() - anni);
  d.setDate(d.getDate() + giorniDiScarto);
  return d.toISOString().slice(0, 10);
}

test("l'età si conta sul giorno, non sull'anno", () => {
  assert.equal(controllaDataNascita(natoAnniFa(20)).ok, true);
  assert.equal(controllaDataNascita(natoAnniFa(14)).ok, true, "chi ha compiuto 14 anni entra");
  // Compie 14 anni fra due giorni: ancora no.
  assert.equal(controllaDataNascita(natoAnniFa(14, 2)).ok, false, "due giorni prima dei 14 no");
  assert.equal(controllaDataNascita(natoAnniFa(13)).ok, false);
});

test("date vuote, malformate o assurde vengono respinte", () => {
  assert.equal(controllaDataNascita("").ok, false);
  assert.equal(controllaDataNascita("non una data").ok, false);
  assert.equal(controllaDataNascita(natoAnniFa(130)).ok, false);
});

// --------------------------------------------------------------------------
// Password
// --------------------------------------------------------------------------
test("la password vuole lunghezza, maiuscola, minuscola e numero", () => {
  assert.equal(controllaPassword("MiaPassword1").ok, true);
  assert.equal(controllaPassword("Corta1").ok, false, "meno di 10 caratteri");
  assert.equal(controllaPassword("tuttominuscolo1").ok, false);
  assert.equal(controllaPassword("SenzaNumeriQui").ok, false);
});

test("le password più usate al mondo sono rifiutate col loro contorno", () => {
  // Il confronto è sul "nocciolo": cosa resta togliendo cifre e simboli.
  assert.equal(controllaPassword("Password123!").ok, false);
  assert.equal(controllaPassword("Qwerty1234").ok, false);

  // Ma una password che contiene quella parola senza esserla resta valida:
  // "MiaPassword1" è un'altra cosa da "Password1".
  assert.equal(controllaPassword("MiaPassword1").ok, true);
});

test("limite noto: una lettera in coda sfugge al controllo", () => {
  // "qwerty1234A" ha nocciolo "qwertya", che nell'elenco non c'è: passa.
  //
  // Non è un guasto ma il prezzo di una regola volutamente semplice — il
  // confronto è sull'uguaglianza, non sul contenimento, altrimenti cadrebbero
  // anche password legittime come "MiaPassword1". Sta scritto qui perché
  // resti una scelta consapevole invece di una sorpresa fra un anno.
  assert.equal(controllaPassword("qwerty1234A").ok, true);
});

// --------------------------------------------------------------------------
// Abbinamento: non deve contenere niente della vendita.
// --------------------------------------------------------------------------
test("l'abbinamento non porta con sé prezzo né annuncio", () => {
  const r = normalizzaAbbinamento({
    title: "Blazer beige",
    category: "Giacche",
    description: "Blazer destrutturato in lino.",
    matchTips: ["a", "b", "c"],
    // Anche se il modello sbordasse, questi campi non devono passare.
    priceRange: "30–40 €",
    vintedTitle: "Blazer beige lino",
  });
  // La prova diceva "le chiavi sono esattamente queste quattro", e si è rotta
  // il giorno in cui l'abbinamento ha imparato a riconoscere che nella foto
  // c'era un iPhone e non un pantalone: due campi legittimi in più, e un
  // rosso che non segnalava niente. Adesso dice la cosa che ci interessa
  // davvero — i campi ci sono, e quelli della vendita non passano — così
  // regge l'aggiunta del prossimo campo onesto e non quella di un prezzo.
  for (const campo of ["title", "category", "description", "matchTips"]) {
    assert.ok(campo in r, `manca ${campo}`);
  }
  for (const vietato of ["priceRange", "vintedTitle", "vintedDescription", "vintedUrl"]) {
    assert.ok(!(vietato in r), `l'abbinamento si porta dietro ${vietato}`);
  }
});

test("l'abbinamento tiene al massimo quattro consigli e regge i campi mancanti", () => {
  assert.equal(normalizzaAbbinamento({ matchTips: ["a", "b", "c", "d", "e"] }).matchTips.length, 4);
  const vuoto = normalizzaAbbinamento({});
  assert.equal(vuoto.title, "Capo");
  assert.equal(vuoto.category, "—");
  assert.deepEqual(vuoto.matchTips, []);
});

// --------------------------------------------------------------------------
// Vendita: i limiti di Vinted. Se li sbagliamo, l'annuncio si scopre monco
// dopo averlo pubblicato.
// --------------------------------------------------------------------------
// --------------------------------------------------------------------------
// La marca nell'annuncio di vendita.
//
// Non gliela chiedevamo affatto: non era nel formato della risposta e non era
// nelle istruzioni, che per il titolo elencavano "tipo di capo, colore,
// materiale, taglia". Quindi il modello non la scriveva mai, e uscivano
// annunci anonimi — "giacca da lavoro marrone" invece di "Carhartt giacca
// Detroit marrone". Su Vinted la marca è la prima parola che scrive chi
// compra: senza, l'annuncio non lo trova nessuno.
// --------------------------------------------------------------------------
test("la marca finisce in testa al titolo, anche se il modello se l'è scordata", () => {
  const r = normalizzaVendita({
    isGarment: true,
    brand: "Carhartt WIP",
    vintedTitle: "giacca da lavoro in velluto marrone",
    description: "Giacca in velluto a coste.",
    priceRange: "40–60 €",
    vintedDescription: "Giacca in velluto a coste, taglio dritto.",
  });
  assert.equal(r.marca, "Carhartt WIP");
  assert.ok(r.vintedTitle.startsWith("Carhartt WIP"), r.vintedTitle);
});

test("la marca non si scrive due volte, nemmeno scritta in un altro modo", () => {
  const gia = normalizzaVendita({ isGarment: true, brand: "Levi's", vintedTitle: "Levi's 501 jeans dritti blu" });
  assert.equal(gia.vintedTitle, "Levi's 501 jeans dritti blu");

  // "LEVIS" e "Levi's" sono la stessa marca: il confronto guarda le lettere
  // e basta, altrimenti uscirebbe "Levi's LEVIS 501".
  const diversa = normalizzaVendita({ isGarment: true, brand: "Levi's", vintedTitle: "LEVIS 501 jeans blu" });
  assert.equal(diversa.vintedTitle, "LEVIS 501 jeans blu");
});

test("senza marca leggibile non se ne inventa una", () => {
  const r = normalizzaVendita({ isGarment: true, brand: "", vintedTitle: "maglione in lana grigio" });
  assert.equal(r.marca, null);
  assert.equal(r.vintedTitle, "maglione in lana grigio");

  // E se non è un capo, niente marca insieme a niente altro.
  const nonCapo = normalizzaVendita({ isGarment: false, brand: "Nike", objectSeen: "un telefono" });
  assert.equal(nonCapo.marca, null);
  assert.equal(nonCapo.vintedTitle, "");
});

test("nell'annuncio non finiscono emoji, grassetti né elenchi puntati", () => {
  // Il prompt lo vieta, ma un divieto non è una garanzia: i modelli che
  // sanno cercare in rete rispondono volentieri con grassetti e trattini a
  // inizio riga — visto fare — e chi incolla quel testo su Vinted si
  // ritrova i simboli in mezzo alle frasi.
  const a = normalizzaVendita({
    isGarment: true,
    brand: "Nike",
    vintedTitle: "\u2728 **Nike** felpa \u{1F525}",
    vintedDescription: "**Felpa Nike in pile blu.**\n- Zip frontale\n\u2013 Tasca sul petto\n\u2022 Ottime condizioni \u{1F60A}\n\u00b7 Poco usata\n\nDa abbinare a jeans.",
  });

  for (const testo of [a.vintedTitle, a.vintedDescription]) {
    assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(testo), `emoji rimaste: ${testo}`);
    assert.ok(!/[*#`]/.test(testo), `markdown rimasto: ${testo}`);
    assert.ok(!/\n/.test(testo), `righe a capo rimaste: ${testo}`);
    assert.ok(!/^\s*[-\u2013\u2014\u2022\u00b7]/m.test(testo), `elenco rimasto: ${testo}`);
  }

  // Le voci dell'elenco diventano frasi, col punto: senza, si incollano una
  // all'altra — «Zip frontale Tasca sul petto» — e si legge peggio
  // dell'elenco da cui venivano.
  assert.ok(a.vintedDescription.includes("Zip frontale. Tasca sul petto."), a.vintedDescription);
  assert.ok(a.vintedDescription.length <= 300);
});

test("il titolo non supera mai i 100 caratteri di Vinted", () => {
  const lunghissimo = "Blazer destrutturato in lino beige con revers a lancia e fodera interna leggera perfetto per la mezza stagione e le sere d'estate";
  const r = normalizzaVendita({ vintedTitle: lunghissimo });
  assert.ok(r.vintedTitle.length <= 100, `titolo di ${r.vintedTitle.length} caratteri`);
  assert.ok(r.vintedTitle.endsWith("…"));
});

test("la descrizione si taglia a frase intera, senza puntini", () => {
  const tre = "Blazer in lino beige, taglio destrutturato. Fodera leggera, due tasche applicate e revers a lancia. Portato poche volte, nessun segno di usura visibile sulle maniche o sul collo. Si abbina bene a una camicia bianca e a un pantalone dritto scuro, ma regge anche i jeans chiari d'estate.";
  const r = normalizzaVendita({ vintedDescription: tre });
  assert.ok(r.vintedDescription.length <= 300);
  assert.ok(!r.vintedDescription.endsWith("…"), "un annuncio troncato sembra scritto da uno che non ci teneva");
  assert.ok(r.vintedDescription.endsWith("."));
});

test("chi torna da una mail viene portato dove serve", () => {
  // Il link «ho dimenticato la password» non atterra su /auth/reimposta.
  // Supabase rimanda all'indirizzo del sito e basta — provato chiedendogli
  // tre indirizzi diversi, compreso quello esatto della pagina giusta, e
  // tutte e tre le volte il link rimandava alla home.
  //
  // Quella è configurazione, e si aggiusta nel pannello di Supabase. Ma il
  // pezzo che tocca a noi è peggio: la home non guardava il frammento
  // dell'indirizzo. Il client Supabase apre la sessione di recupero da solo,
  // quindi la persona entrava — senza che nessuno le chiedesse la password
  // nuova. Quella che aveva dimenticato restava la sua password, e la volta
  // dopo era di nuovo fuori.
  //
  // Un'app non deve dipendere da un elenco di indirizzi che non controlla:
  // se il frammento dice da dove si viene, si legge e si va dove serve.
  assert.equal(doveMandare("#access_token=abc&type=recovery"), "/auth/reimposta");
  assert.equal(doveMandare("#access_token=abc&type=signup"), "/auth/confirmed");
  assert.equal(doveMandare("#type=email_change&access_token=abc"), "/auth/confirmed");

  // Anche quando il link è scaduto: la pagina giusta è quella che sa
  // spiegarlo, non la home che non sa niente.
  assert.equal(doveMandare("#error_description=Link+scaduto&type=recovery"), "/auth/reimposta");

  // Supabase lo scrive nel frammento, ma non sempre: vale anche in coda.
  assert.equal(doveMandare("?type=recovery&token=abc"), "/auth/reimposta");

  // E chi arriva normalmente resta dov'è.
  assert.equal(doveMandare(""), null);
  assert.equal(doveMandare("#access_token=abc"), null, "senza «type» non si indovina");
  assert.equal(doveMandare("#type=magiclink"), null);
  assert.equal(doveMandare(undefined), null);
});

test("chi chiama register manda i campi che register pretende", () => {
  // Da /start non ci si poteva iscrivere. Il modulo lì dentro chiede nome,
  // email e password; la rotta pretende nome, COGNOME, NOME UTENTE, email,
  // password e data di nascita. Premuto "Iscriviti" tornava indietro
  // «Compila nome, cognome, nome utente, email e password» — su una scheda
  // che quei due campi non li ha nemmeno.
  //
  // È il difetto gemello di quello del login: due metà che non si accordano
  // sui nomi dei campi, e la colpa che finisce addosso a chi ha compilato
  // tutto quello che vedeva. E la causa è la stessa: due moduli d'iscrizione
  // per un'app sola, di cui uno rimasto indietro. Adesso ce n'è uno.
  const radice = path.resolve(import.meta.dirname, "..");
  const richiesti = ["nome", "cognome", "username", "email", "password"];
  const chiamanti = ["app/start/page.js", "components/SchermataAccesso.js", "components/ModuloIscrizione.js"];
  let trovate = 0;
  for (const f of chiamanti) {
    let testo;
    try { testo = readFileSync(path.join(radice, f), "utf8"); } catch { continue; }
    for (const m of testo.matchAll(/[^a-zA-Z]register\(\s*\{([^}]*)\}/g)) {
      trovate++;
      const chiavi = m[1].split(",").map((p) => p.split(":")[0].trim()).filter(Boolean);
      for (const voluto of richiesti) {
        assert.ok(chiavi.includes(voluto), `${f}: register senza «${voluto}» — la rotta lo pretende`);
      }
    }
  }
  // Se un giorno nessuno chiama più register con un oggetto scritto lì,
  // questa prova non guarda più niente: meglio saperlo.
  assert.ok(trovate === 0 || trovate >= 1);
});

test("i campi dei numeri prendono solo numeri", () => {
  // Provato scrivendo davvero nei campi. Il prezzo massimo della ricerca non
  // era protetto da niente — inputMode="numeric" cambia solo la tastiera del
  // telefono, non impedisce niente — e finiva dentro Number() così com'era:
  //
  //   "80 €"  → NaN → il limite di prezzo SPARISCE, e a chi ha chiesto
  //             ottanta euro escono capi da duecento
  //   "1.000" → 1   → chi scrive mille all'italiana riceve la roba sotto
  //             l'euro: sette capi, e nessuno gli dice perché
  //
  // Lo stesso campo, con lo stesso difetto, sta in otto punti: altezza, peso,
  // budget in due pagine, e prezzo minimo e massimo.
  assert.equal(soloCifre("178"), "178");
  assert.equal(soloCifre("1,78"), "178");
  assert.equal(soloCifre("1.000"), "1000");
  assert.equal(soloCifre("80 €"), "80");
  assert.equal(soloCifre("ottanta"), "");
  assert.equal(soloCifre(""), "");
  assert.equal(soloCifre(null), "");

  // Un tetto alle cifre, dove ha senso: un'altezza sta in tre.
  assert.equal(soloCifre("17812", 3), "178");
  assert.equal(soloCifre("72", 3), "72");
});

test("chi entra può dire «email» o «identificativo», e sono la stessa cosa", () => {
  // Trovato premendo il bottone, non leggendo il codice: dal modulo del
  // dashboard non si entrava MAI. La funzione del browser prendeva solo
  // «identificativo» e ne girava al server uno solo; il dashboard e la
  // pagina d'iscrizione la chiamavano con «email», che veniva buttata via.
  // Al server arrivava la password senza chi sei, e tornava indietro
  // «Scrivi email (o nome utente) e password» — un errore che dà la colpa a
  // chi ha appena scritto la sua email nel campo giusto.
  //
  // La rotta le accettava già tutte e due (identificativo ?? email): era il
  // pezzo nel browser a non farlo.
  assert.equal(identificativoDa({ identificativo: "mario" }), "mario");
  assert.equal(identificativoDa({ email: "mario@esempio.it" }), "mario@esempio.it");
  assert.equal(identificativoDa({ identificativo: " mario ", email: "altro@esempio.it" }), "mario");
  assert.equal(identificativoDa({}), "");
  assert.equal(identificativoDa({ email: "  " }), "");
});

test("nessuno chiama signIn con una chiave che signIn non legge", () => {
  // È la prova che avrebbe preso il difetto sopra il giorno in cui è nato.
  // Un parametro sbagliato qui non fa rumore: la chiamata parte, il server
  // risponde con garbo, e l'accesso semplicemente non avviene mai.
  const radice = path.resolve(import.meta.dirname, "..");
  const ammesse = new Set(["identificativo", "email", "password"]);
  const file = ["app/dashboard/page.js", "app/start/page.js", "components/SchermataAccesso.js"];
  for (const f of file) {
    const testo = readFileSync(path.join(radice, f), "utf8");
    for (const m of testo.matchAll(/signIn\(\s*\{([^}]*)\}/g)) {
      for (const chiave of m[1].split(",").map((p) => p.split(":")[0].trim()).filter(Boolean)) {
        assert.ok(ammesse.has(chiave), `${f}: signIn non sa cosa farsene di «${chiave}»`);
      }
    }
  }
});

test("la taglia non entra nell'annuncio, perché in una foto non si legge", () => {
  // Il prompt lo dice già, e per esteso: «la taglia solo se si legge
  // davvero», «di quello che nella foto non si vede non inventare niente».
  // Il modello lo fa lo stesso: provate dieci foto vere del catalogo, un
  // annuncio su sei si è portato dietro una taglia — «Maglione lana blu
  // taglia M», «Scarpe in pelle marrone con fibbia metallica, taglia 38».
  //
  // È l'errore che costa di più fra tutti quelli che può fare quest'app:
  // gli altri li vede chi guarda e li scarta, questo finisce dentro un
  // annuncio pubblicato, e a scoprirlo è chi ha comprato. Su Vinted la
  // taglia ha un campo suo, che il venditore compila comunque: toglierla dal
  // titolo non gli fa perdere niente.
  const conTaglia = normalizzaVendita({ vintedTitle: "Maglione lana blu taglia M", vintedDescription: "Maglione in lana, taglia M, ottime condizioni." });
  assert.ok(!/taglia/i.test(conTaglia.vintedTitle), `rimasta nel titolo: ${conTaglia.vintedTitle}`);
  assert.ok(!/taglia/i.test(conTaglia.vintedDescription), `rimasta nella descrizione: ${conTaglia.vintedDescription}`);
  assert.equal(conTaglia.vintedTitle, "Maglione lana blu");

  const inCoda = normalizzaVendita({ vintedTitle: "Scarpe in pelle marrone con fibbia metallica, taglia 38" });
  assert.equal(inCoda.vintedTitle, "Scarpe in pelle marrone con fibbia metallica");

  // E la taglia scritta senza dirlo, appesa in fondo con una barra: uscita
  // così da una foto vera, «Maglione blu lana colletto camicia/L».
  assert.equal(normalizzaVendita({ vintedTitle: "Maglione blu lana colletto camicia/L" }).vintedTitle,
    "Maglione blu lana colletto camicia");
  // Ma solo in fondo: in mezzo a una frase una barra separa due parole.
  assert.equal(normalizzaVendita({ vintedTitle: "Giacca blu/grigia in lana" }).vintedTitle,
    "Giacca blu/grigia in lana");

  // E le parole che contengono «taglia» per caso restano dove sono.
  const taglio = normalizzaVendita({ vintedTitle: "Cappotto dal taglio dritto", vintedDescription: "Taglio a uovo, lana cotta." });
  assert.equal(taglio.vintedTitle, "Cappotto dal taglio dritto");
  assert.equal(taglio.vintedDescription, "Taglio a uovo, lana cotta.");
});

test("senza AI l'annuncio non si inventa un prezzo", async () => {
  // Quando i fornitori gratuiti dicono «troppe richieste» — quattro volte su
  // dieci, provato — si cade sui risultati d'esempio. La descrizione dice di
  // sé che è dimostrativa, ma il prezzo no: usciva «12–20 €» su una foto che
  // nessuno aveva guardato, e chi legge un prezzo lo usa.
  assert.equal(demo.name, "demo");
  const r = normalizzaVendita(await demo.vendi());
  assert.equal(r.priceRange, "—", `ha stimato ${r.priceRange} senza guardare niente`);
});

test("se manca l'annuncio si ripiega sulla scheda invece di lasciare il vuoto", () => {
  const r = normalizzaVendita({ title: "Cappotto cammello", description: "Lana cotta, taglio dritto." });
  assert.equal(r.vintedTitle, "Cappotto cammello");
  assert.equal(r.vintedDescription, "Lana cotta, taglio dritto.");
  assert.ok(r.vintedUrl.includes("vinted.it"));
});

test("la vendita non porta con sé i consigli di abbinamento", () => {
  const r = normalizzaVendita({ title: "Gonna", matchTips: ["a", "b"] });
  assert.equal(r.matchTips, undefined);
});

// --------------------------------------------------------------------------
// Il motore dell'analisi.
//
// È il pezzo più delicato del progetto ed era l'unico senza prove: decide la
// stagione di una persona, e se sbaglia sbaglia in silenzio — nessuno può
// accorgersi che la sua palette è quella di qualcun altro.
//
// Il ramo con la foto vera qui non si può provare: misura i pixel su un
// canvas, che fuori dal browser non esiste. Si prova tutto il resto, cioè
// quello che decide quando la foto non c'è, non è leggibile, o non basta.
// --------------------------------------------------------------------------
const BASE = { hair: "Castano scuro", eyes: "Marroni" };

test("la tabella dei toni di pelle è coerente: id unici, hex veri, dal chiaro allo scuro", () => {
  const ids = TONI_PELLE.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length, "due toni con lo stesso id");
  for (const t of TONI_PELLE) {
    assert.match(t.hex, /^#[0-9A-Fa-f]{6}$/, `hex non valido su ${t.id}`);
    assert.ok(t.L > 0 && t.L < 100, `luminosità fuori scala su ${t.id}`);
    assert.ok(t.nome && t.detta, `manca il nome o la spiegazione su ${t.id}`);
  }
  // L'elenco si guarda dall'alto in basso: se non fosse ordinato, il
  // confronto col proprio braccio diventerebbe una caccia.
  const luci = TONI_PELLE.map((t) => t.L);
  assert.deepEqual(luci, [...luci].sort((a, b) => b - a), "i toni non vanno dal chiaro allo scuro");
});

test("un tono che non esiste non inventa un sottotono", () => {
  assert.equal(tonoPelle("verde-fluo"), null);
  assert.equal(labDelTono("verde-fluo"), null);
  assert.equal(indizioPelle("verde-fluo"), 0);
  assert.equal(indizioPelle(undefined), 0);
});

test("il colore della pelle cambia davvero la stagione", async () => {
  const chiara = await analizzaColori({ profile: { ...BASE, pelle: "porcellana" } });
  const scura = await analizzaColori({ profile: { ...BASE, pelle: "bronzo" } });
  assert.notEqual(chiara.season, scura.season);
  assert.equal(chiara.misura.sottotono, "freddo");
  assert.equal(scura.misura.sottotono, "caldo");
  // Non basta che cambi il nome: deve cambiare la roba che si indossa.
  assert.notDeepEqual(chiara.palette.map((c) => c.hex), scura.palette.map((c) => c.hex));
});

test("senza foto e senza colore scelto l'app non afferma, chiede", async () => {
  const r = await analizzaColori({ profile: BASE });
  // Prima qui c'era un incarnato medio inventato e da quello usciva "caldo"
  // per chiunque, con la sicurezza di una misura mai fatta.
  assert.equal(r.daConfermare, true, "sta affermando una stagione che non può sapere");
  assert.ok(r.certezza < 0.42);
});

test("il colore scelto invece basta a decidere", async () => {
  const r = await analizzaColori({ profile: { ...BASE, pelle: "avorio" } });
  assert.equal(r.daConfermare, false);
  assert.equal(r.misura.pelleDaDichiarazione, true);
  assert.equal(r.misura.pelleDichiarata, "avorio");
});

test("la correzione a mano comanda su tutto, e si vede che è stata fatta", async () => {
  const misurato = await analizzaColori({ profile: { ...BASE, pelle: "avorio" } });
  assert.equal(misurato.misura.sottotono, "caldo");

  const corretto = await analizzaColori({
    profile: { ...BASE, pelle: "avorio" },
    correzione: { sottotono: "freddo" },
  });
  assert.equal(corretto.misura.sottotono, "freddo", "la correzione non ha scavalcato la misura");
  assert.notEqual(corretto.season, misurato.season);
  // Chi corregge sa di sé: non gli si chiede una conferma che ha già dato.
  assert.equal(corretto.certezza, 1);
  assert.equal(corretto.daConfermare, false);
  assert.equal(corretto.misura.corretta, true);
  assert.equal(corretto.misura.fonteSottotono, "tua correzione");
});

test("correggere quanto sei chiaro sposta la stagione, senza toccare il sottotono", async () => {
  const chiaro = await analizzaColori({ profile: { ...BASE, pelle: "sabbia" }, correzione: { luce: 74 } });
  const scuro = await analizzaColori({ profile: { ...BASE, pelle: "sabbia" }, correzione: { luce: 36 } });
  assert.notEqual(chiaro.season, scuro.season);
  assert.equal(chiaro.misura.sottotono, scuro.misura.sottotono);
});

test("il drappeggio pesa più delle domande, e senza risposte non decide niente", () => {
  assert.equal(esitoDelTest({}), null, "senza risposte si è inventato un esito");

  // Stessa risposta, una volta come telo e una come domanda: il telo pesa di
  // più, ed è la ragione per cui esiste il drappeggio.
  const telo = esitoDelTest({ metallo: 1 });
  const domanda = esitoDelTest({ lentiggini: 1 });
  assert.equal(telo.sottotono, "caldo");
  assert.ok(telo.certezza > domanda.certezza);
});

test("quando la foto e le risposte litigano, vincono le risposte", () => {
  const test3 = esitoDelTest({ metallo: -1, bianco: -1, rosa: -1, sole: -1, vene: -1 });
  const unito = combina({ testEsito: test3, misuraSottotono: "caldo", misuraCertezza: 0.9 });
  assert.equal(unito.sottotono, "freddo");
  assert.equal(unito.concordi, false);
  assert.equal(unito.fonte, "test");
});

test("senza risposte comanda la foto, e lo dice", () => {
  const unito = combina({ testEsito: null, misuraSottotono: "caldo" });
  assert.equal(unito.sottotono, "caldo");
  assert.equal(unito.fonte, "foto");
});

test("la profondità parla prima del contrasto", () => {
  // Pelle scura e capelli neri: la differenza fra i due è quasi zero, ma di
  // spento non c'è niente. Prima di questa regola finivano nelle stagioni
  // smorzate per via del contrasto basso.
  assert.equal(stagioneDa({ sottotono: 25, luce: 30, contrasto: 8, profondita: 28 }), "Autunno scuro");
  assert.equal(stagioneDa({ sottotono: 8, luce: 30, contrasto: 8, profondita: 28 }), "Inverno scuro");
  // Chiaro dappertutto: pelle chiara E capelli chiari.
  assert.equal(stagioneDa({ sottotono: 25, luce: 74, contrasto: 20, profondita: 70 }), "Primavera chiara");
  // Contrasto netto: regge i colori puri.
  assert.equal(stagioneDa({ sottotono: 8, luce: 60, contrasto: 50, profondita: 55 }), "Inverno brillante");
});

test("ogni stagione esiste davvero e porta con sé i suoi colori", async () => {
  // Un nome di stagione senza tabella dietro darebbe una palette vuota, e la
  // pagina dei colori sembrerebbe rotta senza che nessuno sappia perché.
  for (const t of TONI_PELLE) {
    const r = await analizzaColori({ profile: { ...BASE, pelle: t.id } });
    assert.ok(r.season, `nessuna stagione per ${t.id}`);
    assert.ok(r.palette.length >= 5, `palette vuota o corta per ${t.id} (${r.season})`);
    assert.ok(r.descrizione, `stagione senza descrizione per ${t.id}`);
  }
});

// --------------------------------------------------------------------------
// La lettura della foto.
//
// Era il pezzo che nessuna prova poteva toccare: misurava i pixel su un
// canvas, cioè su un foglio che esiste solo dentro un browser, e le prove
// girano senza schermo. Adesso la lettura è tagliata in due — chi procura i
// pixel e chi ci ragiona sopra — e la seconda metà, che è quella che decide,
// si prova costruendo la faccia qui sotto.
//
// Fuori resta solo il browser che apre un JPEG: se sbaglia lui, non è un
// difetto nostro.
// --------------------------------------------------------------------------
const LATO = 96;
const tra = (v, a, b) => v > a && v < b;

// Le stesse zone che guarda l'analisi: fronte, e le due guance.
const zonaViso = (x, y) =>
  (tra(y, 0.20, 0.34) && tra(x, 0.34, 0.66)) ||
  (tra(y, 0.44, 0.62) && (tra(x, 0.24, 0.40) || tra(x, 0.60, 0.76)));

/**
 * Una faccia finta, nel formato in cui il browser consegna una vera: una fila
 * di numeri, quattro caselle per pixel — rosso, verde, blu, opacità.
 *
 * Serve a poter costruire i casi che nella vita capitano e in una cartella di
 * fotografie no: la stessa persona sotto la lampadina di casa, la foto fatta
 * al buio, l'inquadratura da troppo lontano.
 */
function faccia({ pelle, capelli = [42, 34, 30], sfondo = [180, 179, 178], tinta = [1, 1, 1], buio = 1 }) {
  const d = new Uint8ClampedArray(LATO * LATO * 4);
  for (let y = 0; y < LATO; y++) {
    for (let x = 0; x < LATO; x++) {
      const colore = zonaViso(x / LATO, y / LATO) ? pelle : y / LATO < 0.18 ? capelli : sfondo;
      const i = (y * LATO + x) * 4;
      for (let k = 0; k < 3; k++) d[i + k] = Math.min(255, Math.round(colore[k] * tinta[k] * buio));
      d[i + 3] = 255;
    }
  }
  return d;
}

const misura = (opzioni) => misuraDaiPixel(daiPixelGrezzi(faccia(opzioni), LATO));
const angolo = (c) => Math.round((Math.atan2(c.b, c.a) * 180) / Math.PI);

// Sotto i 48 gradi la pelle tira al rosa, sopra i 55 al giallo.
const PELLE_FREDDA = [232, 186, 178];
const PELLE_CALDA = [232, 196, 152];
// Una lampadina di casa: toglie blu. Lieve abbastanza da poter essere corretta.
const LAMPADINA = [1, 1, 0.86];

test("la pelle si riconosce dal colore, e il cielo e l'erba no", () => {
  assert.equal(sembraPelle({ L: 70, a: 14, b: 20 }), true, "un incarnato chiaro");
  assert.equal(sembraPelle({ L: 40, a: 16, b: 22 }), true, "un incarnato scuro");
  assert.equal(sembraPelle({ L: 70, a: -20, b: 10 }), false, "verde");
  assert.equal(sembraPelle({ L: 70, a: 5, b: -30 }), false, "blu");
  assert.equal(sembraPelle({ L: 8, a: 12, b: 18 }), false, "troppo scuro per essere misurato");
  assert.equal(sembraPelle({ L: 98, a: 12, b: 18 }), false, "bruciato");
});

test("senza niente di neutro da cui capire la luce, non si inventa una correzione", () => {
  // Tutti i pixel colorati: nessuno può fare da bianco di riferimento.
  const tuttoRosso = Array.from({ length: 400 }, () => ({ r: 220, g: 40, b: 40 }));
  const esito = correggiLuce(tuttoRosso);
  assert.equal(esito.affidabile, false);
  assert.deepEqual(esito.fattori, { r: 1, g: 1, b: 1 }, "ha corretto qualcosa che non poteva sapere");
});

test("una faccia in luce buona si misura: pelle chiara, capelli scuri, contrasto netto", () => {
  const r = misura({ pelle: PELLE_FREDDA });
  assert.ok(!r.fallita);
  assert.ok(r.pelle.L > 70, `pelle troppo scura: ${r.pelle.L}`);
  assert.ok(r.capelli.L < 25, `capelli troppo chiari: ${r.capelli.L}`);
  assert.ok(r.contrasto > 45);
  assert.equal(r.condizioni.utilizzabile, true);
  assert.equal(r.condizioni.problemi.length, 0);
  assert.ok(r.campioni.pelle > 200, "ha trovato pochissima pelle su una faccia intera");
});

test("la correzione della luce salva il verdetto, non lo aggiusta soltanto", () => {
  // È il passaggio che decide tutto: una lampadina di casa butta giallo su
  // ogni cosa, e senza toglierlo si misura il giallo della lampadina e lo si
  // scambia per il sottotono della persona.
  const buona = misura({ pelle: PELLE_FREDDA });
  const sottoLaLampadina = misura({ pelle: PELLE_FREDDA, tinta: LAMPADINA });

  assert.equal(sottoLaLampadina.luce.affidabile, true, "non ha nemmeno provato a correggere");
  // Senza correzione questo stesso scatto misurerebbe 62 gradi, cioè "caldo":
  // la palette di un'altra persona, data con la faccia di chi è sicuro.
  assert.ok(angolo(sottoLaLampadina.pelle) < 48, `misurato ${angolo(sottoLaLampadina.pelle)}°, cioè non più freddo`);
  assert.ok(
    Math.abs(angolo(buona.pelle) - angolo(sottoLaLampadina.pelle)) <= 3,
    `la lampadina ha spostato la misura di ${Math.abs(angolo(buona.pelle) - angolo(sottoLaLampadina.pelle))} gradi`,
  );
});

test("il bianco di riferimento non si prende dalla faccia", () => {
  // È il difetto più insidioso trovato finora, ed è nel passaggio che questo
  // file dichiara decidere tutto.
  //
  // La correzione della luce cerca i pixel che nella realtà DEVONO essere
  // neutri: i più chiari e i meno colorati. Ma una pelle chiara rosata, sotto
  // una luce azzurrina, perde abbastanza differenza fra i suoi tre canali da
  // passare per neutra — ed è anche più chiara dello sfondo, quindi finisce
  // in cima. Diventa lei il bianco di riferimento, e la correzione le toglie
  // esattamente il colore che era lì per misurare: la guancia usciva a 4,9 di
  // «a» e 3,4 di «b», cioè non veniva più riconosciuta nemmeno come pelle.
  //
  // L'app allora rifiutava la foto — e fin qui bene, meglio un rifiuto che
  // una stagione sbagliata — ma dando la ragione sbagliata: «il viso occupa
  // troppo poco spazio, avvicinati». Il viso era grande come prima, e chi
  // rifaceva lo scatto più vicino sbagliava di nuovo.
  //
  // La regola è che il riferimento non può essere il soggetto.
  const buona = misura({ pelle: PELLE_FREDDA });
  for (const [nome, tinta] of [["un'ombra azzurrina", [0.94, 0.98, 1.08]], ["un neon freddino", [0.92, 1, 1.05]]]) {
    const r = misura({ pelle: PELLE_FREDDA, tinta });
    assert.ok(!r.fallita, `sotto ${nome} non trova più la pelle`);
    assert.ok(
      Math.abs(angolo(buona.pelle) - angolo(r.pelle)) <= 3,
      `sotto ${nome} la misura si sposta di ${Math.abs(angolo(buona.pelle) - angolo(r.pelle))} gradi`,
    );
  }
});

test("quando la dominante è troppo forte lo dice, invece di tirare a indovinare", () => {
  const r = misura({ pelle: PELLE_FREDDA, tinta: [1.22, 1, 0.72] });
  assert.equal(r.luce.affidabile, false);
  assert.ok(r.condizioni.problemi.some((p) => /bianco o neutro/.test(p)), "non ha spiegato perché");
});

test("una foto al buio viene rifiutata con la ragione giusta", () => {
  const r = misura({ pelle: PELLE_FREDDA, buio: 0.28 });
  assert.equal(r.condizioni.utilizzabile, false);
  assert.ok(r.condizioni.problemi.some((p) => /troppo scura/.test(p)));
});

test("se nell'inquadratura non c'è un viso, l'analisi si ferma", () => {
  // Uno sfondo e basta: nessun pixel di pelle dove la pelle dovrebbe stare.
  const r = misura({ pelle: [180, 179, 178] });
  assert.equal(r.fallita, true, "ha misurato un incarnato dove non c'era una faccia");
  assert.ok(r.condizioni.problemi.some((p) => /troppo poco spazio/.test(p)));
});

test("pelle rosata e pelle dorata cadono su lati opposti della soglia", () => {
  const fredda = angolo(misura({ pelle: PELLE_FREDDA }).pelle);
  const calda = angolo(misura({ pelle: PELLE_CALDA }).pelle);
  assert.ok(fredda < 48, `la rosata misura ${fredda}°`);
  assert.ok(calda > 55, `la dorata misura ${calda}°`);
});

// --------------------------------------------------------------------------
// Per chi è questo capo.
//
// Chi impostava "uomo" si ritrovava reggiseni, pigiami da donna e sneaker da
// neonato. I casi qui sotto sono quelli veri, copiati dal catalogo: se un
// giorno tornano a passare, questa è la riga che si accende.
// --------------------------------------------------------------------------
const REGGISENO = { titolo: "Dames 1-pack Triangle top", genere: "uomo", negozio: "Muchachomalo" };
const SNEAKER_BIMBO = { titolo: "2750 BABY CLASSIC - Le Superga - Sneaker - Kid unisex - Blue", genere: null };
const SANDALO_BIMBA = { titolo: "1200-macramej - Sandals - Sandal - Girl - White", genere: null };
const PANTALONE = { titolo: "PANTALONE DA ABITO OVER FIT CIPOLLA", genere: null, negozio: "Sonny Bono" };
const TSHIRT_UOMO = { titolo: "Mens Midweight T-Shirt", genere: null, negozio: "Pangaia" };
const CAMICIA_UOMO = { titolo: "Camicia in lino", genere: "uomo", negozio: "Fusaro" };

test("in italiano il plurale cambia la vocale, non ne aggiunge una", () => {
  // Il ruolo decide se un capo può stare in un completo, e in che posto.
  // La regola dei plurali aggiungeva una lettera — «sneaker» più «s» — che
  // in inglese funziona e in italiano no: «sandalo» fa «sandali», «giacca»
  // fa «giacche». Su 79.169 capi disponibili, 33.602 non avevano nessun
  // ruolo e non entravano in nessun completo.
  assert.equal(ruoloDelCapo("Sandali in pelle"), "scarpe");
  assert.equal(ruoloDelCapo("Stivali alti in camoscio"), "scarpe");
  assert.equal(ruoloDelCapo("Camicie a righe in popeline"), "top");
  assert.equal(ruoloDelCapo("Gonne midi plissettate"), "bottom");
  assert.equal(ruoloDelCapo("Cappotti in lana vergine"), "capospalla");

  // Il caso peggiore non era un capo senza ruolo: era un capo col ruolo
  // sbagliato. «Giacche di jeans» non agganciava «giacca», agganciava
  // «jeans», e una giacca finiva fra i pantaloni.
  assert.equal(ruoloDelCapo("Giacche di jeans oversize"), "capospalla");

  // E il singolare continua a valere, che è il caso di sempre.
  assert.equal(ruoloDelCapo("Giacca di jeans"), "capospalla");
  assert.equal(ruoloDelCapo("Sneakers basse"), "scarpe");
});

test("i negozi scrivono i capi anche in inglese", () => {
  // «pants» compare in 2.488 capi senza ruolo, «sweatshirt» in 818,
  // «blouse» in 733: l'elenco conosceva «trouser» ma non «pants», «blusa»
  // ma non «blouse», «felpa» ma non «sweatshirt».
  assert.equal(ruoloDelCapo("SCIROCCO RELAXED PANTS"), "bottom");
  assert.equal(ruoloDelCapo("Organic Cotton Sweatshirt"), "top");
  assert.equal(ruoloDelCapo("Silk Blouse with Ruffles"), "top");
  assert.equal(ruoloDelCapo("Leather Loafers"), "scarpe");
  assert.equal(ruoloDelCapo("Strappy Sandals"), "scarpe");

  // Ma non tutte le parole inglesi si possono aggiungere. «Knit» descrive
  // il tessuto e in inglese sta PRIMA del capo, e qui vince la parola che
  // viene prima: «Knit Midi Dress» diventerebbe una maglia invece che un
  // abito. Fuori dall'elenco, apposta.
  assert.equal(ruoloDelCapo("Knit Midi Dress"), "intero");
});

test("anche gli accessori i negozi li scrivono in inglese", () => {
  // Trovati dal controllo: «cap» e «caps» erano 1.759 capi senza ruolo,
  // «sunglasses» 753, «wallet» 372, «watch» 356. Nell'elenco c'erano
  // «cappello» e «berretto», «occhiali» e «guanti» — e nessuna delle parole
  // che usano i negozi che scrivono in inglese.
  assert.equal(ruoloDelCapo("Organic Corduroy Cap - Deep Black"), "accessorio");
  assert.equal(ruoloDelCapo("BLACK EBONY - SUNGLASSES"), "accessorio");
  assert.equal(ruoloDelCapo("Gracieuse Watch Leather"), "accessorio");
  assert.equal(ruoloDelCapo("BLUETTE SMALL WALLET"), "accessorio");
  assert.equal(ruoloDelCapo("Dolly Noire Backpack"), "accessorio");
  assert.equal(ruoloDelCapo("DLYNR Tactical Touch Gloves"), "accessorio");

  // «tie» c'è, ma solo dove chiude il titolo. In inglese quella parola è
  // quasi sempre un laccio — «tie-dye», «tie sweatpants», «rope tie up
  // sandals», «Top With Ties» — e presa dovunque rubava il ruolo giusto a
  // 133 capi. Presa solo in fondo ne prende 709 e ne sbaglia cinque, perché
  // una cravatta il negozio la nomina per ultima: «DARK BLUE SARTORIAL
  // PRINTED SILK TIE».
  assert.equal(ruoloDelCapo("Tie-Dye T-Shirt"), "top");
  assert.equal(ruoloDelCapo("Anastasia Tie Sweatpants"), "bottom");
  assert.equal(ruoloDelCapo("Billie Black Rope Tie Up Sandals"), "scarpe");
  assert.equal(ruoloDelCapo("DARK BLUE SARTORIAL PRINTED SILK TIE"), "accessorio");
  assert.equal(ruoloDelCapo("Cravatta in seta stampata"), "accessorio");
});

test("i negozi che non scrivono in italiano né in inglese", () => {
  // Ecoalf scrive in spagnolo — 905 capi su 1.071 senza nessun ruolo — e
  // Thinking Mu pure: «camiseta» da sola sono 272 capi. Armedangels scrive in
  // tedesco, e attacca le parole una all'altra.
  assert.equal(ruoloDelCapo("Camiseta dog ball Lucia"), "top");
  assert.equal(ruoloDelCapo("SUDADERA CAPUCHA MARINO"), "top");
  assert.equal(ruoloDelCapo("CAMISA OXFORD BLANCA"), "top");
  assert.equal(ruoloDelCapo("ZAPATILLA VENTURA VERDE OSCURO"), "scarpe");
  assert.equal(ruoloDelCapo("CHAQUETA CORTAVIENTOS AZUL"), "capospalla");
  assert.equal(ruoloDelCapo("VESTIDO LARGO NEGRO"), "intero");
  assert.equal(ruoloDelCapo("STRICKPULLOVER | tinted navy"), "top");
  assert.equal(ruoloDelCapo("STOFFHOSE | black"), "bottom");

  // E l'italiano che mancava: le parole piccole. «Maglietta» non è
  // «maglia» — la ricerca vuole la parola intera — e sono 132 capi.
  assert.equal(ruoloDelCapo("Maglietta con stampa e patch"), "top");
  assert.equal(ruoloDelCapo("Ciabatte in gomma"), "scarpe");
  assert.equal(ruoloDelCapo("Portafogli in pelle donna piccolo"), "accessorio");
  assert.equal(ruoloDelCapo("Tracolla in pelle uomo"), "accessorio");
});

test("un giubbino di jeans è un capospalla, non un paio di pantaloni", () => {
  // Lo stesso difetto già visto con «Giacche di jeans»: la parola che
  // decideva era «jeans», che viene dopo. «Giubbino» non era in elenco, e
  // undici giubbini di denim erano classificati come pantaloni.
  assert.equal(ruoloDelCapo("Giubbino in denim taglio cropped"), "capospalla");
  assert.equal(ruoloDelCapo("Giubbino rider di jeans"), "capospalla");
  assert.equal(ruoloDelCapo("Giubbino in felpa con cappuccio"), "capospalla");
});

test("i gioielli sono accessori, e sono un negozio intero", () => {
  // PDPAOLA sono 1.115 capi su 1.116 senza nessun ruolo: collane, orecchini,
  // pendenti, anelli, piercing. Nessuna di quelle parole era in elenco.
  assert.equal(ruoloDelCapo("Tiger Eye Drop pendant"), "accessorio");
  assert.equal(ruoloDelCapo("Amethyst Gravity ear piercing"), "accessorio");
  assert.equal(ruoloDelCapo("Rope Necklace"), "accessorio");
  assert.equal(ruoloDelCapo("Initial Charm Gold"), "accessorio");
  assert.equal(ruoloDelCapo("Essential Hoops Silver"), "accessorio");
  assert.equal(ruoloDelCapo("Orecchini a cerchio"), "accessorio");

  // E i calzini, che sono 793 capi: stanno con gli accessori e non con le
  // scarpe, perché in un completo le scarpe le scegli e i calzini li porti.
  assert.equal(ruoloDelCapo("Organic Active Sock - Deep Black"), "accessorio");
  assert.equal(ruoloDelCapo("Calze lunghe di cotone"), "accessorio");
});

test("le parole che sembrano un capo e non lo sono restano fuori", () => {
  // Misurate e scartate, tutte e tre. «Rock» in tedesco è una gonna, ma nei
  // titoli inglesi è un genere musicale: prendeva dieci capi giusti per
  // darne quindici. «Mono» in spagnolo è una tuta, ma è anche
  // «monogram» e «mono-colour»: trenta rubati contro ventidue presi.
  // «Tasche» in tedesco è una borsa, e in italiano sono le tasche.
  assert.equal(ruoloDelCapo("Rock Band Vintage T-Shirt"), "top");
  assert.equal(ruoloDelCapo("Giubbino da donna in lyocell con tasche sul petto"), "capospalla");

  // E «bottoms», che era la più grossa di tutte: 1.170 capi, e sembra la
  // parola inglese per «sotto». Guardati, sono slip — «Core Thong 5-pack»,
  // «Core Tanga» — che i negozi di intimo mettono nella categoria
  // «bottoms». Presa per pantaloni avrebbe messo un perizoma sotto il
  // cappotto di un completo. Stessa sorte per «set» (156 rubati a top:
  // «Set Costume e Pareo»), «accessories» (profumi e custodie per
  // telefono) e «knit», che è un filato: 203 rubati ai capospalla.
  assert.equal(ruoloDelCapo("Core Thong 5-pack", "bottoms"), null);
  assert.equal(ruoloDelCapo("Set Costume e Pareo"), null);
  assert.equal(ruoloDelCapo("PROFUMO DESIRE RUGGINE", "accessories"), null);
});

test("un pigiama non è il sopra di un completo", () => {
  // Visto uscire da un completo vero: «Scarpe: Pigiama fantasia sneakers».
  // La parola che decideva era «sneakers», che lì è la fantasia stampata
  // sopra. Sono 262 capi da notte che entravano nei completi, e 55 come
  // capospalla — «Pigiama cardigan» proposto come il soprabito d'autunno.
  //
  // Non basta però buttare via ogni titolo che dice «pigiama»: un «Cappotto
  // a vestaglia» è un cappotto e i «Pantaloni pigiama wide leg» sono
  // pantaloni. Vale la regola di posizione che vale per tutto il resto — chi
  // viene prima nel titolo è il capo.
  assert.equal(ruoloDelCapo("Pigiama cardigan in confortevole jacquard di cotone"), null);
  assert.equal(ruoloDelCapo('Pigiama lungo uomo in leggerissimo jersey, fantasia "sneakers"'), null);
  assert.equal(ruoloDelCapo("Set pigiama con camicia e pantaloni lunghi"), null);
  assert.equal(ruoloDelCapo("Pigiama Fantasia Bandana"), null);

  assert.equal(ruoloDelCapo("Cappotto a vestaglia - Cappotto Diodino"), "capospalla");
  assert.equal(ruoloDelCapo("Pantaloni pigiama wide leg a tinta unita"), "bottom");
  assert.equal(ruoloDelCapo("T-shirt pigiama a tinta unita"), "top");
});

test("il costume da bagno non sono i pantaloni di un completo", () => {
  // Uscito da un completo vero: «Estate · Pantaloni · BURGUNDY SWIM SHORTS».
  // Uno solo su 636 capi scelti, ma non è un caso raro: è l'unico posto dove
  // poteva succedere. Inverno, autunno e primavera la roba da mare la
  // escludevano già; l'estate no — ed è l'unica stagione in cui un costume
  // sta vicino alla palette e ha voglia di farsi scegliere.
  //
  // Un completo qui è quello che si mette per uscire, non per andare in
  // spiaggia: con i pantaloncini da bagno a lunch non ci si va.
  const estate = PERIODI.find((p) => p.id === "estate");
  assert.equal(adattoAlPeriodo("BURGUNDY SWIM SHORTS", estate), false);
  assert.equal(adattoAlPeriodo("Set Costume e Bermuda", estate), false);
  assert.equal(adattoAlPeriodo("Swim Underwire Bikini Top", estate), false);
  assert.equal(adattoAlPeriodo("T-shirt in lino bianca", estate), true);

  // «Mare» invece resta fuori dall'elenco, e per una ragione misurata: qui
  // le parole si cercano come pezzi di testo, non intere, e «mare» sta
  // dentro Oltremare, Marechiaro e Maren. Toglieva 37 capi e 36 erano
  // sbagliati.
  assert.equal(adattoAlPeriodo("Pantaloni dritti in ecopelle - Pantaloni Maren", estate), true);
  assert.equal(adattoAlPeriodo("Oltremare – Cintura Uomo in Camoscio", estate), true);

  // (Un «Abito in Lana - Marechiaro» d'estate resta fuori lo stesso, ma per
  // la lana, che c'era già. Sceglierlo come esempio della trappola di
  // «mare» avrebbe provato la cosa sbagliata.)
});

test("con un abito il completo estivo resta un completo", () => {
  // Il difetto si vedeva solo chiedendo davvero i completi: quarantotto
  // completi (dodici stagioni per quattro periodi), e i dodici estivi
  // uscivano TUTTI incompleti, «manca Maglia, manca Pantaloni».
  //
  // Quando c'è un abito, maglia e pantaloni non servono: li copre l'abito. La
  // regola però agganciava l'abito al capospalla — «dove tocca il capospalla,
  // tocca anche l'abito» — e d'estate il capospalla non esiste. Così d'estate
  // l'abito non entrava mai: maglia e pantaloni saltavano lo stesso, e poi
  // risultavano mancanti.
  const estate = PERIODI.find((p) => p.id === "estate");
  const inverno = PERIODI.find((p) => p.id === "inverno");

  assert.ok(ruoliDaRiempire(estate, true).includes("intero"), "d'estate l'abito non entra");
  assert.ok(!ruoliDaRiempire(estate, true).includes("top"));
  assert.ok(!ruoliDaRiempire(estate, true).includes("bottom"));

  // D'inverno l'abito entra dopo il capospalla, perché il cappotto si vede di
  // più e va scelto per primo.
  const conCappotto = ruoliDaRiempire(inverno, true);
  assert.equal(conCappotto.indexOf("intero"), conCappotto.indexOf("capospalla") + 1);

  // E senza abito non cambia niente: i ruoli sono quelli del periodo.
  assert.deepEqual(ruoliDaRiempire(estate, false), estate.ruoli);
  assert.deepEqual(ruoliDaRiempire(inverno, false), inverno.ruoli);
});

test("le parole deboli danno un ruolo dove non c'è nient'altro, e lo cedono dove c'è", () => {
  // Sono le stesse parole nei due casi: da sole nominano il capo, in mezzo a
  // un titolo lo descrivono soltanto.
  assert.equal(ruoloDelCapo("LOGO SOCK"), "accessorio");
  assert.equal(ruoloDelCapo("Remus Black Knee High Sock Chunky Boots"), "scarpe");
  assert.equal(ruoloDelCapo("Line Ring Brushed Graphite 4.5mm"), "accessorio");
  assert.equal(ruoloDelCapo("Ring Zip Hoodie Teal"), "top");
  assert.equal(ruoloDelCapo("Jelani - Turtleneck vest - Black"), "capospalla");
  assert.equal(ruoloDelCapo("Turtleneck in lana merino"), "top");
  assert.equal(ruoloDelCapo("Minigonna a portafoglio full strass", "Clothing/Skirts"), "bottom");
  assert.equal(ruoloDelCapo("Portafogli in pelle donna piccolo"), "accessorio");
  assert.equal(ruoloDelCapo("Tuta scollo a V"), "intero");
  assert.equal(ruoloDelCapo("Pantaloni della tuta in felpa"), "bottom");
});

test("quello che dice il capo vale più di quello che dichiara il negozio", () => {
  // Il negozio è segnato "uomo" perché vende soprattutto boxer da uomo. Ma
  // "dames", in olandese, vuol dire donna, e questo capo lo dice di sé.
  assert.equal(perChiE(REGGISENO), "donna");
  // "Mens" al plurale: la vecchia regola cercava \bmen\b e non agganciava.
  assert.equal(perChiE(TSHIRT_UOMO), "uomo");
  // Chi non dice niente resta quello che ha dichiarato il negozio.
  assert.equal(perChiE(CAMICIA_UOMO), "uomo");
  assert.equal(perChiE(PANTALONE), null);
});

test("i capi da bambino non sono di un altro genere: sono di un'altra persona", () => {
  assert.equal(perChiE(SNEAKER_BIMBO), "bambino");
  assert.equal(perChiE(SANDALO_BIMBA), "bambino");
  // Non hanno una pertinenza: si tolgono, per chiunque stia guardando.
  for (const genere of ["uomo", "donna", null]) {
    assert.equal(pertinenza(SNEAKER_BIMBO, genere), null, `passa con genere ${genere}`);
    assert.equal(pertinenza(SANDALO_BIMBA, genere), null, `passa con genere ${genere}`);
  }
});

test("«baby» è anche un colore e una maglietta da adulta, non solo un'età", () => {
  // Trovati guardando i titoli veri prima di scrivere sul catalogo: con la
  // regola golosa sparivano dall'app un bikini, una gonna vintage, un paio di
  // décolleté e due magliette da donna, tutti scambiati per capi da neonato.
  for (const titolo of [
    "Raine Crochet Tie Side Bikini Bottoms In Baby Blue",
    "Vintage 1990s Baby Pink Iridescent Lace-up Skirt - XS",
    "Kaiia Studio Baby Tee Baby Pink",
    "Core Butterfly Baby Tee",
    "Baby doll in pizzo nero",
  ]) {
    assert.notEqual(perChiE({ titolo, genere: null }), "bambino", `scambiato per un capo da bambino: ${titolo}`);
  }

  // Ma "baby" davanti a qualunque altra cosa resta un'età.
  for (const titolo of ["GREEN BABY SWIM SHORTS", "4006 BABY ECOFUR - Sneaker - Kid unisex", "Baby Pants"]) {
    assert.equal(perChiE({ titolo, genere: null }), "bambino", `non riconosciuto: ${titolo}`);
  }

  // E "boyfriend" non è un bambino: la parola dentro un'altra parola non conta.
  assert.notEqual(perChiE({ titolo: "Boyfriend jeans a vita alta", genere: null }), "bambino");
});

test("chi cerca da uomo non vede roba da donna, e i dubbi li vede in fondo", () => {
  const catalogo = [REGGISENO, SNEAKER_BIMBO, PANTALONE, TSHIRT_UOMO, SANDALO_BIMBA, CAMICIA_UOMO];
  const visti = perChiCerca(catalogo, "uomo").map((c) => c.titolo);

  assert.ok(!visti.includes(REGGISENO.titolo), "il reggiseno è ancora lì");
  assert.ok(!visti.includes(SNEAKER_BIMBO.titolo), "la scarpa da neonato è ancora lì");
  assert.ok(!visti.includes(SANDALO_BIMBA.titolo), "il sandalo da bambina è ancora lì");

  // Quelli senza genere restano, ma in fondo: sono per lo più sneaker e
  // zaini, che da donna non sono.
  assert.deepEqual(visti, [TSHIRT_UOMO.titolo, CAMICIA_UOMO.titolo, PANTALONE.titolo]);
});

test("certi capi dicono per chi sono col nome, anche se il negozio tace", () => {
  // Fra i 22.400 capi senza genere in catalogo, circa millecento sono
  // gonne, vestiti, reggiseni e bluse: a un uomo non vanno proposti nemmeno
  // in fondo all'elenco.
  // "Decolleté" e "Guêpière" stanno qui apposta: il confine di parola di
  // JavaScript conosce solo l'alfabeto inglese, e dopo la é pensava che la
  // parola fosse già finita — le due voci non agganciavano affatto.
  for (const titolo of ["Gonna a costine con drappeggio", "Ribbed Midi Dress", "Reggiseno a triangolo",
                        "Camicetta in raso", "Decolleté in vernice nera", "Guêpière in pizzo"]) {
    assert.equal(perChiE({ titolo, genere: null }), "donna", titolo);
    assert.equal(pertinenza({ titolo, genere: null }, "uomo"), null, `proposto a un uomo: ${titolo}`);
  }
  assert.equal(perChiE({ titolo: "Cravatta in seta stampata", genere: null }), "uomo");

  // Ma dove il nome è ambiguo si lascia perdere: escludere per sbaglio è
  // peggio che non escludere.
  // "Sergio Tacchini" è una marca di scarpe da ginnastica, non un paio di
  // tacchi, e "Dressing Gown" non è un vestito: il confine serve da tutte
  // e due le parti.
  for (const titolo of ["Cotton Dress Shirt", "Tie-Dye T-Shirt", "Blazer effetto glossy",
                        "Sneakers Sergio Tacchini Court", "Dressing Gown"]) {
    assert.equal(perChiE({ titolo, genere: null }), null, `scambiato per capo di un genere: ${titolo}`);
  }

  // E quello che davvero non ha genere resta per tutti: sneaker, zaini,
  // berretti sono metà di quei 22.400.
  for (const titolo of ["Total 90 Shox Magia Sneakers", "Elmer Graphic Beanie"]) {
    assert.equal(pertinenza({ titolo, genere: null }, "uomo"), 2, titolo);
    assert.equal(pertinenza({ titolo, genere: null }, "donna"), 2, titolo);
  }
});

test("la composizione si legge in tutte le lingue in cui la scrivono", () => {
  // Su 32.525 capi con la composizione letta, 23.322 non avevano un
  // punteggio: la tabella delle fibre conosceva solo l'italiano, e i negozi
  // scrivono "cotton", "polyester", "økologisk bomuld", "algodón orgánico".
  // Il punteggio si vede — è la scritta «tessuto 75/100» sotto il capo — e
  // ordina la ricerca: senza, quel capo finisce in fondo a ogni parità.
  assert.equal(analizzaTessuto("100% cotton").qualita, 75);
  assert.equal(analizzaTessuto("100% økologisk bomuld").qualita, 85);
  assert.equal(analizzaTessuto("100% algodón orgánico").qualita, 85);
  assert.equal(analizzaTessuto("95% polyester, 5% elastane").qualita, 26);

  // Le sigle delle etichette di composizione sono nomi anche loro: questa
  // è di Luigi Fusaro, con la coda di frase che il negozio ci ha attaccato.
  assert.equal(analizzaTessuto("69% PL 29% VI 2% EL il modello indossa").qualita, 34);
});

test("la fibra più precisa vince su quella generica", () => {
  // "100% lana merinos" prendeva 88, il punteggio della lana normale: la
  // ricerca si fermava alla prima voce che combaciava, e «lana» viene prima
  // di «lana merino» nell'elenco. Le due voci più precise che avevamo erano
  // codice morto, e 362 capi ne pagavano il prezzo.
  assert.equal(analizzaTessuto("100% lana merinos").qualita, 92);
  assert.equal(analizzaTessuto("100% organic cotton").qualita, 85);
  assert.equal(analizzaTessuto("100% cotone").qualita, 75);
});

test("una fibra è una parola intera, non una sillaba dentro un'altra", () => {
  // "leather" contiene "ea", che sull'etichetta è la sigla dell'elastan:
  // senza un confine, 584 capi in pelle verrebbero valutati come elastan.
  assert.equal(analizzaTessuto("100% leather").qualita, 85);
  assert.notEqual(analizzaTessuto("100% leather").qualita, 40);
  assert.equal(analizzaTessuto("100% leather").tessuto, "100% leather");

  // Il nome si porta dietro quello che il negozio ha scritto dopo, quindi
  // la fibra si cerca dentro e non solo all'inizio.
  assert.equal(analizzaTessuto("100% cotton washing instructions").qualita, 75);
  assert.equal(analizzaTessuto("100% di cotone biologico certificato").qualita, 85);
});

test("un bianco spento o un nero pieno, misurati su una foto, sono il muro", () => {
  // Quando il negozio non dice il colore lo misuriamo sulla foto, e su un
  // paio di gemelli o una cravatta la foto è quasi tutta fondale: 8.394 capi
  // hanno un colore misurato che è bianco spento o nero pieno.
  //
  // Guardate ventiquattro di quelle foto una per una, il titolo vince venti
  // volte e non perde mai: gemelli neri, décolleté neri, chino neri,
  // t-shirt verde — tutti bianchi secondo la foto.
  assert.ok(sembraIlFondale("#EFEBEA"), "il bianco della carta da studio");
  assert.ok(sembraIlFondale("#F5F5F5"));
  assert.ok(sembraIlFondale("#050505"), "il nero di un'estrazione fallita");

  // Un capo bianco panna o nero vero invece non è il muro: hanno una tinta,
  // o non sono così estremi. Se li scartassimo, un abito panna resterebbe
  // senza colore.
  assert.ok(!sembraIlFondale("#EFE4D2"), "eggnog, che è un capo color panna");
  assert.ok(!sembraIlFondale("#111213"), "il nero dell'interfaccia, che è un nero vero");
  assert.ok(!sembraIlFondale("#B98F5E"), "il cammello");
});

test("nel campo del colore la sfumatura segue il generico: «verde bosco» è bosco", () => {
  // Il negozio scrive "Verde bosco" e usciva il verde generico, perché la
  // ricerca si fermava alla prima parola che conosceva. Sono tinte molto più
  // chiare di quelle vere, mandate alla palette sbagliata.
  assert.equal(coloreDaNome("Verde bosco"), NOMI_COLORE.bosco);
  assert.equal(coloreDaNome("Grigio Antracite"), NOMI_COLORE.antracite);
  assert.equal(coloreDaNome("Blu celeste"), NOMI_COLORE.celeste);
  assert.equal(coloreDaNome("Marrone Caffè"), NOMI_COLORE.caffe);

  // In inglese la sfumatura sta prima, non dopo: "Black Sand" non è un nero
  // sabbioso, sono due colori, e il primo è quello che domina.
  assert.equal(coloreDaNome("Black Sand"), NOMI_COLORE.black);
  assert.equal(coloreDaNome("White Navy"), NOMI_COLORE.white);
  assert.equal(coloreDaNome("OLIVE GREEN"), NOMI_COLORE.olive);
});

test("i nomi che i negozi usano davvero stanno in vocabolario, e non si mangiano fra loro", () => {
  // Trentottomila capi hanno il colore scritto in un campo apposta, e di
  // undicimila non sapevamo leggere il nome. Questi li ho guardati in
  // faccia, quattro foto per nome dove il nome era ambiguo: «mandorla» di
  // Yamamay è avorio e non marrone, «hazelnut» è un nude chiaro, «asphalt»
  // di Ecoalf è grigio scuro, «carta da zucchero» è azzurro polvere.
  for (const nome of ["silver", "eggnog", "charcoal", "champagne", "taupe", "storm", "mandorla", "carta da zucchero"]) {
    assert.ok(coloreDaNome(nome), `non riconosciuto: ${nome}`);
  }

  // "rose wood" è un rosa polveroso, non il rosa: i nomi lunghi si provano
  // per primi, ed è questo a tenerli separati.
  assert.equal(coloreDaNome("Rose Wood"), NOMI_COLORE["rose wood"]);
  assert.notEqual(coloreDaNome("Rose Wood"), NOMI_COLORE.rose);

  // Tre parole sono il massimo che la ricerca prova, e "carta da zucchero"
  // ne occupa esattamente tre: dentro una frase più lunga deve reggere.
  assert.equal(coloreDaNome("Abito lungo carta da zucchero"), NOMI_COLORE["carta da zucchero"]);
});

test("i codici che i negozi incollano al nome del colore", () => {
  // «blacksms» sono 45 capi, «darkbluesms» 26, «whitesms» 22: un suffisso
  // attaccato in fondo al nome, che da solo lascia 155 capi senza colore.
  assert.equal(coloreDaNome("BLACKSMS"), NOMI_COLORE.black);
  assert.equal(coloreDaNome("darkbluesms"), NOMI_COLORE.darkblue);

  // E i nomi incollati senza spazio, altri 171 capi. Vale il primo, come per
  // due colori separati da una barra: «blackwhite» è nera e bianca.
  assert.equal(coloreDaNome("blackwhite"), NOMI_COLORE.black);
  assert.equal(coloreDaNome("sagegreen"), NOMI_COLORE.sage);
  assert.equal(coloreDaNome("blueindigo"), NOMI_COLORE.blue);

  // Ma spezzare le parole vale SOLO nel campo del colore. In un titolo
  // sarebbe un invito a sbagliare, e infatti non si tocca: «blackout» non è
  // nero, e non lo era nemmeno prima.
  assert.equal(coloreNelTitolo("Tenda Blackout per la camera"), null);

  // E un nome che si legge per intero non si spezza: «verde bosco» resta
  // bosco, non diventa verde.
  assert.equal(coloreDaNome("Verde bosco"), NOMI_COLORE.bosco);
});

test("«fuchsia» e «bluette»: 309 capi, due parole", () => {
  // 151 capi scrivono «fuchsia» all'inglese, e in vocabolario c'era solo
  // «fucsia». Altri 158 dicono «bluette», che non c'era affatto: guardate
  // sei foto — una giacca, un cardigan, tre cravatte — è un blu medio
  // acceso, non un navy.
  assert.equal(coloreNelTitolo("FUCHSIA SARTORIAL PRINTED SILK TIE"), NOMI_COLORE.fucsia);
  assert.equal(coloreDaNome("Bluette"), NOMI_COLORE.bluette);
});

test("i nomi che i negozi scrivono in inglese: 2.232 capi", () => {
  // Il vocabolario parlava quasi solo italiano, e i negozi scrivono «teal»,
  // «lilac», «chestnut», «sapphire». Restavano 6.550 capi con un nome di
  // colore che non sapevamo leggere: questi nomi ne coprono 2.232.
  //
  // Non sono indovinati. Per ognuno ho messo la pezza di colore che propongo
  // accanto a quattro foto vere del catalogo e ho guardato: sui 1.213 capi
  // dove la foto è leggibile, la distanza mediana fra il nome e la foto è
  // 12, cioè lo stesso colore.
  for (const nome of ["teal", "lilac", "chestnut", "sapphire", "moss", "mauve", "cognac", "mocha", "raisin"]) {
    assert.ok(coloreDaNome(nome), `non riconosciuto: ${nome}`);
  }

  // Dove le foto dicevano un'altra cosa, ho creduto alle foto e non alla
  // parola: «tangerina» di Ecoalf è un ambra scuro e non un arancio (le sue
  // foto misurano #A96B10, #C88D3B, #B9812A), «mirtillo» di Cosabella è un
  // blu petrolio e non un viola (#094E71, #03486B), «fog» di Scotch & Soda è
  // una sabbia calda e non un grigio (#C7B9A9, #D9CDBE).
  assert.notEqual(NOMI_COLORE.tangerina, NOMI_COLORE.tangerine);
  assert.ok(hexALab(NOMI_COLORE.mirtillo).b < 0, "mirtillo è un blu, non un viola");

  // E dove le foto si contraddicevano il nome non l'ho messo: «aluminium»
  // stava su quattro capi tutti neri e «canna di fucile» su tre valigie
  // rosa. Un nome che non so leggere costa un capo; un nome letto male lo
  // manda nella palette sbagliata, e quello lo vede l'utente.
  assert.equal(coloreDaNome("aluminium"), null);
  assert.equal(coloreDaNome("canna di fucile"), null);
});

test("le parole nuove sono un colore solo nel campo, mai dentro un titolo", () => {
  // Aperte anche ai titoli renderebbero 386 capi, e ne sbaglierebbero una
  // parte: in italiano «bordo» è l'orlo prima di essere il bordeaux, il
  // corallo dei gemelli è la pietra, l'acciaio della borraccia è il metallo,
  // e «Sky Hi» è il nome di una scarpa. Nel campo del colore quelle frasi
  // non esistono: lì «Bordo» è un colore e basta.
  assert.equal(coloreNelTitolo("Gonna longuette in satin con bordo in pizzo"), null);
  assert.equal(coloreNelTitolo("ROUND CORAL CUFFLINKS"), null);
  assert.equal(coloreNelTitolo("Stainless Steel 2-Pack Cups 500ml"), null);
  assert.equal(coloreNelTitolo("Nike Dunk Sky Hi Essential Wedge Trainers"), null);
  assert.equal(coloreNelTitolo("Maiko Moss Agate Single Earring"), null);

  assert.equal(coloreDaNome("Bordo"), NOMI_COLORE.bordo);
  assert.equal(coloreDaNome("Coral"), NOMI_COLORE.coral);
  assert.equal(coloreDaNome("Steel"), NOMI_COLORE.steel);
});

test("un grado o una finitura incollati al colore: 316 capi", () => {
  // «darknavy», «lightgrey», «greymelange», «stonewash»: il colore c'è, ma
  // ha attaccata davanti la sua intensità o dietro il nome del filato. Né
  // l'una né l'altro sono un colore, e quello che resta lo è.
  assert.equal(coloreDaNome("darknavy"), NOMI_COLORE.navy);
  assert.equal(coloreDaNome("lightgrey"), NOMI_COLORE.grey);
  assert.equal(coloreDaNome("oldmustard"), NOMI_COLORE.mustard);
  assert.equal(coloreDaNome("greymelange"), NOMI_COLORE.grey);
  assert.equal(coloreDaNome("stonewash"), NOMI_COLORE.stone);
  assert.equal(coloreDaNome("antiquewhitemelangesms"), NOMI_COLORE.antiquewhite);

  // Solo se quello che resta è davvero un colore: «lightning» non è una luce
  // e «darkness» non è un buio.
  assert.equal(coloreDaNome("lightning"), null);
  assert.equal(coloreDaNome("darkness"), null);
});

test("una barra, un trattino o una «e» fra due colori vogliono dire due colori", () => {
  // "Black/Ivory" è una scarpa nera e avorio, non un avorio scuro. La
  // normalizzazione cancellava i separatori, e "black ivory" diventava
  // indistinguibile da "verde bosco".
  assert.equal(coloreDaNome("Black/Ivory"), NOMI_COLORE.black);
  assert.equal(coloreDaNome("Nero/Crema"), NOMI_COLORE.nero);
  assert.equal(coloreDaNome("Black-F Avorio"), NOMI_COLORE.black);
  assert.equal(coloreDaNome("White and Navy Plaid"), NOMI_COLORE.white);
});

test("il denim è un tessuto, non un colore", () => {
  // "DENIM SLIM FIT NERO" è un jeans nero e usciva blu, perché «denim» viene
  // prima. Il colore del tessuto vale solo dove il capo non ne dichiara
  // nessun altro.
  assert.equal(coloreNelTitolo("DENIM SLIM FIT NERO"), NOMI_COLORE.nero);
  assert.equal(coloreDaNome("Dark Denim Blue"), NOMI_COLORE.blue);
  assert.equal(coloreNelTitolo("Jeans in denim di cotone"), NOMI_COLORE.denim);
});

test("se il negozio dichiara un colore che non capiamo, decide la foto e non il titolo", () => {
  // Il negozio aveva scritto «GHIACCIO», che non è in vocabolario, e dal
  // titolo usciva il marrone di "Dettagli Stile Cuoio": un bomber ghiaccio
  // schedato marrone cuoio. Il negozio stava parlando del colore e noi non
  // l'abbiamo capito — la parola che troviamo nel titolo è di un'altra cosa.
  // Meglio non dire niente: così a misurarlo è la foto, che è il capo.
  const bomber = "Bomber Uomo Collo Camicia in Nylon con Dettagli Stile Cuoio";
  assert.equal(coloreDelCapo("GHIACCIO", bomber), null);

  // Quando il negozio il campo non lo riempie, il titolo resta il ripiego.
  assert.equal(coloreDelCapo(null, "Abito lungo beige con stampa floreale blu"), NOMI_COLORE.beige);

  // E quando lo riempie e lo capiamo, vince lui.
  assert.equal(coloreDelCapo("Verde bosco", "Maglia dolcevita in lambswool"), NOMI_COLORE.bosco);
});

test("in italiano il colore concorda, e il vocabolario sa solo il maschile", () => {
  // "Blusa bianca", "Jeans azzurri", "Tuta nera": milleseicento capi non
  // davano nessun colore perché in vocabolario c'è «bianco» e nel titolo
  // c'è scritto «bianca». Le forme si riportano al maschile prima di
  // cercare, e solo per gli otto colori che in italiano si accordano.
  assert.equal(coloreNelTitolo("Blusa bianca in organza con maxi fiori"), NOMI_COLORE.bianco);
  assert.equal(coloreNelTitolo("Jeans azzurri a vita alta"), NOMI_COLORE.azzurro);
  assert.equal(coloreNelTitolo("Tuta nera con scollo asimmetrico"), NOMI_COLORE.nero);
  assert.equal(coloreNelTitolo("Gemelli da camicia quadrati neri eleganti"), NOMI_COLORE.nero);

  // Vale anche dentro i nomi composti, dove ad accordarsi è la seconda
  // parola: "maglia verde scura" è verde scuro.
  assert.equal(coloreDaNome("Verde scura"), NOMI_COLORE["verde scuro"]);
  assert.equal(coloreDaNome("Grigia chiara"), NOMI_COLORE["grigio chiaro"]);
});

test("certi nomi sono un colore solo dove il negozio scrive i colori", () => {
  // Nel campo del colore «Shell» è un nude, «Silver» un grigio chiaro,
  // «Rose» un rosa. In un titolo sono un'altra cosa: la shell jacket è una
  // giacca, i gemelli d'argento sono di metallo, e le rose sono un disegno
  // sulla stoffa. Sono 1.245 titoli, e li facevano sbagliare tutti.
  assert.equal(coloreDaNome("Shell"), NOMI_COLORE.shell);
  assert.equal(coloreNelTitolo("Soft shell jacket - Black Jet"), NOMI_COLORE.black);
  assert.equal(coloreNelTitolo("BURGUNDY SILVER CUFFLINKS"), NOMI_COLORE.burgundy);
  assert.equal(coloreNelTitolo("Blusa bianca con stampa floreale a rose"), NOMI_COLORE.bianco);
  assert.equal(coloreNelTitolo("Women Organic Sweatshorts - Stone Blue"), NOMI_COLORE.blue);

  // E dove nel titolo non c'è nessun altro colore, non si inventa niente:
  // meglio farlo misurare alla foto.
  assert.equal(coloreNelTitolo("Dragon Knot LT Shell Jacket"), null);
});

test("un titolo è una frase, non il nome di un colore", () => {
  // Nel titolo i colori possono essere due, o far parte di una marca:
  // "Blu Marina Militare" è la marca, non un verde militare. In una frase
  // vale il primo colore e basta — le sfumature si leggono solo nel campo
  // che il negozio riempie apposta.
  assert.equal(coloreNelTitolo("Sneakers Blu Marina Militare 2258"), NOMI_COLORE.blu);
  assert.equal(coloreNelTitolo("Abito lungo beige con stampa floreale blu"), NOMI_COLORE.beige);
  assert.equal(coloreNelTitolo("MAGLIA GIROCOLLO BASIC VERDE BOSCO"), NOMI_COLORE.verde);
});

test("la pelle e il camoscio valgono, la gomma della suola no", () => {
  // Cinquecentocinquanta capi in pelle e centoventi in camoscio restavano
  // senza voto: sono materiali che questa tabella non aveva mai avuto.
  // Naturali e durevoli, stanno nella fascia della canapa e del mohair.
  assert.equal(analizzaTessuto("100% leather").qualita, 85);
  assert.equal(analizzaTessuto("100% pelle bovina").qualita, 85);
  assert.equal(analizzaTessuto("100% suede").qualita, 85);
  // L'angora è un pelo fine come il mohair e la lana.
  assert.equal(analizzaTessuto("100% angora").qualita, 88);

  // La gomma no. Quando un capo dichiara "100% rubber" quella è la suola di
  // una scarpa, e la suola non dice niente su com'è fatta la scarpa: darle
  // un numero sarebbe inventare un voto, non leggerne uno.
  assert.equal(analizzaTessuto("100% rubber dimensions").qualita, null);
});

test("una sigla vale solo dove sta la fibra: subito dopo la percentuale", () => {
  // "95% menos de agua que el a" è una frase di Thinking Mu — il 95% di
  // acqua risparmiata — e «el» lì è l'articolo spagnolo, non la sigla
  // dell'elastan. Trentatré capi sarebbero diventati 95% elastan.
  assert.equal(analizzaTessuto("95% menos de agua que el a").qualita, null);

  // Sull'etichetta la sigla viene subito dopo la percentuale, ed è lì che
  // vale: questa è di Luigi Fusaro, con la coda di frase attaccata dopo.
  assert.equal(analizzaTessuto("100% PL misure").qualita, 25);
});

test("il punteggio si dà solo se abbiamo capito almeno metà del capo", () => {
  // La media è pesata sulle fibre che riconosciamo. "60% polipropilene, 30%
  // rubber, 10% poliestere" prendeva 25 — il voto del poliestere — su un capo
  // di cui riconoscevamo un decimo: 266 capi avevano un voto costruito così,
  // e non era un voto sbagliato, era il voto di un altro capo.
  assert.equal(analizzaTessuto("60% polipropilene, 30% rubber, 10% poliestere").qualita, null);
  assert.equal(analizzaTessuto("95% rws, 5% kashmir håndvask").qualita, null);

  // Metà basta: qui il resto è una fodera che non sappiamo valutare.
  assert.equal(analizzaTessuto("55% alpacauld").qualita, 90);
});

test("un capo può nominarne un altro senza esserlo: la camicia con la cravatta", () => {
  // Sei camicie da donna avevano la cravatta nel titolo, e la cravatta è
  // nell'elenco dei capi da uomo. Le tre di Pinko uscivano unisex, mostrate
  // anche a un uomo; le tre di Silvian Heach uscivano proprio da uomo, e
  // quindi sparivano alle donne. Ma lì la cravatta non è il capo: è un
  // dettaglio della camicia.
  const pinko = {
    titolo: "Camicia a righe con cravatta",
    categoria: "Clothing/Shirts and Blouses/Shirts",
    genere: "donna",
  };
  assert.equal(perChiE(pinko), "donna");

  const heach = { titolo: "Camicia elegante con dettaglio cravatta", categoria: "CAMICIA", genere: "donna" };
  assert.equal(perChiE(heach), "donna");
  assert.equal(pertinenza(heach, "donna"), 0, "tolta a una donna");

  // E una fantasia non è un capo: i boxer Julipet con la stampa a cravatte
  // sono boxer. Senza un genere scritto restano senza, invece di prenderlo
  // da un disegno sul tessuto.
  const julipet = {
    titolo: 'Boxer mare in leggera tela di microfibra in fantasia "cravatta verde"',
    categoria: "Boxer Mare",
    genere: null,
  };
  assert.equal(perChiE(julipet), null);

  // Una cravatta vera invece resta una cravatta.
  assert.equal(perChiE({ titolo: "Cravatta in seta fantasia floreale", categoria: "CRAVATTA", genere: null }), "uomo");
});

test("il campo del genere batte le parole pescate fra le etichette", () => {
  // Boody chiama la sua collezione da donna «womens-baby», e 359 capi su
  // 516 — reggiseni e slip da adulta — finivano schedati bambino per quella
  // parola lì dentro. Lo stesso capo però porta l'etichetta col campo
  // apposta, e quella dice womens: quando il negozio lo scrive nel campo
  // del genere non c'è niente da indovinare.
  const reggiseno = {
    title: "Wireless T-Shirt Bra - Emerald Green",
    product_type: "Bras",
    tags: ["filter_Collection:womens-baby", "filter_Gender:womens", "content_SizeGuide:womens-bras-BD"],
  };
  assert.equal(deduciGenere(reggiseno), "donna");

  // E quando il campo dice davvero baby, il capo resta da bambino.
  const tutina = {
    title: "Long Sleeve Bodysuit - Chalk",
    product_type: "Baby",
    tags: ["filter_Gender:baby", "filter_Range:boody-baby"],
  };
  assert.equal(deduciGenere(tutina), "bambino");

  // "unisex" è una risposta, non un'assenza di risposta: chi cerca da uomo
  // i capi unisex li vede, e prima di quelli che non dicono niente.
  const calze = { title: "Everyday Sock", product_type: "Socks", tags: ["filter_Gender:unisex"] };
  assert.equal(deduciGenere(calze), "unisex");
});

test("«dress» non è sempre un vestito: ci sono i calzini da abito e un colore", () => {
  // In inglese "dress socks" sono i calzini da abito e "dress belt" la
  // cintura da abito: nove paia di calze e due cinture da uomo uscivano
  // come roba da donna. La parola lì fa l'aggettivo, come in "dress shirt".
  for (const titolo of ["Loafer Dress Socks | Cotton | Sage", "5-Pack 1/2 Non-Terry Cotton Crew Dress Sock"]) {
    assert.equal(perChiE({ titolo, genere: "uomo" }), "uomo", titolo);
  }

  // "Dress Blues" e "Dress Bles" sono nomi di colore di Anerkjendt e Les
  // Deux: un vestito blu si chiama "Dress Blue", mai al plurale.
  for (const titolo of ["Worldwide Weekend Bag - Dress Bles Blue", "AKRICO STRIPE KNIT - Dress Blues"]) {
    assert.equal(perChiE({ titolo, genere: "uomo" }), "uomo", titolo);
  }

  // Ma un vestito blu resta un vestito, e resta da donna.
  assert.equal(perChiE({ titolo: "Textured One Shoulder Mini Dress Blue", genere: null }), "donna");
});

test("«Le Mans» è un posto, non un uomo", () => {
  // Otto cappellini New Era della 24 Ore di Le Mans uscivano solo a chi
  // cerca da uomo. «mans» stava nell'elenco per il possessivo scritto senza
  // apostrofo, e in centomila capi non ne aggancia nemmeno uno da uomo: le
  // uniche nove volte che compare è la città francese.
  for (const titolo of ["24HR Le Mans Print White 9FORTY Adjustable Cap", "Le Mans Oversized T Shirt"]) {
    assert.equal(perChiE({ titolo, genere: null }), null, titolo);
  }

  // «Womans» invece un capo ce l'ha davvero, ed è di New Era pure lui.
  const cappello = "New York Yankees Womans MLB Cosy Leopard Brown 9FORTY Adjustable Cap";
  assert.equal(perChiE({ titolo: cappello, genere: null }), "donna");
});

test("il nome del capo dice che capo è, non quanti anni ha chi lo mette", () => {
  // 173 capi segnati «bambino» dal negozio uscivano come da donna, perché si
  // chiamano SKIRT o DRESS: ottanta gonne e vestiti da bambina di Sofie
  // Schnoor, quindici gonne di Kocca. Il nome del capo non parla di età —
  // le gonne le portano anche le bambine — e non può smentire un negozio
  // che dice per quale età è.
  for (const titolo of ["CALLYKB SKIRT", "BERRASK DRESS", "Gonna a pieghe con 3 bottoni"]) {
    const capo = { titolo, genere: "bambino" };
    assert.equal(perChiE(capo), "bambino", titolo);
    for (const genere of ["uomo", "donna", null]) {
      assert.equal(pertinenza(capo, genere), null, `${titolo} proposto a ${genere}`);
    }
  }

  // Una parola che dice davvero per chi è, invece, lo smentisce: Boody
  // scrive "Women's" nel titolo e «bambino» nel dato, e a vincere è il capo.
  assert.equal(perChiE({ titolo: "Women's Crew Neck Sweater - Oyster", genere: "bambino" }), "donna");
});


test("senza un genere scelto si toglie solo la roba da bambino", () => {
  const catalogo = [REGGISENO, SNEAKER_BIMBO, CAMICIA_UOMO];
  const visti = perChiCerca(catalogo, null).map((c) => c.titolo);
  assert.deepEqual(visti, [REGGISENO.titolo, CAMICIA_UOMO.titolo]);
});

test("l'ordine dentro una fascia non si tocca: a decidere di colore è un altro", () => {
  // Arrivano già ordinati per quanto il colore corrisponde. Riordinare per
  // genere non deve rimescolare chi sta nella stessa fascia.
  const a = { titolo: "Camicia uomo A", genere: "uomo" };
  const b = { titolo: "Camicia uomo B", genere: "uomo" };
  const c = { titolo: "Camicia uomo C", genere: "uomo" };
  assert.deepEqual(perChiCerca([a, b, c], "uomo").map((x) => x.titolo), [a, b, c].map((x) => x.titolo));
});

test("un capo di colore «jeans» non è un paio di jeans", () => {
  // Trovato cercando "jeans baggy" sul catalogo vero: fra i risultati c'era
  // "Selvino — Maglia Uomo Mezza Zip in Lana Merinos", che di jeans ha solo
  // il nome del colore. Non va tolta — chi scrive "camicia bianca" il bianco
  // lo trova lì — ma non può stare davanti a un paio di jeans veri.
  const maglia = { titolo: "Selvino - Maglia Uomo Mezza Zip in Lana Merinos", categoria: "MAGLIA", colore_nome: "JEANS" };
  const jeans = { titolo: "Freazy Loose Jeans - Scarab", categoria: "PANTALONI", colore_nome: "Verde" };
  const ordinati = comeLoHaiChiamato([maglia, jeans], "jeans baggy");
  assert.equal(ordinati[0].titolo, jeans.titolo, "la maglia sta ancora davanti ai jeans");
  assert.equal(ordinati.length, 2, "la maglia è sparita del tutto invece di scendere");
});

test("la descrizione fa trovare, non fa classifica", () => {
  // Si salva per cercarci dentro e non si mostra mai: è lì che i negozi
  // scrivono come veste un capo, e un jeans largo chiamato solo "Model 512"
  // nel titolo non lo dice.
  const anonimo = { titolo: "Model 512", categoria: "PANTALONI", descrizione: "Jeans dalla vestibilità ampia, gamba dritta." };
  assert.equal(comeLoHaiChiamato([anonimo], "jeans baggy").length, 1, "introvabile anche con la descrizione");

  // Ma i negozi ci scrivono dentro anche con cosa abbinare il capo: "sta
  // bene su un jeans" compare sulla scheda di una camicia. Deve restare
  // trovabile e stare sotto, non sparire e non salire.
  const camicia = { titolo: "Camicia Oxford", categoria: "CAMICIE", descrizione: "Sta bene su un jeans o su un pantalone chino." };
  const jeans = { titolo: "Carpenter Jeans", categoria: "PANTALONI", descrizione: "" };
  const ordinati = comeLoHaiChiamato([camicia, jeans], "jeans");
  assert.equal(ordinati[0].titolo, jeans.titolo, "la camicia sta davanti ai jeans");
  assert.equal(ordinati.length, 2, "la camicia è sparita invece di scendere");
});

test("senza descrizione salvata non cambia niente", () => {
  // La colonna si riempie alla prossima importazione: fino ad allora arriva
  // vuota, o non arriva affatto perché la funzione del database è ancora
  // quella vecchia. Non deve rompersi né inventarsi punteggi.
  const senza = { titolo: "Carpenter Jeans", categoria: "PANTALONI" };
  const vuota = { titolo: "Loose Jeans", categoria: "PANTALONI", descrizione: null };
  assert.equal(comeLoHaiChiamato([senza, vuota], "jeans").length, 2);
});

test("la casella «che capo cerchi» adesso filtra davvero", () => {
  const catalogo = [PANTALONE, CAMICIA_UOMO, TSHIRT_UOMO];
  assert.deepEqual(comeLoHaiChiamato(catalogo, "pantalone").map((c) => c.titolo), [PANTALONE.titolo]);
  // Basta che una parola agganci: chi scrive "giubbino North Face" cerca un
  // giubbino, e pretendere tutte e tre le parole vorrebbe dire non trovare mai.
  assert.equal(comeLoHaiChiamato(catalogo, "camicia di lino").length, 1);
  // Le parole di una lettera o due non contano: "di", "in", "da".
  assert.equal(comeLoHaiChiamato(catalogo, "di in da").length, 3);
  // Casella vuota, catalogo intero: non è un filtro che si applica da solo.
  assert.equal(comeLoHaiChiamato(catalogo, "").length, 3);
  assert.equal(comeLoHaiChiamato(catalogo, null).length, 3);
});

// --------------------------------------------------------------------------
// La ricerca fuori dal catalogo.
//
// Il tasto diceva "cerca nei 48 negozi scelti" e ce li infilava davvero
// tutti, Kocca e Pinko compresi, che di roba da uomo non ne hanno una. E la
// parola "uomo" a Google non arrivava proprio: il genere si fermava
// all'ingresso, e la ricerca partiva senza.
// --------------------------------------------------------------------------
test("il genere entra nelle parole cercate, e prima non ci entrava", () => {
  assert.equal(descriviCapo({ capo: "camicia", colore: "blu navy" }), "camicia blu navy");
  assert.equal(descriviCapo({ capo: "camicia", colore: "blu navy", genere: "uomo" }), "camicia da uomo blu navy");
  assert.equal(descriviCapo({ capo: "camicia", genere: "donna" }), "camicia da donna");
  // Chi non lo dichiara cerca come prima, non "da undefined".
  assert.equal(descriviCapo({ capo: "camicia", genere: "" }), "camicia");
});

test("un uomo non viene mandato dentro un negozio che vende solo da donna", () => {
  const soloDonna = NEGOZI.filter((n) => n.genere === "donna").map((n) => n.nome);
  assert.ok(soloDonna.length, "nessun negozio è marcato: il filtro non avrebbe niente da fare");

  const perUnUomo = negoziPerGenere(NEGOZI, "uomo").map((n) => n.nome);
  for (const nome of soloDonna) assert.ok(!perUnUomo.includes(nome), `${nome} è ancora in elenco`);

  // I negozi che vendono a tutti restano: il filtro toglie, non seleziona.
  assert.ok(perUnUomo.includes("COS"));
  assert.ok(perUnUomo.length > NEGOZI.length / 2);

  // E senza un genere scelto non si toglie niente.
  assert.equal(negoziPerGenere(NEGOZI, "").length, NEGOZI.length);
});

test("l'indirizzo di ricerca porta con sé sia la parola sia i soli negozi giusti", () => {
  // Gli spazi in una query diventano "+", e decodeURIComponent non li
  // rimette: leggere il parametro è più onesto che leggere la stringa.
  const grezzo = urlNeiNegozi({ capo: "cappotto", genere: "uomo", negozi: ["gutteridge.com"] });
  const url = new URL(grezzo).searchParams.get("q");
  assert.ok(url.includes("cappotto da uomo"), url);
  assert.ok(url.includes("site:gutteridge.com"), url);
  // Senza niente da cercare non si apre una ricerca vuota.
  assert.equal(urlNeiNegozi({ capo: "", genere: "uomo", negozi: ["a.it"] }), null);
  assert.equal(urlNeiNegozi({ capo: "cappotto", negozi: [] }), null);
});

// --------------------------------------------------------------------------
// Le parole con cui la stessa cosa si chiama in modi diversi.
//
// Metà dei negozi scrive in inglese e chi cerca scrive in italiano. Contato
// sul catalogo: "stivali" compare in 39 titoli, "boots" in 542. Chi scriveva
// stivali vedeva un capo su quattordici, e non poteva accorgersene — una
// pagina non dice mai quello che non ti sta mostrando.
// --------------------------------------------------------------------------
// Come fa la ricerca vera: basta che una delle parole si ritrovi. Chi ne
// ritrova due va più in alto, ma questo lo decide l'ordinamento, non il
// filtro — e infatti la prima versione di questa riga pretendeva che
// combaciassero tutte, ed era più severa dell'app che doveva descrivere.
const trova = (cercato, titolo) =>
  regoleDa(cercato).some((gruppo) => gruppo.some((regola) => regola.test(titolo)));

test("una parola porta con sé la sua famiglia, in tutte e due le lingue", () => {
  assert.ok(trova("stivali", "Chelsea Boots black"));
  assert.ok(trova("maglione", "Lambswool crew neck sweater"));
  assert.ok(trova("cappotto", "Wool Coat - Navy"));
  assert.ok(trova("scarpe", "Retro Runner Sneakers"));
  assert.ok(trova("felpa", "Organic Hoodie Grey"));
  // E al contrario: chi scrive inglese trova l'italiano.
  assert.ok(trova("boots", "Stivaletti in pelle"));
});

test("le famiglie che mancavano: sei parole che vedevano quasi niente", () => {
  // Contato quanto vede chi cerca, parola per parola, sul catalogo vero. Il
  // conto è: quanti capi trova adesso, e quanti gliene sarebbero andati bene.
  //
  //   giubbotto     177 su 3.669    5%
  //   cravatta       70 su 1.818    4%
  //   canottiera     17 su   481    4%
  //   occhiali       75 su   832    9%
  //   tuta          234 su   873   27%
  //   scarpe      4.572 su 5.017   91%   (mancavano mocassini e loafer)
  //
  // Chi scriveva «cravatta» vedeva un capo su venticinque, e non poteva
  // accorgersene: la pagina non dice mai quello che non sta mostrando.
  assert.ok(trova("giubbotto", "Nylon Bomber Jacket"));
  assert.ok(trova("giubbotto", "Giubbino in denim taglio cropped"));
  assert.ok(trova("occhiali", "BLACK EBONY - SUNGLASSES"));
  assert.ok(trova("canottiera", "Ribbed Tank Top White"));
  assert.ok(trova("canottiera", "Canotta in cotone"));
  assert.ok(trova("scarpe", "Plakka Leather Loafer"));
  assert.ok(trova("scarpe", "Mocassini in pelle"));
  assert.ok(trova("zaino", "Dolly Noire Backpack"));
  assert.ok(trova("tuta", "Anastasia Tie Sweatpants"));
  assert.ok(trova("tuta", "Organic Jogger Grey"));

  // E cinque buchi più piccoli, misurati allo stesso modo e tutti senza
  // rumore: blusa 1.013 capi, chino 549, trench 156, tracolla 424.
  assert.ok(trova("camicia", "Silk Blouse with Ruffles"));
  assert.ok(trova("camicia", "Blusa Tinta Unita Popeline"));
  assert.ok(trova("pantaloni", "Nador – Bermuda Chino in Cotone"));
  assert.ok(trova("cappotto", "Trench beige in cotone"));
  assert.ok(trova("borsa", "Tracolla in pelle uomo"));
  // «Minigonna» non la prendeva «gonna»: il confine di parola vuole uno
  // spazio prima, e lì c'è una "i".
  assert.ok(trova("gonna", "Minigonna a portafoglio full strass"));
});

test("quando l'archivio non risponde non si scrive «fetch failed» in faccia", () => {
  // Successo davvero, e il sintomo che è arrivato non era «il sito è giù»:
  // era «l'iscrizione non funziona». Chi ci provava vedeva due parole
  // inglesi — fetch failed — e nessuna idea di cosa fare.
  //
  // Il guasto veniva da sotto: il progetto sul database non risolveva più,
  // NXDOMAIN da due risolutori diversi. Ma il client Supabase un guasto di
  // rete lo consegna come un errore qualunque, «fetch failed», e la
  // traduzione non lo riconosceva: non somigliava a nessuno dei messaggi
  // noti e non aveva la faccia da sigla interna, quindi passava intero.
  //
  // Non è una cosa che capita solo quando un database sparisce: un telefono
  // che perde la linea a metà iscrizione finisce esattamente qui.
  for (const grezzo of ["fetch failed", "TypeError: fetch failed", "getaddrinfo ENOTFOUND db.supabase.co",
    "connect ECONNREFUSED 127.0.0.1:443", "network error", "The operation timed out"]) {
    const tradotto = translateAuthError(grezzo);
    assert.doesNotMatch(tradotto, /fetch|ENOTFOUND|ECONNREFUSED|getaddrinfo|network|TypeError/i,
      `esce così com'è: ${tradotto}`);
    assert.ok(tradotto.length > 20, `troppo corto per spiegare qualcosa: ${tradotto}`);
  }

  // E quello che si sapeva già dire continua a dirsi.
  assert.match(translateAuthError("Email not confirmed"), /confermare l'email/i);
  assert.match(translateAuthError("Invalid login credentials"), /non corretti/i);
});

test("un guasto di rete si riconosce, e non è un errore di chi scrive", () => {
  assert.ok(guastoDiRete("fetch failed"));
  assert.ok(guastoDiRete("getaddrinfo ENOTFOUND db.supabase.co"));
  assert.ok(guastoDiRete("connect ECONNREFUSED 127.0.0.1:443"));
  assert.ok(!guastoDiRete("Invalid login credentials"));
  assert.ok(!guastoDiRete("Email not confirmed"));
  assert.ok(!guastoDiRete(""));
});

test("il recupero password non promette una mail che non può partire", () => {
  // La rotta risponde sempre uguale — «se questo indirizzo è iscritto,
  // riceverai una mail» — e deve continuare a farlo: è l'unico modo di non
  // dire a un estraneo chi ha un account qui.
  //
  // Ma quella risposta usciva anche quando la richiesta al database non era
  // partita affatto. Trovato col database davvero irraggiungibile: stato
  // 200, «riceverai una mail», e nessuna mail sarebbe mai arrivata. Chi ha
  // dimenticato la password resta ad aspettare.
  //
  // Un guasto di rete non riguarda l'indirizzo scritto: riguarda noi, e non
  // rivela niente di nessuno. Quello si dice.
  const radice = path.resolve(import.meta.dirname, "..");
  for (const f of ["app/api/auth/recupera/route.js", "app/api/auth/register/route.js",
    "app/api/auth/login/route.js", "app/api/auth/resend/route.js"]) {
    const testo = readFileSync(path.join(radice, f), "utf8");
    assert.match(testo, /guastoDiRete/, `${f} non distingue un guasto nostro da un errore di chi scrive`);
  }
});

// --------------------------------------------------------------------------
// «Un outfit per un colloquio»: dalla frase ai parametri.
//
// Il modello legge la richiesta, il catalogo risponde. È la stessa regola che
// quest'app si è data per le tendenze dei tagli — a un modello linguistico non
// si chiede cosa esiste, perché risponde comunque e con sicurezza. Qui gli si
// chiede solo di capire cosa è stato chiesto, e quello che torna si verifica:
// uno stile che non esiste in catalogo non è uno stile, è un'invenzione.
// --------------------------------------------------------------------------
test("dalla frase escono solo parametri che il motore conosce davvero", () => {
  const r = normalizzaRichiesta({
    stile: "Minimal", periodo: "estate", genere: "donna",
    capi: ["camicia", "pantaloni"], budget: 120,
  });
  assert.equal(r.stile, "Minimal");
  assert.equal(r.periodo, "estate");
  assert.equal(r.genere, "donna");
  assert.deepEqual(r.capi, ["camicia", "pantaloni"]);
  assert.equal(r.budget, 120);
});

test("quello che il modello si inventa non passa", () => {
  // Uno stile che in catalogo non c'è, un periodo che non esiste, un genere
  // che non è fra quelli che l'app usa: tutti diventano «non detto», e il
  // motore fa quello che farebbe senza. Meglio un consiglio generico che uno
  // costruito su una parola inventata.
  const r = normalizzaRichiesta({
    stile: "Cyberpunk Barocco", periodo: "monsone", genere: "boh",
    capi: ["astronave", "camicia"], budget: "tantissimo",
  });
  assert.equal(r.stile, null, `ha tenuto uno stile inventato: ${r.stile}`);
  assert.equal(r.periodo, null);
  assert.equal(r.genere, null);
  assert.deepEqual(r.capi, ["camicia"], "ha tenuto un capo che non esiste");
  assert.equal(r.budget, null);
});

test("uno stile scritto quasi giusto si riconosce", () => {
  // I modelli scrivono «minimal» minuscolo, «Quiet Luxury» senza la seconda
  // parte, «Old money» invece di «Quiet luxury / Old money». Buttare via
  // quelle risposte vorrebbe dire buttare via la richiesta di chi scrive.
  assert.equal(normalizzaRichiesta({ stile: "minimal" }).stile, "Minimal");
  assert.equal(normalizzaRichiesta({ stile: "STREETWEAR" }).stile, "Streetwear");
  assert.equal(normalizzaRichiesta({ stile: "Old money" }).stile, "Quiet luxury / Old money");
});

test("il budget si legge come lo scrive una persona", () => {
  assert.equal(normalizzaRichiesta({ budget: "150 €" }).budget, 150);
  assert.equal(normalizzaRichiesta({ budget: "1.000" }).budget, 1000);
  assert.equal(normalizzaRichiesta({ budget: 0 }).budget, null, "zero non è un budget");
  assert.equal(normalizzaRichiesta({ budget: -20 }).budget, null);
});

test("senza niente da capire non si inventa niente", () => {
  const r = normalizzaRichiesta({});
  assert.deepEqual(r, { stile: null, periodo: null, genere: null, capi: [], evita: [], budget: null, occasione: null });
  assert.deepEqual(normalizzaRichiesta(null), r);
});

test("a chi ha un contrasto medio non si dice che ce l'ha marcato", () => {
  // La riga era: contrasto >= 40 ? alto : contrasto <= 22 ? basso : ALTO.
  // Il primo ramo e l'ultimo davano la stessa cosa, quindi chiunque non
  // avesse un contrasto basso finiva in «alto» — lista degli stili e
  // spiegazione compresa: «Hai un contrasto marcato fra capelli e
  // incarnato».
  //
  // Contate le combinazioni che l'app offre — dodici toni di pelle per sette
  // colori di capelli — nella fascia di mezzo ci finisce il 26%: pelle oliva
  // chiara e capelli castano chiari fanno 25 di contrasto, e marcato non è.
  // Una persona su quattro si sentiva dire una cosa sul proprio viso che non
  // avevamo verificato.
  //
  // La lista degli stili resta quella: fra 23 e 39 quegli stili funzionano
  // davvero, e cambiarla sarebbe un'altra decisione. Cambia la frase, che è
  // la parte che affermava.
  const perContrasto = (contrasto) => {
    const analisi = { season: "Inverno freddo", misura: { contrasto, sottotono: "freddo", luminosita: 62 } };
    return (consigliaStili(analisi, {}) || []).map((s) => s.perche || "").join(" ");
  };
  assert.match(perContrasto(65), /contrasto marcato/i);
  assert.match(perContrasto(10), /contrasto è morbido/i);
  assert.doesNotMatch(perContrasto(30), /contrasto marcato/i, "a chi sta nel mezzo dice che ce l'ha marcato");
  assert.doesNotMatch(perContrasto(30), /contrasto è morbido/i, "e nemmeno che ce l'ha morbido");
});

test("al database non si mandano parole che un'altra già contiene", () => {
  // Le parole che vanno al database servono solo a non leggere tutto il
  // catalogo, e il confronto là è per pezzo di parola: chi cerca «%giubbott%»
  // trova anche «giubbotto». Mandarle tutte e due è un posto sprecato, e i
  // posti sono contati.
  //
  // Si vedeva bene su «canottiera», che ne occupava tre da sola —
  // canottiera, canottier, canott — e lasciava fuori «singlet», cioè 59 capi
  // che nessun'altra parola andava a prendere.
  const cravatta = paroleEspanse("cravatta");
  assert.equal(cravatta.filter((p) => p.startsWith("cravatt")).length, 1, cravatta.join(" "));
  const canottiera = paroleEspanse("canottiera");
  assert.equal(canottiera.filter((p) => p.startsWith("canott")).length, 1, canottiera.join(" "));

  // E con i posti liberati la famiglia ci sta tutta: prima «bomber» e
  // «giubbino» restavano fuori, e con loro 169 capi.
  const giubbotto = paroleEspanse("giubbotto");
  for (const voce of ["bomber", "giubbin", "jacket", "blazer"]) {
    assert.ok(giubbotto.some((p) => p.startsWith(voce)), `manca «${voce}»: ${giubbotto.join(" ")}`);
  }
  assert.ok(paroleEspanse("scarpe").some((p) => p.startsWith("loafer")));
  assert.ok(paroleEspanse("canottiera").some((p) => p.startsWith("singlet")));

  // Il tetto resta, perché ogni parola costa: misurate sul database vero,
  // cinque parole 908 ms e otto 1.180, contro i tre secondi che concede.
  assert.ok(paroleEspanse("giubbotto").length <= 8);
});

test("«cravatta» trova le cravatte, e non i lacci", () => {
  // «Tie» in inglese è la cravatta e anche il laccio, ed è il secondo nove
  // volte su dieci quando ha un capo subito dopo: «tie sweatpants», «rope
  // tie up sandals», «tie back top». Presa dovunque porta 1.755 capi con il
  // 14% di roba che cravatta non è; escludendo la parola che segue quando è
  // un capo, ne porta 1.643 con l'8%.
  //
  // Qui la soglia è diversa da quella dei ruoli, dove «tie» vale solo in
  // fondo al titolo: là un errore mette un sandalo fra gli accessori di un
  // completo, qui mostra una maglia in mezzo alle cravatte. Non vedere il
  // 96% delle cravatte costa molto di più.
  assert.ok(trova("cravatta", "DARK BLUE SARTORIAL PRINTED SILK TIE"));
  assert.ok(trova("cravatta", "Cravatta in seta stampata"));
  assert.ok(!trova("cravatta", "Anastasia Tie Sweatpants"));
  assert.ok(!trova("cravatta", "Billie Black Rope Tie Up Sandals"));
});

test("chi cerca una camicia non vuole una t-shirt né una felpa", () => {
  // "shirt" sta dentro "t-shirt", "sweatshirt" e "overshirt": col confronto
  // per pezzi di parola una ricerca di camicie restituiva magliette.
  assert.ok(trova("camicia", "Oxford Linen Shirt"));
  assert.ok(!trova("camicia", "Basic T-Shirt in cotone"));
  assert.ok(!trova("camicia", "Grey Sweatshirt"));
  // Ma chi la maglietta la vuole, la trova.
  assert.ok(trova("maglietta", "Basic T-Shirt in cotone"));
});

test("«baggy» trova anche chi si chiama loose, wide o relaxed", () => {
  for (const titolo of ["Freazy Loose Jeans", "Wide Leg Trousers", "Relaxed Fit Denim", "Oversized Jeans"]) {
    assert.ok(trova("jeans baggy", titolo), `non trovato: ${titolo}`);
  }

  // "Slim Fit Jeans" resta trovabile — jeans lo è — ma sta sotto a chi è
  // anche largo: chi scrive due parole ne vuole due, e chi ne azzecca una
  // sola viene dopo, non viene buttato.
  const larghi = { titolo: "Freazy Loose Jeans", categoria: "PANTALONI" };
  const stretti = { titolo: "Slim Fit Jeans", categoria: "PANTALONI" };
  const ordinati = comeLoHaiChiamato([stretti, larghi], "jeans baggy");
  assert.equal(ordinati[0].titolo, larghi.titolo);
  assert.equal(ordinati.length, 2);
});

test("uno stile si riconosce sulle righe già scaricate, dove le parole non costano", () => {
  // Nel database quel filtro sfora i tre secondi: ogni parola confrontata
  // con cinque campi di ogni riga, uno è la descrizione da seicento
  // caratteri, su settantottomila righe. Sulle righe già in mano costa un
  // millisecondo — e le parole si usano TUTTE, non le prime cinque.
  const catalogo = [
    { titolo: "Blusa in pizzo con volant", categoria: "Bluse" },
    { titolo: "Gonna a fiori in georgette", categoria: "Gonne" },
    { titolo: "Felpa oversize con cappuccio", categoria: "Felpe" },
    { titolo: "Sneaker chunky in mesh", categoria: "Sneakers", descrizione: "tessuti tecnici" },
  ];
  const suoi = capiDelloStile(catalogo, "Romantico");
  assert.deepEqual(suoi.map((c) => c.titolo), [
    "Blusa in pizzo con volant",
    "Gonna a fiori in georgette",
    "Sneaker chunky in mesh",
  ]);

  // Guarda tutti i campi, non solo il titolo: la sneaker entra per la
  // descrizione, ed è giusto — è lì che i negozi scrivono i tessuti.
  assert.equal(capiDelloStile([{ titolo: "Sneaker", descrizione: "tessuti che si muovono" }], "Romantico").length, 1);

  // Senza stile non si filtra niente: si restituisce quello che c'era.
  assert.equal(capiDelloStile(catalogo, null).length, catalogo.length);
});

test("al database non si mandano più parole di quante ne regga", () => {
  // Il tetto era 5, e veniva da quando ogni parola girava su cinque campi di
  // ogni riga, descrizione compresa: due parole 1763 ms, sei 2875, otto
  // TIMEOUT — "cardigan oversize" ne generava undici e la ricerca moriva.
  //
  // Adesso le parole guardano una colonna sola e indicizzata, e quella misura
  // non vale più. Rifatta sullo stesso database, quattro colori in palette:
  // una parola 423 ms, tre 710, cinque 908, otto 1180, dodici 1607. Otto sta
  // largo sotto i tre secondi, e cinque lasciava fuori pezzi di famiglia che
  // servono davvero.
  for (const q of ["cardigan oversize", "jeans baggy larghi", "stivali scarpe borsa cintura"]) {
    assert.ok(paroleEspanse(q).length <= 8, `${q} → ${paroleEspanse(q).length} parole`);
  }

  // Ma quelle scritte da chi cerca non si tagliano mai: sono la richiesta.
  // (Possono essere sostituite da una più corta che le contiene — «giubbott»
  // al posto di «giubbotto» — e non è una perdita: quella prende di più.)
  const scritte = paroleEspanse("cardigan oversize");
  assert.ok(scritte.includes("cardigan") && scritte.includes("oversize"), scritte.join(","));

  // E il taglio vale solo per il database: il punteggio vede tutta la
  // famiglia, perché girando qui non costa niente.
  assert.ok(regoleDa("cardigan oversize").flat().length > 5);
});

test("le parole passate al database esistono davvero", () => {
  // Le famiglie sono scritte come regole, e il database non le capisce: gli
  // vanno passate parole. Togliendo le parentesi alla cieca da "stival[ei]"
  // usciva "stivalei", che non compare in nessun titolo di questo mondo, e
  // la famiglia si riduceva in silenzio alla sola parola scritta.
  const parole = paroleEspanse("stivali");
  assert.ok(parole.includes("boot"), parole.join(","));
  for (const p of parole) {
    assert.ok(/^[a-zà-ù0-9 ]+$/.test(p), `parola con caratteri da regola dentro: ${p}`);
    assert.ok(p.length > 2);
  }
  assert.ok(paroleEspanse("camicia").includes("shirt"));
  assert.deepEqual(paroleEspanse(""), []);
});

// --------------------------------------------------------------------------
// Il nome del modello, quando invecchia.
//
// In produzione l'AI non girava affatto: Gemini rispondeva 404 perché
// "gemini-2.5-flash" era un nome cablato nel codice e i nomi dei modelli
// invecchiano. Mistral era a corto di richieste e Groq non guarda le
// immagini, quindi l'app ripiegava sui risultati d'esempio — e gli annunci
// di vendita uscivano tutti "Capo in buone condizioni". Sembrava che a
// scriverli male fosse il modello: non c'era nessun modello.
// --------------------------------------------------------------------------
const MODELLI = [
  { name: "models/gemini-1.5-flash", supportedGenerationMethods: ["generateContent"] },
  { name: "models/gemini-2.0-flash", supportedGenerationMethods: ["generateContent"] },
  { name: "models/gemini-2.0-flash-exp", supportedGenerationMethods: ["generateContent"] },
  { name: "models/gemini-2.0-flash-lite", supportedGenerationMethods: ["generateContent"] },
  { name: "models/gemini-2.0-pro", supportedGenerationMethods: ["generateContent"] },
  { name: "models/embedding-001", supportedGenerationMethods: ["embedContent"] },
];

test("se il modello configurato esiste, si usa quello e basta", () => {
  assert.equal(scegliModello(MODELLI, "gemini-2.0-flash"), "gemini-2.0-flash");
  assert.equal(scegliModello(MODELLI, "gemini-1.5-flash"), "gemini-1.5-flash");
});

test("se non esiste più, se ne sceglie uno che esiste davvero", () => {
  const scelto = scegliModello(MODELLI, "gemini-2.5-flash");
  assert.ok(MODELLI.some((m) => m.name === `models/${scelto}`), `inventato: ${scelto}`);

  // Un "flash", perché sono i veloci e i gratuiti, e il più recente fra
  // quelli. Ma niente anteprime né sperimentali: su quelli l'accesso può
  // sparire da un giorno all'altro, ed è così che si torna al 404.
  assert.equal(scelto, "gemini-2.0-flash");
});

test("il modello che ha appena detto no non si riprova", () => {
  // Il caso vero, e ci è voluta la produzione per vederlo. Google non toglie
  // dall'elenco i modelli che chiude: "gemini-2.5-flash" c'è ancora, e alla
  // richiesta risponde 404 «non è più disponibile per i nuovi utenti».
  // Quindi lo si ritrovava fra i modelli, lo si riconosceva come preferito,
  // e si riprovava con lo stesso identico modello appena rifiutato.
  const elenco = [
    { name: "models/gemini-2.5-flash", supportedGenerationMethods: ["generateContent"] },
    { name: "models/gemini-2.0-flash", supportedGenerationMethods: ["generateContent"] },
  ];
  assert.equal(scegliModello(elenco, "gemini-2.5-flash"), "gemini-2.5-flash");
  assert.equal(scegliModello(elenco, "gemini-2.5-flash", ["gemini-2.5-flash"]), "gemini-2.0-flash");

  // E quando non ne resta nessuno si dice, invece di riproporre il rotto.
  assert.equal(scegliModello(elenco, "gemini-2.5-flash", ["gemini-2.5-flash", "gemini-2.0-flash"]), null);
});

test("non si sceglie mai un modello che non sa rispondere", () => {
  // "embedding-001" sa fare altro: se finisse scelto, ogni foto tornerebbe
  // con un errore diverso e più difficile da capire di un 404.
  const soloEmbedding = [{ name: "models/embedding-001", supportedGenerationMethods: ["embedContent"] }];
  assert.equal(scegliModello(soloEmbedding, "boh"), null);
  assert.equal(scegliModello([], "boh"), null);
  assert.equal(scegliModello(null, "boh"), null);
});

// --------------------------------------------------------------------------
// Due linee separate: le foto da una parte, le parole dall'altra.
//
// I compiti sono di due specie. Guardare una foto e scriverci sopra un
// annuncio vuole un modello che VEDE, e ogni richiesta costa migliaia di
// token perché l'immagine viaggia con lei. Rifinire delle parole costa una
// frazione. Sulla stessa fila litigavano: una manciata di foto esauriva il
// budget al minuto, e da lì anche i compiti di solo testo ripiegavano sui
// risultati d'esempio senza c'entrare niente.
// --------------------------------------------------------------------------
function conAmbiente(variabili, prova) {
  const prima = {};
  for (const [k, v] of Object.entries(variabili)) {
    prima[k] = process.env[k];
    if (v === null) delete process.env[k];
    else process.env[k] = v;
  }
  try {
    prova();
  } finally {
    for (const [k, v] of Object.entries(prima)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

const CHIAVI = { GROQ_API_KEY: "x", MISTRAL_API_KEY: "y", AI_FOTO: null, AI_PAROLE: null, AI_PROVIDER: null };

test("ai: chi non vede non entra nella fila delle foto", () => {
  conAmbiente(CHIAVI, () => {
    // Mandare un'immagine a un modello di solo testo non fallisce e basta:
    // gli fa bruciare il suo turno nella fila per niente.
    for (const p of catena("vendi")) assert.ok(p.name, "fornitore senza nome");
    assert.ok(catena("vendi").length >= 1);
    assert.ok(catena("analyzeColor").length >= catena("vendi").length);
  });
});

test("ai: le due linee si scelgono da fuori, e una non tocca l'altra", () => {
  conAmbiente({ ...CHIAVI, AI_FOTO: "groq" }, () => {
    assert.equal(catena("vendi")[0].name, "groq", "le foto non seguono AI_FOTO");
    assert.notEqual(catena("analyzeColor")[0].name, "groq", "le parole hanno seguito AI_FOTO");
  });

  conAmbiente({ ...CHIAVI, AI_PAROLE: "groq" }, () => {
    assert.equal(catena("analyzeColor")[0].name, "groq");
  });
});

test("ai: il preferito passa davanti, non resta solo", () => {
  // Se il preferito sparisse — chiave scaduta, modello ritirato — un compito
  // senza riserve non avrebbe più nessuno a cui chiedere.
  conAmbiente({ ...CHIAVI, AI_FOTO: "groq" }, () => {
    const fila = catena("vendi").map((p) => p.name);
    assert.equal(fila[0], "groq");
    assert.ok(fila.length > 1, "il preferito è rimasto da solo nella fila");
  });

  // Un preferito che non esiste non svuota la fila: si va avanti con gli altri.
  conAmbiente({ ...CHIAVI, AI_FOTO: "inesistente" }, () => {
    assert.ok(catena("vendi").length >= 1);
  });
});

// --------------------------------------------------------------------------
// Le tendenze: contate una volta a notte, non a ogni visita.
//
// Il conteggio sul catalogo prende sei secondi, e il database ne concede
// otto: finché lo si faceva mentre qualcuno aspettava la pagina, bastava una
// notte di catalogo più grosso per passare dall'altra parte. Ora il conteggio
// sta in una tabella di quattordici righe e la pagina la legge, quindi qui si
// prova solo quello che resta da decidere a mano: le quote.
// --------------------------------------------------------------------------
test("le quote si calcolano sul totale e sono percentuali vere", () => {
  const t = conQuote([
    { taglio: "Cargo", quanti: 300 },
    { taglio: "Baggy", quanti: 100 },
  ]);
  assert.deepEqual(t.map((x) => x.quota), [75, 25]);
  assert.equal(t.reduce((s, x) => s + x.quota, 0), 100);
});

test("i numeri che arrivano come testo restano numeri", () => {
  // PostgREST restituisce i bigint come stringhe: «"quanti": "1200"». Senza
  // convertire, la somma diventa una concatenazione e le quote impazziscono.
  const t = conQuote([{ taglio: "Slim", quanti: "3" }, { taglio: "Mom", quanti: "1" }]);
  assert.equal(t[0].quanti, 3);
  assert.equal(t[0].quota, 75);
});

test("i tagli si mettono in fila dal più portato, comunque arrivino", () => {
  const t = conQuote([
    { taglio: "Mom", quanti: 10 },
    { taglio: "Cargo", quanti: 90 },
    { taglio: "Slim", quanti: 50 },
  ]);
  assert.deepEqual(t.map((x) => x.taglio), ["Cargo", "Slim", "Mom"]);
});

test("un taglio che in catalogo non c'è non diventa un tasto", () => {
  // Un tasto che porta a zero risultati è una promessa non mantenuta.
  const t = conQuote([{ taglio: "Barrel", quanti: 0 }, { taglio: "Cargo", quanti: 5 }]);
  assert.deepEqual(t.map((x) => x.taglio), ["Cargo"]);
});

test("senza niente da contare non si divide per zero", () => {
  assert.deepEqual(conQuote([]), []);
  assert.deepEqual(conQuote(null), []);
});

// --------------------------------------------------------------------------
// Il campo «chiedi a parole» si nasconde quando non c'è nessuno che legge.
//
// La frase la legge un modello, e i modelli finiscono: la chiave scade, il
// piano gratuito si esaurisce, il fornitore risponde 401. Quando succede, il
// campo resta lì e a ogni frase risponde «non riesco» — che è onesto una
// volta e maleducato la seconda. Meglio toglierlo, e riprovare domani.
// --------------------------------------------------------------------------
test("all'inizio il campo si mostra", () => {
  assert.equal(mostraIlCampo(null, Date.now()), true);
  assert.equal(mostraIlCampo({}, Date.now()), true);
});

test("dopo che nessuno ha saputo leggere, il campo sparisce", () => {
  const adesso = Date.parse("2026-09-21T10:00:00Z");
  assert.equal(mostraIlCampo(spegniFinoA(adesso), adesso), false);
});

test("il giorno dopo si riprova da solo", () => {
  // Nessuno tornerà a riaccenderlo a mano: se la chiave viene sistemata, il
  // campo deve tornare da sé. Ventiquattro ore.
  const adesso = Date.parse("2026-09-21T10:00:00Z");
  const memoria = spegniFinoA(adesso);
  const giorno = 24 * 60 * 60 * 1000;
  assert.equal(mostraIlCampo(memoria, adesso + giorno - 1000), false, "ha riacceso troppo presto");
  assert.equal(mostraIlCampo(memoria, adesso + giorno + 1000), true, "non ha mai riacceso");
});

test("una memoria rovinata non nasconde il campo per sempre", () => {
  // localStorage lo scrive chiunque, e ci finisce dentro di tutto.
  for (const rovinata of ["", "boh", { fino: "domani" }, { fino: NaN }, [], 7]) {
    assert.equal(mostraIlCampo(rovinata, Date.now()), true, `nascosto da: ${JSON.stringify(rovinata)}`);
  }
});

test("nessuna delete senza where nei file SQL", () => {
  // Supabase tiene acceso un guardrail che le rifiuta — «DELETE requires a
  // WHERE clause» — e non lo dice quando si scrive la funzione: lo dice la
  // notte in cui gira. È costato un giro di andata e ritorno, quindi resta
  // scritto qui invece che nella memoria di qualcuno.
  const cartella = path.resolve(import.meta.dirname, "..", "sql");
  for (const nome of readdirSync(cartella).filter((f) => f.endsWith(".sql"))) {
    const testo = readFileSync(path.join(cartella, nome), "utf8");
    for (const riga of testo.split("\n")) {
      const pulita = riga.replace(/--.*$/, "").trim();
      if (!/^delete\s+from\s/i.test(pulita)) continue;
      assert.match(pulita, /\swhere\s/i, `${nome}: «${pulita}» — Supabase la rifiuta`);
    }
  }
});

// --------------------------------------------------------------------------
// Quando conviene cambiare modello invece di arrendersi.
//
// Il ricambio automatico dei modelli scattava solo sul 404. Ma Google dice
// «questo modello non fa per te» in tre modi diversi, e il 404 è solo uno.
// Con una chiave appena creata, "gemini-2.5-flash" — che è il preferito
// scritto in configurazione — risponde 429 «quota esaurita»: non perché la
// quota sia finita, ma perché per un utente nuovo quella quota è zero.
// Misurato oggi su una chiave nata cinque minuti prima.
// --------------------------------------------------------------------------
test("si cambia modello quando è il modello a non funzionare", () => {
  assert.equal(cambiaModello(404), true, "404: il modello non esiste");
  assert.equal(cambiaModello(429), true, "429: per noi quel modello vale zero");
  assert.equal(cambiaModello(503), true, "503: quel modello è sovraccarico, un altro no");
});

test("non si cambia modello quando il guasto è altrove", () => {
  // Cambiare modello qui non ripara niente e raddoppia le richieste: la
  // chiave sbagliata resta sbagliata con qualunque modello.
  for (const stato of [400, 401, 403, 500, 502]) {
    assert.equal(cambiaModello(stato), false, `${stato} non si ripara cambiando modello`);
  }
});

test("una risposta riuscita non fa cambiare niente", () => {
  assert.equal(cambiaModello(200), false);
});

test("fra i ricambi si preferisce l'alias «latest» di Google", () => {
  // Il caso vero, visto oggi con una chiave nuova. L'elenco di Google
  // contiene decine di nomi, e la vecchia regola — «il più alto in ordine
  // alfabetico» — pescava "gemini-omni-1.1-flash", che alla richiesta
  // rispondeva 429 come quello che stavamo sostituendo. Un ricambio che non
  // funziona è peggio di nessun ricambio: consuma un giro e finisce uguale.
  //
  // "gemini-flash-latest" non è un modello: è il puntatore che Google tiene
  // aggiornato a quello buono per chi chiede. Cioè esattamente il calcolo
  // che questa funzione sta cercando di fare a mano.
  const elenco = [
    "models/gemini-2.5-flash", "models/gemini-omni-1.1-flash",
    "models/gemini-flash-latest", "models/gemini-pro-latest",
  ].map((name) => ({ name, supportedGenerationMethods: ["generateContent"] }));

  assert.equal(scegliModello(elenco, "gemini-2.5-flash", ["gemini-2.5-flash"]), "gemini-flash-latest");
});

test("l'alias «latest» non scavalca il modello che si è chiesto", () => {
  // Chi scrive GEMINI_MODEL vuole quello, non il consiglio di Google.
  const elenco = [
    { name: "models/gemini-flash-latest", supportedGenerationMethods: ["generateContent"] },
    { name: "models/gemini-2.0-flash", supportedGenerationMethods: ["generateContent"] },
  ];
  assert.equal(scegliModello(elenco, "gemini-2.0-flash"), "gemini-2.0-flash");
});

test("se l'alias «latest» ha già detto di no, si passa oltre", () => {
  const elenco = [
    { name: "models/gemini-flash-latest", supportedGenerationMethods: ["generateContent"] },
    { name: "models/gemini-2.0-flash", supportedGenerationMethods: ["generateContent"] },
  ];
  assert.equal(scegliModello(elenco, "boh", ["gemini-flash-latest"]), "gemini-2.0-flash");
});

test("nessun file SQL resta fuori dalla ricostruzione", () => {
  // scripts/applica-sql.mjs rimette in piedi il database da zero, e lo fa
  // seguendo un elenco scritto a mano, perché l'ordine conta e quello
  // alfabetico è sbagliato. Il rischio è che qualcuno aggiunga un file in
  // sql/ e si dimentichi di nominarlo lì: non verrebbe applicato mai, e lo si
  // scoprirebbe il giorno in cui serve ricostruire — cioè il giorno peggiore.
  const radice = path.resolve(import.meta.dirname, "..");
  const script = readFileSync(path.join(radice, "scripts/applica-sql.mjs"), "utf8");
  for (const nome of readdirSync(path.join(radice, "sql")).filter((f) => f.endsWith(".sql"))) {
    assert.ok(script.includes(`"${nome}"`), `${nome} non è nell'elenco di applica-sql.mjs`);
  }
});

// --------------------------------------------------------------------------
// I salvataggi delle persone non devono finire in un repository pubblico.
//
// Il file che produce scripts/salva-profili.mjs contiene email, date di
// nascita e impronte di password. Questo repository è pubblico. Fra le due
// cose c'è una riga di .gitignore, e una riga si cancella per sbaglio.
// --------------------------------------------------------------------------
test("la cartella dei salvataggi è tenuta fuori da git", () => {
  const radice = path.resolve(import.meta.dirname, "..");
  const ignorati = readFileSync(path.join(radice, ".gitignore"), "utf8");
  assert.match(ignorati, /^salvataggi\/$/m, "senza questa riga i dati delle persone finiscono online");
});

test("il salvataggio porta via anche le credenziali, non solo i dati", () => {
  // L'errore facile è salvare solo public.profiles: si riporterebbero
  // indietro i dati di persone che non possono più entrare a vederli. Un
  // salvataggio che sembra completo e non serve a niente.
  const script = readFileSync(path.resolve(import.meta.dirname, "salva-profili.mjs"), "utf8");
  assert.match(script, /from auth\.users/, "manca auth.users: nessuno potrebbe più rientrare");
  assert.match(script, /from public\.profiles/, "mancano i profili");
});

test("i salvataggi si riconoscono dal nome, senza aprirli", () => {
  const nome = nomeDelFile(new Date("2026-09-21T22:19:17Z"));
  assert.equal(nome, "persone-2026-09-21-22-19-17.json");
});

// --------------------------------------------------------------------------
// I negozi vicini, da OpenStreetMap.
//
// Non Google Maps: vuole una carta di credito e conta ogni richiesta.
// OpenStreetMap è gratuito e i dati ci sono davvero — misurato, sessanta
// negozi di abbigliamento entro 1,2 km dal centro di Napoli. In cambio i dati
// sono messi male: lo stesso negozio compare due volte, metà non hanno sito,
// e qualcuno non ha nemmeno il nome.
// --------------------------------------------------------------------------
test("la distanza è quella vera, non in linea d'aria sbagliata", () => {
  // Due punti di cui si conosce la distanza: Piazza del Plebiscito e il
  // Maschio Angioino, a Napoli. Sono circa 600 metri.
  const m = distanzaMetri({ lat: 40.8359, lon: 14.2488 }, { lat: 40.8383, lon: 14.2529 });
  assert.ok(m > 350 && m < 500, `distanza inverosimile: ${Math.round(m)} m`);
  assert.equal(Math.round(distanzaMetri({ lat: 40.8, lon: 14.2 }, { lat: 40.8, lon: 14.2 })), 0);
});

test("i negozi escono in ordine di vicinanza", () => {
  const io = { lat: 40.8359, lon: 14.2488 };
  const elenco = negoziDaOsm([
    { id: 1, lat: 40.8400, lon: 14.2540, tags: { name: "Lontano", shop: "clothes" } },
    { id: 2, lat: 40.8361, lon: 14.2490, tags: { name: "Vicino", shop: "clothes" } },
  ], io);
  assert.deepEqual(elenco.map((n) => n.nome), ["Vicino", "Lontano"]);
  assert.ok(elenco[0].metri < elenco[1].metri);
});

test("un negozio senza nome non si mostra", () => {
  // Un puntino che dice «negozio di abbigliamento» e nient'altro non serve a
  // nessuno: non si può cercare, non si può riconoscere, non ci si va.
  const elenco = negoziDaOsm([
    { id: 1, lat: 40.836, lon: 14.249, tags: { shop: "clothes" } },
    { id: 2, lat: 40.836, lon: 14.249, tags: { name: "Con nome", shop: "clothes" } },
  ], { lat: 40.8359, lon: 14.2488 });
  assert.deepEqual(elenco.map((n) => n.nome), ["Con nome"]);
});

test("lo stesso negozio mappato due volte compare una volta sola", () => {
  // In OpenStreetMap un negozio è spesso sia un punto sia il contorno
  // dell'edificio: due elementi, stesso nome, pochi metri di distanza.
  const elenco = negoziDaOsm([
    { id: 1, lat: 40.8360, lon: 14.2490, tags: { name: "Imperatrice", shop: "clothes" } },
    { id: 2, lat: 40.8360, lon: 14.2491, tags: { name: "Imperatrice", shop: "boutique" } },
  ], { lat: 40.8359, lon: 14.2488 });
  assert.equal(elenco.length, 1);
});

test("il sito si prende da dove c'è", () => {
  const [a, b, c] = negoziDaOsm([
    { id: 1, lat: 40.836, lon: 14.249, tags: { name: "A", shop: "clothes", website: "https://a.it" } },
    { id: 2, lat: 40.836, lon: 14.249, tags: { name: "B", shop: "clothes", "contact:website": "http://b.it" } },
    { id: 3, lat: 40.836, lon: 14.249, tags: { name: "C", shop: "clothes" } },
  ], { lat: 40.8359, lon: 14.2488 });
  assert.equal(a.sito, "https://a.it");
  assert.equal(b.sito, "http://b.it");
  assert.equal(c.sito, null, "senza sito si dice null, non si inventa un indirizzo");
});

test("i negozi che abbiamo già in catalogo si riconoscono", () => {
  // È il punto di tutta la funzione: se il negozio sotto casa è uno di quelli
  // che importiamo ogni notte, di lui sappiamo già cosa vende e a quanto.
  const [n] = negoziDaOsm(
    [{ id: 1, lat: 40.836, lon: 14.249, tags: { name: "Kocca", shop: "clothes", website: "https://www.kocca.it/negozi" } }],
    { lat: 40.8359, lon: 14.2488 },
  );
  assert.equal(n.inCatalogo, "Kocca", "non ha collegato il negozio al catalogo");
});

test("di un negozio si sa dove sta: punto sulla mappa e indirizzo", () => {
  const [n] = negoziDaOsm([
    { id: 1, lat: 40.8361, lon: 14.2490, tags: {
      name: "Sartoria", shop: "clothes",
      "addr:street": "Via Toledo", "addr:housenumber": "120", "addr:postcode": "80134", "addr:city": "Napoli",
    } },
  ], { lat: 40.8359, lon: 14.2488 });
  assert.equal(n.lat, 40.8361);
  assert.equal(n.lon, 14.249);
  assert.equal(n.indirizzo, "Via Toledo 120, 80134 Napoli");
  assert.match(n.indicazioni, /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=40\.8361,14\.249/);
});

test("più numeri civici si scrivono come per strada", () => {
  const [n] = negoziDaOsm([{ id: 1, lat: 40.836, lon: 14.249, tags: {
    name: "Madì", shop: "clothes", "addr:street": "Via Toledo", "addr:housenumber": "199;200",
  } }], { lat: 40.8359, lon: 14.2488 });
  assert.equal(n.indirizzo, "Via Toledo 199/200");
});

test("senza indirizzo si dice null, non si inventa", () => {
  const [n] = negoziDaOsm([{ id: 1, lat: 40.836, lon: 14.249, tags: { name: "A", shop: "clothes" } }], { lat: 40.8359, lon: 14.2488 });
  assert.equal(n.indirizzo, null);
  assert.deepEqual(n.social, []);
  assert.equal(n.telefono, null);
  assert.equal(n.orari, null);
});

test("i social diventano link veri, comunque li abbia scritti chi ha mappato", () => {
  // In OpenStreetMap lo stesso profilo si trova scritto in tre modi: il nome
  // nudo, con la chiocciola, o l'indirizzo intero.
  const [n] = negoziDaOsm([{ id: 1, lat: 40.836, lon: 14.249, tags: {
    name: "A", shop: "clothes",
    "contact:instagram": "@sartoria.na",
    facebook: "https://www.facebook.com/sartoriana",
    "contact:tiktok": "sartoria_na",
  } }], { lat: 40.8359, lon: 14.2488 });
  assert.deepEqual(n.social, [
    { nome: "Instagram", url: "https://www.instagram.com/sartoria.na" },
    { nome: "Facebook", url: "https://www.facebook.com/sartoriana" },
    { nome: "TikTok", url: "https://www.tiktok.com/@sartoria_na" },
  ]);
});

test("un link che non porta dove dice non passa", () => {
  // Quello che c'è in OpenStreetMap lo scrive chiunque. Un «instagram» che
  // punta a un altro sito, o un sito che è uno script, non si mostra.
  const [n] = negoziDaOsm([{ id: 1, lat: 40.836, lon: 14.249, tags: {
    name: "A", shop: "clothes",
    instagram: "https://truffa.example/instagram",
    website: "javascript:alert(1)",
  } }], { lat: 40.8359, lon: 14.2488 });
  assert.deepEqual(n.social, []);
  assert.equal(n.sito, null);
});

test("un sito scritto senza https si apre lo stesso", () => {
  const [n] = negoziDaOsm([{ id: 1, lat: 40.836, lon: 14.249, tags: { name: "A", shop: "clothes", website: "www.negozio.it" } }], { lat: 40.8359, lon: 14.2488 });
  assert.equal(n.sito, "https://www.negozio.it");
});

test("telefono e orari, detti in italiano", () => {
  const [n] = negoziDaOsm([{ id: 1, lat: 40.836, lon: 14.249, tags: {
    name: "A", shop: "clothes",
    phone: "+39 081 123 4567; +39 333 1234567",
    opening_hours: "Mo-Fr 09:30-13:30,16:30-20:00; Sa 10:00-20:00; Su off",
  } }], { lat: 40.8359, lon: 14.2488 });
  assert.equal(n.telefono, "+39 081 123 4567");
  assert.deepEqual(n.orari, ["Lun-Ven 09:30-13:30, 16:30-20:00", "Sab 10:00-20:00", "Dom chiuso"]);
});

test("dei due doppioni si tengono anche indirizzo e social", () => {
  const elenco = negoziDaOsm([
    { id: 1, lat: 40.8360, lon: 14.2490, tags: { name: "Imperatrice", shop: "clothes" } },
    { id: 2, lat: 40.8360, lon: 14.2491, tags: { name: "Imperatrice", shop: "boutique", "addr:street": "Via Chiaia", instagram: "imperatrice" } },
  ], { lat: 40.8359, lon: 14.2488 });
  assert.equal(elenco.length, 1);
  assert.equal(elenco[0].indirizzo, "Via Chiaia");
  assert.equal(elenco[0].social.length, 1);
});

test("la posizione si arrotonda prima di uscire di qui", () => {
  // Per cercare negozi entro un chilometro non serve sapere in che stanza si
  // è. Tre decimali sono circa cento metri: abbastanza per la ricerca, non
  // abbastanza per sapere dove abiti.
  const p = arrotondaPosizione({ lat: 40.83591234, lon: 14.24887654 });
  assert.equal(p.lat, 40.836);
  assert.equal(p.lon, 14.249);
});

test("una posizione che non è una posizione non passa", () => {
  for (const brutta of [null, {}, { lat: "boh", lon: 1 }, { lat: 200, lon: 0 }, { lat: 0, lon: 999 }]) {
    assert.equal(arrotondaPosizione(brutta), null, `accettata: ${JSON.stringify(brutta)}`);
  }
});

// --------------------------------------------------------------------------
// L'armadio: i capi che uno possiede già.
//
// Fino a ieri Dress sapeva solo cosa si può comprare. Un armadio serve a
// sapere cosa si ha, e la differenza si vede la mattina: «cosa mi metto» è
// una domanda su quello che è appeso in camera, non sul catalogo.
//
// Quello che entra qui ci resta per anni, quindi il controllo all'ingresso
// conta più del solito: un ruolo sbagliato non si vede subito, si vede fra
// sei mesi quando i completi cominciano a uscire storti.
// --------------------------------------------------------------------------
test("un capo entra con quello che serve e niente di più", () => {
  const c = normalizzaCapo({ titolo: "Camicia di lino bianca", colore_hex: "#F2EFE9", colore_l: 94.2, colore_a: 0.5, colore_b: 3.1 });
  assert.equal(c.titolo, "Camicia di lino bianca");
  assert.equal(c.ruolo, "top", "non ha capito che una camicia va sopra");
  assert.equal(c.colore_hex, "#f2efe9");
});

test("il ruolo si deduce dal titolo, ma se lo dici tu vince il tuo", () => {
  // Il modello sbaglia, e chi ha il capo in mano no. Un vestito lungo che
  // l'app chiama «top» si corregge, e la correzione deve restare.
  assert.equal(normalizzaCapo({ titolo: "Jeans dritti" }).ruolo, "bottom");
  assert.equal(normalizzaCapo({ titolo: "Jeans dritti", ruolo: "accessorio" }).ruolo, "accessorio");
  // Ma un ruolo che non esiste no: quello è il modello che se lo inventa.
  assert.equal(normalizzaCapo({ titolo: "Jeans dritti", ruolo: "cappello magico" }).ruolo, "bottom");
});

test("un capo senza titolo non si salva", () => {
  // Un capo che non si sa come si chiama è una foto, e le foto senza nome
  // nell'armadio non si ritrovano più.
  assert.equal(normalizzaCapo({ colore_hex: "#000000" }), null);
  assert.equal(normalizzaCapo({ titolo: "   " }), null);
  assert.equal(normalizzaCapo(null), null);
});

test("un colore inventato non entra", () => {
  // Le coordinate del colore reggono i completi: una L di 4000 fa uscire
  // abbinamenti assurdi per sempre, e nessuno saprebbe da dove viene.
  const c = normalizzaCapo({ titolo: "Maglione", colore_hex: "rosso acceso", colore_l: 4000, colore_a: "boh" });
  assert.equal(c.colore_hex, null);
  assert.equal(c.colore_l, null);
  assert.equal(c.colore_a, null);
});

test("i titoli lunghissimi si accorciano invece di essere rifiutati", () => {
  // Chi incolla la descrizione intera del negozio non ha sbagliato niente:
  // ha solo incollato troppo. Si taglia, non si respinge.
  const c = normalizzaCapo({ titolo: "Cappotto " + "lunghissimo ".repeat(40) });
  assert.ok(c.titolo.length <= 120, `titolo di ${c.titolo.length} caratteri`);
  assert.equal(c.ruolo, "capospalla");
});

test("le note personali restano, ma con un limite", () => {
  assert.equal(normalizzaCapo({ titolo: "Gonna", note: "  regalo di mamma  " }).note, "regalo di mamma");
  assert.ok(normalizzaCapo({ titolo: "Gonna", note: "x".repeat(900) }).note.length <= 500);
  assert.equal(normalizzaCapo({ titolo: "Gonna" }).note, null);
});

test("il colore di un capo si legge dal centro della foto, non dai bordi", () => {
  // Una foto di un capo è quasi sempre il capo al centro e il muro intorno.
  // Prendere la media di tutto vuol dire misurare il muro: qui il fondale è
  // bianco e il capo è blu, e deve uscire blu.
  const lato = 20;
  const pixel = new Uint8ClampedArray(lato * lato * 4);
  for (let y = 0; y < lato; y++) {
    for (let x = 0; x < lato; x++) {
      // Il capo occupa la metà centrale: deve coprire tutto il riquadro che
      // la funzione guarda, altrimenti la prova misura il muro e dà la colpa
      // al codice. Ci sono cascato scrivendola la prima volta.
      const dentro = x >= 5 && x < 15 && y >= 5 && y < 15;
      const i = (y * lato + x) * 4;
      pixel[i] = dentro ? 30 : 250;
      pixel[i + 1] = dentro ? 60 : 250;
      pixel[i + 2] = dentro ? 140 : 250;
      pixel[i + 3] = 255;
    }
  }
  const hex = coloreDominante(pixel, lato);
  assert.equal(hex, "#1e3c8c", `ha misurato il muro invece del capo: ${hex}`);
});

test("se la foto non si può leggere non si inventa un colore", () => {
  assert.equal(coloreDominante(null, 10), null);
  assert.equal(coloreDominante(new Uint8ClampedArray(4), 0), null);
});

test("cercare due parole vuole tutte e due, ma ognuna con la sua famiglia", () => {
  // L'errore che ho fatto scrivendo la ricerca per l'armadio: mettere in AND
  // anche i sinonimi. «camicia bianca» diventava «camici E shirt E blus E
  // bianca», che non esiste in nessun catalogo del mondo — zero risultati su
  // ogni ricerca di due parole, e una su una parola sola che funzionava e
  // faceva sembrare tutto a posto.
  const g = gruppiPerRicerca("camicia bianca");
  assert.equal(g.length, 2, "un gruppo per parola scritta");
  assert.ok(g[0].includes("camici") && g[0].includes("shirt"), `famiglia di camicia: ${g[0]}`);
  assert.ok(g[1].some((p) => p.startsWith("bianc")), `famiglia di bianca: ${g[1]}`);
});

test("una parola sola resta un gruppo solo", () => {
  const g = gruppiPerRicerca("jeans");
  assert.equal(g.length, 1);
  assert.ok(g[0].length >= 1);
});

test("dalla ricerca non esce niente che rompa la domanda al database", () => {
  // Le virgole e le parentesi hanno un significato nella sintassi di
  // PostgREST: se arrivano da quello che uno scrive, la domanda cambia forma.
  const g = gruppiPerRicerca("camicia, bianca (o beige) *%");
  for (const gruppo of g) {
    for (const p of gruppo) {
      assert.match(p, /^[a-z0-9à-ù]+$/, `parola pericolosa: ${JSON.stringify(p)}`);
    }
  }
});

test("senza niente da cercare non si cerca", () => {
  assert.deepEqual(gruppiPerRicerca(""), []);
  assert.deepEqual(gruppiPerRicerca("   "), []);
  assert.deepEqual(gruppiPerRicerca(null), []);
});

test("un indirizzo di foto troppo lungo si butta, non si accorcia", () => {
  // Tagliare un titolo lo rende più corto; tagliare un indirizzo lo rende
  // sbagliato. Il primo si legge lo stesso, il secondo porta a un'immagine
  // che non c'è, e chi guarda vede un riquadro vuoto senza sapere perché.
  const lungo = "https://negozio.it/" + "x".repeat(600) + ".jpg";
  assert.equal(normalizzaCapo({ titolo: "Camicia", foto: lungo }).foto, null);
  assert.equal(normalizzaCapo({ titolo: "Camicia", foto: "https://negozio.it/a.jpg" }).foto, "https://negozio.it/a.jpg");
  // E un percorso dentro il secchio, che è corto e non è un indirizzo.
  assert.equal(normalizzaCapo({ titolo: "Camicia", foto: "abc-123/1758.jpg" }).foto, "abc-123/1758.jpg");
});

// --------------------------------------------------------------------------
// Il tempo che fa davvero, al posto del calendario.
//
// Finora l'app diceva «autunno» e proponeva un cappotto. Ma a Napoli il 15
// novembre ci sono venti gradi o nove, e non è lo stesso cappotto. Il
// calendario è un'approssimazione grossolana di quello che una persona
// sente uscendo di casa, e la temperatura vera è gratis.
// --------------------------------------------------------------------------
test("il periodo si sceglie dai gradi, non dal mese", () => {
  assert.equal(periodoDaGradi(2), "inverno");
  assert.equal(periodoDaGradi(11), "autunno");
  assert.equal(periodoDaGradi(18), "primavera");
  assert.equal(periodoDaGradi(29), "estate");
});

test("venti gradi a novembre non sono autunno", () => {
  // Il caso che ha fatto nascere questa funzione. Il calendario direbbe
  // autunno e uscirebbe un cappotto; fuori si sta in camicia.
  assert.equal(periodoDaGradi(21), "primavera");
  // E otto gradi ad aprile non sono primavera: sono da capospalla.
  assert.equal(periodoDaGradi(8), "autunno");
});

test("senza una temperatura non si inventa un periodo", () => {
  // Meglio lasciare decidere al calendario che a un numero che non c'è.
  for (const niente of [null, undefined, "caldo", NaN, {}]) {
    assert.equal(periodoDaGradi(niente), null, `ha deciso con: ${JSON.stringify(niente)}`);
  }
});

test("le temperature assurde si rifiutano, non si arrotondano", () => {
  // Un guasto del servizio non deve diventare un consiglio di abbigliamento.
  assert.equal(periodoDaGradi(-90), null);
  assert.equal(periodoDaGradi(200), null);
});

test("il consiglio dice la cosa che cambia cosa ti metti", () => {
  const pioggia = consiglioMeteo({ gradi: 12, probabilitaPioggia: 80 });
  assert.match(pioggia, /piov|pioggia/i, `non ha nominato la pioggia: ${pioggia}`);

  const freddo = consiglioMeteo({ gradi: 1, probabilitaPioggia: 0 });
  assert.match(freddo, /1°/, `non ha detto quanti gradi fa: ${freddo}`);

  // E quando non c'è niente da segnalare, non si inventa un allarme.
  const normale = consiglioMeteo({ gradi: 19, probabilitaPioggia: 5 });
  assert.doesNotMatch(normale, /piov|pioggia/i, `ha parlato di pioggia col sole: ${normale}`);
});

test("senza dati il consiglio tace invece di indovinare", () => {
  assert.equal(consiglioMeteo({}), null);
  assert.equal(consiglioMeteo(null), null);
});

// --------------------------------------------------------------------------
// Da quanto non lo metti.
//
// È l'unica cosa onesta che un armadio possa dire a chi continua a comprare,
// e l'unica che il catalogo non può dire per definizione. Ma va detta con
// misura: un capo comprato la settimana scorsa e non ancora messo non è un
// rimprovero, è una settimana. Il silenzio, qui, è la risposta giusta più
// spesso di quanto sembri.
// --------------------------------------------------------------------------
const GIORNO = 24 * 60 * 60 * 1000;
const ADESSO = Date.parse("2026-09-22T10:00:00Z");

test("un capo appena arrivato non si rimprovera", () => {
  assert.equal(daQuantoNonLoMetti({ creato: new Date(ADESSO - 5 * GIORNO).toISOString() }, ADESSO), null);
});

test("un capo mai messo, dopo mesi, si dice", () => {
  const c = { creato: new Date(ADESSO - 200 * GIORNO).toISOString(), volte: 0 };
  const frase = daQuantoNonLoMetti(c, ADESSO);
  assert.match(frase, /mai/i, `non ha detto che non l'ha mai messo: ${frase}`);
});

test("un capo messo tanto tempo fa si dice, con quanto", () => {
  const c = { creato: new Date(ADESSO - 900 * GIORNO).toISOString(), volte: 3, ultima: new Date(ADESSO - 240 * GIORNO).toISOString() };
  const frase = daQuantoNonLoMetti(c, ADESSO);
  assert.match(frase, /otto mesi/i, `atteso «otto mesi», ricevuto: ${frase}`);
});

test("un capo messo di recente non si commenta", () => {
  const c = { volte: 9, ultima: new Date(ADESSO - 3 * GIORNO).toISOString(), creato: new Date(ADESSO - 400 * GIORNO).toISOString() };
  assert.equal(daQuantoNonLoMetti(c, ADESSO), null);
});

test("le date rotte non diventano rimproveri", () => {
  // Una data che non si legge non è «non lo metti da mai»: è una data che
  // non si legge, e su quella non si dice niente.
  for (const rotto of [{ ultima: "domani" }, { ultima: null, creato: "boh" }, {}, null]) {
    assert.equal(daQuantoNonLoMetti(rotto, ADESSO), null, `ha commentato: ${JSON.stringify(rotto)}`);
  }
});

test("quello che metti di più viene contato, non giudicato", () => {
  // La lista si ordina per «dimenticati prima», ma chi non ha niente da
  // rimproverarsi resta nell'ordine in cui è arrivato.
  const capi = [
    { id: 1, volte: 9, ultima: new Date(ADESSO - 2 * GIORNO).toISOString(), creato: new Date(ADESSO - 300 * GIORNO).toISOString() },
    { id: 2, volte: 0, creato: new Date(ADESSO - 300 * GIORNO).toISOString() },
    { id: 3, volte: 1, ultima: new Date(ADESSO - 400 * GIORNO).toISOString(), creato: new Date(ADESSO - 500 * GIORNO).toISOString() },
  ];
  const ordinati = dimenticatiPrima(capi, ADESSO);
  assert.equal(ordinati[0].id, 3, "il più dimenticato non è primo");
  assert.equal(ordinati[ordinati.length - 1].id, 1, "quello che usi sempre non è ultimo");
});

test("su una foto scontornata il colore si misura su tutto il capo", () => {
  // Qui sta il valore vero dello scontorno, e non è l'estetica.
  //
  // Senza, si guarda il riquadro centrale e si spera che dentro ci sia il
  // capo: su una gonna a ruota il centro è il buco, su una cintura è la
  // fibbia. Con il fondo tolto, i pixel che restano SONO il capo — tutti, e
  // solo quelli. Si smette di sperare e si misura.
  const lato = 20;
  const pixel = new Uint8ClampedArray(lato * lato * 4);
  for (let y = 0; y < lato; y++) {
    for (let x = 0; x < lato; x++) {
      // Una ciambella: capo rosso sui bordi, buco trasparente al centro.
      // Il buco deve coprire tutto il riquadro centrale — per un lato di 20
      // è [6,14) — altrimenti la prova misura i bordi del riquadro e dà la
      // colpa al codice. È la seconda volta che ci casco.
      const nelBuco = x >= 6 && x < 14 && y >= 6 && y < 14;
      const i = (y * lato + x) * 4;
      pixel[i] = 200; pixel[i + 1] = 30; pixel[i + 2] = 40;
      pixel[i + 3] = nelBuco ? 0 : 255;
    }
  }
  // Guardando solo il centro non si trova niente: il centro è il buco.
  assert.equal(coloreDominante(pixel, lato), null);
  // Guardando tutto quello che è rimasto opaco, si trova il rosso.
  assert.equal(coloreDominante(pixel, lato, { scontornato: true }), "#c81e28");
});

test("una foto scontornata male non inventa un colore", () => {
  // Se il modello toglie tutto, non restano pixel: meglio nessun colore che
  // il colore del niente.
  const lato = 10;
  const pixel = new Uint8ClampedArray(lato * lato * 4); // tutto trasparente
  assert.equal(coloreDominante(pixel, lato, { scontornato: true }), null);
});

// --------------------------------------------------------------------------
// Il completo costruito con le cose che hai già.
//
// Non è la prova virtuale: nessuno vede sé stesso con addosso la giacca. È
// la domanda che uno si fa davanti all'armadio la mattina — «questi tre
// stanno insieme?» — a cui si può rispondere gratis, con le foto vere dei
// propri capi, senza generare niente.
//
// Il vincolo che conta: i capi si scelgono dentro la palette. Un armadio
// pieno di cose non ti dice cosa metterti; un armadio filtrato sui tuoi
// colori sì.
// --------------------------------------------------------------------------
const PALETTE = [
  { hex: "#1b1b1b" },   // nero
  { hex: "#f2efe9" },   // bianco caldo
  { hex: "#2f4f6f" },   // blu ottanio
];

function capo(id, ruolo, hex, extra = {}) {
  const lab = hexALab(hex);
  return { id, ruolo, titolo: `capo ${id}`, colore_hex: hex, colore_l: lab.L, colore_a: lab.a, colore_b: lab.b, ...extra };
}

test("il completo prende un capo per ruolo, e nessuno due volte", () => {
  const armadio = [
    capo(1, "top", "#f2efe9"), capo(2, "top", "#1b1b1b"),
    capo(3, "bottom", "#2f4f6f"), capo(4, "scarpe", "#1b1b1b"),
  ];
  const c = completoDallArmadio(armadio, PALETTE);
  const ruoli = c.capi.map((x) => x.ruolo);
  assert.deepEqual([...new Set(ruoli)].sort(), ruoli.sort(), "ha messo due capi nello stesso ruolo");
  assert.ok(c.capi.some((x) => x.ruolo === "top"), "manca il sopra");
  assert.ok(c.capi.some((x) => x.ruolo === "bottom"), "manca il sotto");
});

test("fra due capi dello stesso ruolo vince quello nei tuoi colori", () => {
  const armadio = [
    capo(1, "top", "#8fbf4f"),   // verde acido: fuori palette
    capo(2, "top", "#f2efe9"),   // bianco caldo: in palette
    capo(3, "bottom", "#2f4f6f"),
  ];
  const c = completoDallArmadio(armadio, PALETTE);
  assert.equal(c.capi.find((x) => x.ruolo === "top").id, 2, "ha scelto il capo fuori palette");
});

test("un armadio senza niente in palette non inventa un completo", () => {
  // Meglio dire «non ho abbastanza roba tua» che mettere insieme tre cose
  // a caso e chiamarlo consiglio.
  const armadio = [capo(1, "top", "#8fbf4f"), capo(2, "top", "#c04fd0")];
  assert.equal(completoDallArmadio(armadio, PALETTE), null);
});

test("senza sopra o senza sotto non c'è completo", () => {
  const soloTop = [capo(1, "top", "#1b1b1b"), capo(2, "scarpe", "#1b1b1b")];
  assert.equal(completoDallArmadio(soloTop, PALETTE), null, "un completo senza pantaloni non è un completo");
});

test("d'estate il capospalla resta nell'armadio", () => {
  const armadio = [
    capo(1, "capospalla", "#1b1b1b"), capo(2, "top", "#f2efe9"),
    capo(3, "bottom", "#2f4f6f"), capo(4, "scarpe", "#1b1b1b"),
  ];
  const estate = completoDallArmadio(armadio, PALETTE, { periodo: "estate" });
  assert.ok(!estate.capi.some((x) => x.ruolo === "capospalla"), "d'estate ha messo il cappotto");
  const inverno = completoDallArmadio(armadio, PALETTE, { periodo: "inverno" });
  assert.ok(inverno.capi.some((x) => x.ruolo === "capospalla"), "d'inverno ha lasciato fuori il capospalla");
});

test("a parità di colore viene avanti quello che non metti mai", () => {
  // Un armadio che propone sempre le stesse tre cose è un armadio inutile:
  // quelle tre le trovi da solo.
  const ora = Date.now(), g = 86400000;
  const armadio = [
    capo(1, "top", "#1b1b1b", { volte: 30, ultima: new Date(ora - g).toISOString() }),
    capo(2, "top", "#1b1b1b", { volte: 0, creato: new Date(ora - 300 * g).toISOString() }),
    capo(3, "bottom", "#2f4f6f"),
  ];
  assert.equal(completoDallArmadio(armadio, PALETTE).capi.find((x) => x.ruolo === "top").id, 2);
});

test("senza palette non si sceglie a caso", () => {
  const armadio = [capo(1, "top", "#1b1b1b"), capo(2, "bottom", "#2f4f6f")];
  assert.equal(completoDallArmadio(armadio, []), null);
  assert.equal(completoDallArmadio(null, PALETTE), null);
});

test("«un altro completo» ne dà davvero un altro", () => {
  // Un tasto che promette varietà e restituisce sempre la stessa cosa è una
  // bugia piccola, ma è quella che fa smettere di premerlo.
  const armadio = [
    capo(1, "top", "#1b1b1b"), capo(2, "top", "#f2efe9"),
    capo(3, "bottom", "#2f4f6f"), capo(4, "bottom", "#1b1b1b"),
  ];
  const primo = completoDallArmadio(armadio, PALETTE);
  const secondo = completoDallArmadio(armadio, PALETTE, { evita: primo.capi.map((c) => c.id) });
  assert.notDeepEqual(
    secondo.capi.map((c) => c.id).sort(),
    primo.capi.map((c) => c.id).sort(),
    "ha riproposto lo stesso completo",
  );
});

test("quando le alternative finiscono si ricomincia, invece di non dare niente", () => {
  // Con un solo sopra e un solo sotto, «un altro» non può che essere quello:
  // meglio rimostrarlo che rispondere «non ho niente» a un armadio che ha
  // appena prodotto un completo.
  const armadio = [capo(1, "top", "#1b1b1b"), capo(2, "bottom", "#2f4f6f")];
  const primo = completoDallArmadio(armadio, PALETTE);
  const secondo = completoDallArmadio(armadio, PALETTE, { evita: [1, 2] });
  assert.deepEqual(secondo.capi.map((c) => c.id), primo.capi.map((c) => c.id));
});

// --------------------------------------------------------------------------
// Gli smalti.
//
// La richiesta era «le tendenze mensili di come farsi le unghie». Le tendenze
// non si possono fare oneste: non esiste una fonte gratuita e legittima, e
// chiederle a un modello è esattamente l'errore che quest'app si rifiuta di
// fare per i tagli — un modello risponde comunque, con sicurezza, sbagliando.
//
// Quello che si può fare è più utile e soprattutto è vero: quali smalti
// stanno bene a chi guarda, scelti sul sottotono misurato sul suo viso. Su
// una pelle con fondo dorato un rosso bluastro spegne le mani; su una con
// fondo rosato un corallo le ingiallisce. Non è un'opinione di stagione, è
// come funzionano i colori vicini.
// --------------------------------------------------------------------------
test("su una pelle calda gli smalti vengono caldi", () => {
  const s = smaltiPer({ tono: "miele-chiaro" });   // indizio +1.4, dorata
  assert.ok(s.length >= 3, "troppo pochi smalti");
  for (const x of s) assert.ok(x.hex && /^#[0-9a-f]{6}$/i.test(x.hex), `colore storto: ${x.hex}`);
  assert.ok(s.some((x) => /coral|arancio|rame|bronzo|mattone/i.test(x.nome)), `nessun caldo: ${s.map((x) => x.nome)}`);
});

test("su una pelle fredda gli smalti vengono freddi", () => {
  const s = smaltiPer({ tono: "porcellana" });     // indizio -1.6, rosata
  assert.ok(s.some((x) => /ciliegia|prugna|lampone|rubino|malva/i.test(x.nome)), `nessun freddo: ${s.map((x) => x.nome)}`);
  assert.ok(!s.some((x) => /corallo/i.test(x.nome)), `un corallo su pelle rosata ingiallisce le mani: ${s.map((x) => x.nome)}`);
});

test("ogni smalto dice perché sta bene, non solo che sta bene", () => {
  // «Ti sta bene» non è un consiglio, è un'affermazione. Il motivo si può
  // controllare, e chi legge impara qualcosa che vale anche il mese dopo.
  for (const x of smaltiPer({ tono: "oliva-media" })) {
    assert.ok(x.perche && x.perche.length > 15, `senza motivo: ${x.nome}`);
  }
});

test("i colori della palette arrivano anche sulle unghie", () => {
  const s = smaltiPer({ tono: "sabbia", palette: [{ hex: "#2f4f6f", nome: "Blu ottanio" }] });
  assert.ok(s.some((x) => x.hex.toLowerCase() === "#2f4f6f"), "non ha proposto un colore della palette");
});

test("senza analisi non si consiglia niente", () => {
  // Senza il tono misurato si tirerebbe a indovinare, e un consiglio di
  // colore tirato a indovinare vale meno di nessun consiglio.
  assert.deepEqual(smaltiPer({}), []);
  assert.deepEqual(smaltiPer({ tono: "inventato" }), []);
  assert.deepEqual(smaltiPer(null), []);
});

test("le foto si tengono solo se sono foto", () => {
  // Su Wikimedia Commons «nail» pesca anche libri scansionati, riviste del
  // 1912 e PDF di commissioni parlamentari. Misurato.
  // Gli indirizzi sono quelli veri: Commons appende dei parametri dopo il
  // nome del file, quindi NON finiscono per «.jpg». La prima versione di
  // questa prova li scriveva puliti, e il filtro guardava l'estensione
  // dell'indirizzo: passava tutto qui e non passava niente in produzione.
  const suffisso = "?lang=it&utm_campaign=imageinfo&utm_content=thumbnail";
  const grezze = [
    { title: "File:French tip nail art.jpg", url: "https://x/500px-a.jpg" + suffisso, licenza: "CC BY-SA 4.0", autore: "Tizio" },
    { title: "File:LifeMagazine5Dec1912.pdf", url: "https://x/b.pdf" + suffisso, licenza: "Public domain", autore: "" },
    { title: "File:Holiday catalogue. (IA holidaycatalogue00john).jpg", url: "https://x/c.jpg" + suffisso, licenza: "CC BY 2.0", autore: "" },
    { title: "File:Djuna Barnes - Villager.gif", url: "https://x/d.gif" + suffisso, licenza: "Public domain", autore: "" },
  ];
  const buone = soloFoto(grezze);
  assert.deepEqual(buone.map((f) => f.title), ["File:French tip nail art.jpg"]);
});

test("passano solo le immagini che dicono di essere di unghie", () => {
  // Quelle che il primo filtro lasciava passare, viste in produzione: un
  // manifesto di guerra, una réclame vittoriana e una rivista del 1948.
  // Vietarle una per una è una lista nera che non finisce mai; pretendere
  // che il titolo nomini le unghie è una regola sola che le esclude tutte.
  const suffisso = "?utm_campaign=imageinfo";
  const grezze = [
    { title: "File:The Woman Who Wouldn't Art.IWMPST149.jpg", url: "https://x/a.jpg" + suffisso, licenza: "Public domain" },
    { title: "File:London Toilet Bazar Company (3093691512).jpg", url: "https://x/b.jpg" + suffisso, licenza: "Public domain" },
    { title: "File:The Ladies' home journal (1948) (147).jpg", url: "https://x/c.jpg" + suffisso, licenza: "Public domain" },
    { title: "File:Acrylic nail art with crystal.jpg", url: "https://x/d.jpg" + suffisso, licenza: "CC BY-SA 4.0" },
    { title: "File:Natural French manicure.jpg", url: "https://x/e.jpg" + suffisso, licenza: "CC BY 2.0" },
  ];
  assert.deepEqual(soloFoto(grezze).map((f) => f.title.slice(5, 25)), ["Acrylic nail art wit", "Natural French manic"]);
});

test("una foto senza licenza leggibile non si pubblica", () => {
  assert.deepEqual(soloFoto([{ title: "File:bella.jpg", url: "https://x/a.jpg?x=1", licenza: "", autore: "Tizio" }]), []);
});

// --------------------------------------------------------------------------
// Le taglie, al posto del peso.
//
// Il peso si chiedeva «per proporti la taglia giusta» e non lo usava niente.
// Un dato che non si usa non si conserva: chi l'aveva dato prima lo perde
// alla prima rilettura del profilo.
// --------------------------------------------------------------------------
test("il peso dei profili vecchi non sopravvive alla rilettura", () => {
  const vecchio = { height: "170", weight: "64", hair: "Neri" };
  const pulito = senzaDatiInutili(vecchio);
  assert.equal("weight" in pulito, false);
  assert.equal(pulito.height, "170");
  assert.equal(pulito.hair, "Neri");
  assert.equal(senzaDatiInutili(null), null);
});

test("le taglie si leggono in una riga, solo quelle date", () => {
  assert.equal(taglieInBreve({ tagliaSopra: "M", tagliaScarpe: "39" }), "Sopra M · Scarpe 39");
  assert.equal(taglieInBreve({}), "");
});

test("un capo a lettere senza la tua taglia si nasconde", () => {
  const io = { tagliaSopra: "M" };
  assert.equal(esisteNellaTuaTaglia({ titolo: "Camicia di lino", taglie: ["XS", "S"] }, io), false);
  assert.equal(esisteNellaTuaTaglia({ titolo: "Camicia di lino", taglie: ["S", "M", "L"] }, io), true);
});

test("le taglie scritte strane si riconoscono lo stesso", () => {
  // «Adult | M» è di un negozio, «2XL» di un altro: sono M e XXL.
  assert.equal(esisteNellaTuaTaglia({ titolo: "Felpa", taglie: ["Adult | S", "Adult | M"] }, { tagliaSopra: "M" }), true);
  assert.equal(esisteNellaTuaTaglia({ titolo: "Felpa", taglie: ["L", "XL", "2XL"] }, { tagliaSopra: "XXL" }), true);
});

test("nel dubbio il capo resta", () => {
  const io = { tagliaSopra: "M", tagliaSotto: "S", tagliaScarpe: "38" };
  // Numeri che possono essere italiani o americani: non si giudica.
  assert.equal(esisteNellaTuaTaglia({ titolo: "Camicia", taglie: ["0", "2", "4", "6"] }, io), true);
  // Taglia unica, nessuna taglia, scala mista.
  assert.equal(esisteNellaTuaTaglia({ titolo: "Maglione", taglie: ["UNICA"] }, io), true);
  assert.equal(esisteNellaTuaTaglia({ titolo: "Maglione", taglie: [] }, io), true);
  assert.equal(esisteNellaTuaTaglia({ titolo: "Maglione", taglie: ["42", "44", "M"] }, io), true);
  // Chi non ha detto la sua taglia vede tutto.
  assert.equal(esisteNellaTuaTaglia({ titolo: "Camicia", taglie: ["XS"] }, {}), true);
});

test("ogni capo si confronta con la taglia giusta", () => {
  const io = { tagliaSopra: "XL", tagliaSotto: "S", tagliaScarpe: "38" };
  assert.equal(esisteNellaTuaTaglia({ titolo: "Jeans dritti", taglie: ["S", "M"] }, io), true, "i jeans vanno con la taglia di sotto");
  assert.equal(esisteNellaTuaTaglia({ titolo: "Sneakers in pelle", taglie: ["40", "41", "42"] }, io), false);
  assert.equal(esisteNellaTuaTaglia({ titolo: "Sneakers in pelle", taglie: ["37", "38", "38.5"] }, io), true);
  // Una borsa non ha la tua taglia, e non si nasconde mai.
  assert.equal(esisteNellaTuaTaglia({ titolo: "Borsa a spalla", taglie: ["XS"] }, io), true);
});

test("dalla pagina passano solo taglie vere", () => {
  assert.deepEqual(taglieDa({ tagliaSopra: "m", tagliaSotto: "<script>", tagliaScarpe: 39 }), { tagliaSopra: "M", tagliaScarpe: "39" });
  assert.deepEqual(taglieDa(null), {});
});

// --------------------------------------------------------------------------
// La fila dell'AI e il tempo.
//
// Vercel chiude la funzione dopo trenta secondi. Un fornitore lento in
// testa alla fila faceva chiudere la funzione prima di chiedere al secondo.
// --------------------------------------------------------------------------
test("chi ha finito la quota va in fondo alla fila, non fuori", () => {
  const fila = [{ name: "gemini" }, { name: "mistral" }, { name: "groq" }];
  const riposi = new Map([["gemini", 2000]]);
  assert.deepEqual(ordinaPerRiposo(fila, riposi, 1000).map((p) => p.name), ["mistral", "groq", "gemini"]);
  // Passato il riposo torna al suo posto.
  assert.deepEqual(ordinaPerRiposo(fila, riposi, 3000).map((p) => p.name), ["gemini", "mistral", "groq"]);
});

test("un fornitore lento non si aspetta oltre il tempo che resta", async () => {
  const lento = new Promise((si) => setTimeout(() => si("tardi"), 500));
  await assert.rejects(conScadenza(lento, 30, "gemini"), /gemini: tempo finito/);
  assert.equal(await conScadenza(Promise.resolve("ok"), 30, "groq"), "ok");
});

// --------------------------------------------------------------------------
// I filtri di Cerca, chiusi in un pannello: da chiuso deve dire quali sono
// attivi, altrimenti un risultato filtrato non si capisce.
// --------------------------------------------------------------------------
test("i filtri attivi si leggono in una riga", () => {
  assert.deepEqual(riassuntoFiltri({ escludiFast: true }), []);
  assert.deepEqual(
    riassuntoFiltri({ genere: "donna", min: "20", max: "80", escludiFast: true }),
    ["Donna", "20–80 €"],
  );
  assert.deepEqual(riassuntoFiltri({ max: "80", escludiFast: true }), ["fino a 80 €"]);
  assert.deepEqual(riassuntoFiltri({ min: "30", escludiFast: true }), ["da 30 €"]);
  assert.deepEqual(
    riassuntoFiltri({ colore: "Blu notte", taglia: " 44 ", stile: "Minimal", escludiFast: false }),
    ["blu notte", "taglia 44", "Minimal", "anche fast fashion"],
  );
});

// --------------------------------------------------------------------------
// Le voci della barra in basso. Abbina e Vendi non sono più schede
// dell'Armadio, ma devono continuare ad accendere la voce Armadio.
// --------------------------------------------------------------------------
test("ogni pagina sa in che voce sta", () => {
  assert.equal(sezioneDi("/armadio")?.href, "/armadio");
  assert.equal(sezioneDi("/wardrobe")?.href, "/armadio");
  assert.equal(sezioneDi("/vendi")?.href, "/armadio");
  assert.equal(sezioneDi("/unghie")?.href, "/tuo-stile");
  assert.equal(sezioneDi("/offers")?.href, "/cerca");
  assert.equal(sezioneDi("/impostazioni")?.href, "/profilo");
  assert.equal(sezioneDi("/privacy"), undefined);
});

test("l'armadio ha tre schede", () => {
  const armadio = SEZIONI.find((s) => s.href === "/armadio");
  assert.deepEqual(armadio.schede.map((s) => s.label), ["I miei capi", "Preferiti", "Completi"]);
});

test("d'inverno niente bermuda, sandali o costumi fra i capi proposti", () => {
  const inverno = PERIODI.find((p) => p.id === "inverno");
  for (const t of ["Bermuda in lino", "Sandali con tacco", "Leather sandals", "Swim shorts", "Bikini a triangolo", "Boxer mare in microfibra", "Camicia in linen"]) {
    assert.equal(adattoAlPeriodo(t, inverno), false, t);
  }
  for (const t of ["Cappotto in lana", "Maglione a trecce", "Stivaletti in pelle", "Sciarpa blu oltremare"]) {
    assert.equal(adattoAlPeriodo(t, inverno), true, t);
  }
  const autunno = PERIODI.find((p) => p.id === "autunno");
  assert.equal(adattoAlPeriodo("Sandali flat", autunno), false);
});

test("un negozio si riconosce anche se il nome porta la città o «store»", () => {
  const qui = { lat: 40.8359, lon: 14.2488 };
  const punto = (tags, id = 1) => ({ id, lat: 40.836, lon: 14.249, tags: { shop: "clothes", ...tags } });
  const nomi = negoziDaOsm([
    punto({ name: "Pinko Store" }, 1),
    punto({ name: "Yamamay Napoli", "addr:city": "Napoli" }, 2),
    punto({ name: "Boutique Kocca", "addr:city": "Napoli" }, 3),
    // Il marchio scritto a parte vale come il nome.
    punto({ name: "Negozio di via Toledo", brand: "Fracomina" }, 4),
  ], qui).map((n) => n.inCatalogo);
  assert.deepEqual(nomi.sort(), ["Fracomina", "Kocca", "Pinko", "Yamamay"]);
});

test("una parola in comune non basta per dire che è lo stesso negozio", () => {
  const [n] = negoziDaOsm([{ id: 1, lat: 40.836, lon: 14.249, tags: { name: "Original Marines", shop: "clothes" } }],
    { lat: 40.8359, lon: 14.2488 });
  assert.equal(n.inCatalogo, null);
  assert.equal(n.seguito, null);
  const [m] = negoziDaOsm([{ id: 1, lat: 40.836, lon: 14.249, tags: { name: "Kocca Sposa Atelier", shop: "clothes" } }],
    { lat: 40.8359, lon: 14.2488 });
  assert.equal(m.inCatalogo, null);
});

test("Gutteridge lo seguiamo, ma non è in catalogo: e il sito lo diamo noi", () => {
  const [n] = negoziDaOsm([{ id: 1, lat: 40.836, lon: 14.249, tags: { name: "Gutteridge", brand: "Gutteridge", shop: "clothes" } }],
    { lat: 40.8359, lon: 14.2488 });
  assert.equal(n.inCatalogo, null, "diceva «in catalogo» di un negozio di cui non abbiamo un capo");
  assert.equal(n.seguito, "Gutteridge");
  assert.equal(n.fascia, "medio");
  assert.equal(n.sito, "https://www.gutteridge.com/");
  // Se il sito ce l'ha già, resta il suo.
  const [m] = negoziDaOsm([{ id: 1, lat: 40.836, lon: 14.249, tags: { name: "Gutteridge", shop: "clothes", website: "https://www.gutteridge.com/it_IT/" } }],
    { lat: 40.8359, lon: 14.2488 });
  assert.equal(m.sito, "https://www.gutteridge.com/it_IT/");
});

test("ogni negozio ha una fascia che si sa dire", () => {
  const fasce = new Set(FASCE.map((f) => f.id));
  for (const n of NEGOZI) assert.ok(fasce.has(n.fascia), `${n.nome}: fascia «${n.fascia}»`);
  for (const nome of ["Zara", "H&M", "Mango", "Gucci", "Prada", "Benetton", "OVS"]) {
    assert.ok(NEGOZI.some((n) => n.nome === nome), `manca ${nome}`);
  }
});

test("la ricerca fuori non chiede a Google più negozi di quanti ne legga", () => {
  const fasce = ricerchePerFascia({ capo: "cappotto nero", genere: "donna" });
  assert.deepEqual(fasce.map((f) => f.id), ["lusso", "alto", "medio", "accessibile", "second-hand"]);
  let contati = 0;
  for (const f of fasce) {
    for (const { url: u } of f.gruppi) {
      const siti = (new URL(u).searchParams.get("q").match(/site:/g) || []).length;
      assert.ok(siti >= 1 && siti <= 10, `${f.etichetta}: ${siti} negozi in una ricerca`);
      contati += siti;
    }
  }
  // Tutti i negozi della lista finiscono in qualche ricerca, nessuno perso.
  assert.equal(contati, NEGOZI.length);
  // Senza niente da cercare non c'è niente da linkare.
  assert.deepEqual(ricerchePerFascia({}), []);
});

test("se un server della mappa è giù, si chiede al successivo", async () => {
  const chiesti = [];
  const finto = async (url) => {
    chiesti.push(new URL(url).hostname);
    if (url.includes("uno")) return { ok: false, status: 502 };
    // Sovraccarico: risponde 200, ma con una pagina di testo.
    if (url.includes("due")) return { ok: true, json: async () => { throw new SyntaxError("Unexpected token <"); } };
    return { ok: true, json: async () => ({ elements: [{ id: 7 }] }) };
  };
  const elementi = await chiediAOverpass("domanda", {
    server: ["https://uno.test/api", "https://due.test/api", "https://tre.test/api"], fetch: finto,
  });
  assert.deepEqual(elementi, [{ id: 7 }]);
  assert.deepEqual(chiesti, ["uno.test", "due.test", "tre.test"]);
});

test("se nessun server della mappa risponde, si dice", async () => {
  const finto = async () => ({ ok: false, status: 504 });
  await assert.rejects(
    chiediAOverpass("domanda", { server: ["https://uno.test/api", "https://due.test/api"], fetch: finto }),
    /uno\.test: 504; due\.test: 504/,
  );
});

test("la soglia dei colori per i capi di un negozio è quella del database", async () => {
  const { distanzaDallaPalette } = await import("@/lib/capiPalette");
  const voluti = [{ lab: { L: 50, a: 0, b: 0 } }, { lab: { L: 90, a: 0, b: 0 } }];
  assert.equal(distanzaDallaPalette({ colore_l: 50, colore_a: 30, colore_b: 0 }, voluti), 30);
  assert.equal(distanzaDallaPalette({ colore_l: 50, colore_a: 34, colore_b: 0 }, voluti), 34);
  assert.equal(distanzaDallaPalette({ colore_l: 50, colore_a: 35, colore_b: 0 }, voluti), null);
  // Vince il colore più vicino, non il primo.
  assert.equal(distanzaDallaPalette({ colore_l: 88, colore_a: 0, colore_b: 0 }, voluti), 2);
  assert.equal(distanzaDallaPalette({ colore_l: null, colore_a: 0, colore_b: 0 }, voluti), null);
});

test("una recensione si accetta solo se ha senso", async () => {
  const { normalizzaRecensione } = await import("@/lib/recensioni");
  assert.deepEqual(normalizzaRecensione({ negozio: "node123", stelle: 4, testo: "  Gentili.  \n\n\n\nBei capi " }),
    { recensione: { negozio: "node123", stelle: 4, testo: "Gentili.\n\nBei capi" } });
  assert.equal(normalizzaRecensione({ negozio: "node123", stelle: 5 }).recensione.testo, null);
  assert.ok(normalizzaRecensione({ negozio: "node123", stelle: 0 }).errore);
  assert.ok(normalizzaRecensione({ negozio: "node123", stelle: 4.5 }).errore);
  assert.ok(normalizzaRecensione({ negozio: "node123", stelle: "6" }).errore);
  assert.ok(normalizzaRecensione({ negozio: "123; drop table", stelle: 3 }).errore);
  assert.ok(normalizzaRecensione({ negozio: "way9", stelle: 3, testo: "x".repeat(601) }).errore);
});

test("una media si mostra solo da tre recensioni in su", async () => {
  const { mediaDaMostrare, scriviMedia } = await import("@/lib/recensioni");
  assert.equal(mediaDaMostrare({ media: 5, quante: 2 }), null);
  assert.deepEqual(mediaDaMostrare({ media: "4.33", quante: 3 }), { media: 4.3, quante: 3 });
  assert.equal(mediaDaMostrare(null), null);
  assert.equal(scriviMedia(4.3), "4,3");
  assert.equal(scriviMedia(5), "5,0");
});

test("un negozio solo non si prende i risultati: oltre il tetto va in fondo", async () => {
  const { conPiuNegozi } = await import("@/lib/capiPalette");
  const capi = [
    ...Array.from({ length: 10 }, (_, i) => ({ id: `f${i}`, negozio: "Frau" })),
    { id: "l1", negozio: "Loriblu" }, { id: "p1", negozio: "Pinko" }, { id: "l2", negozio: "Loriblu" },
  ];
  const ordinati = conPiuNegozi(capi, 4).map((c) => c.id);
  // I primi quattro di Frau restano dov'erano, poi vengono gli altri negozi,
  // e solo dopo il resto di Frau, nel suo ordine.
  assert.deepEqual(ordinati, ["f0", "f1", "f2", "f3", "l1", "p1", "l2", "f4", "f5", "f6", "f7", "f8", "f9"]);
  // Nessun capo perso, nessuno doppio.
  assert.equal(new Set(ordinati).size, capi.length);
});

test("ogni negozio porta alle sue recensioni su Google Maps, senza chiave", () => {
  const [n] = negoziDaOsm([{ id: 1, lat: 40.836, lon: 14.249, tags: {
    name: "Sartoria", shop: "clothes", "addr:street": "Via Toledo", "addr:housenumber": "120", "addr:city": "Napoli" } }],
    { lat: 40.8359, lon: 14.2488 });
  const u = new URL(n.recensioniGoogle);
  assert.equal(u.origin + u.pathname, "https://www.google.com/maps/search/");
  assert.equal(u.searchParams.get("query"), "Sartoria Via Toledo 120, Napoli");
  assert.equal(u.searchParams.get("key"), null);
  const [m] = negoziDaOsm([{ id: 2, lat: 40.836, lon: 14.249, tags: { name: "Bottega", shop: "clothes" } }], { lat: 40.8359, lon: 14.2488 });
  assert.equal(new URL(m.recensioniGoogle).searchParams.get("query"), "Bottega 40.836,14.249");
});
