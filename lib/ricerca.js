// Ricerca di un capo su Google, ristretta e pre-filtrata da noi.
//
// Non leggiamo i risultati di Google — non si può e non si deve. Quello che
// facciamo è costruire la domanda giusta prima di spedirla: descrizione del
// capo, colore della palette, taglia, fascia di prezzo e negozi ammessi.
//
// Nota onesta: i parametri di Google Shopping (tbs) non sono documentati e
// possono cambiare senza preavviso. Se un giorno la fascia di prezzo smette
// di essere applicata, è lì che bisogna guardare.

// I negozi su cui restringiamo la ricerca. "fast" segnala il fast fashion,
// "fascia" serve a non proporre una cravatta da 150 € a chi ne ha 40.
// "catalogo: true" = i suoi capi li abbiamo già in casa, quindi compaiono
// nei risultati con prezzo e foto. Gli altri si raggiungono solo con la
// ricerca ristretta, in attesa delle affiliazioni.
export const NEGOZI = [
  // già in catalogo
  { nome: "Ernesto Casolla", dominio: "ernestocasolla.it", fast: false, fascia: "medio", catalogo: true },
  { nome: "Sonny Bono", dominio: "sonnybono.com", fast: false, fascia: "medio", catalogo: true },
  { nome: "Marinella", dominio: "emarinella.eu", genere: "uomo", fast: false, fascia: "alto", catalogo: true },
  { nome: "Luigi Fusaro", dominio: "luigifusaro.com", fast: false, fascia: "accessibile", catalogo: true },
  { nome: "Fusaro Uomo", dominio: "fusarouomo.eu", genere: "uomo", fast: false, fascia: "accessibile", catalogo: true },
  { nome: "numb-wear", dominio: "numb-wear.it", fast: false, fascia: "medio", catalogo: true },
  { nome: "Kocca", dominio: "kocca.it", genere: "donna", fast: false, fascia: "medio", catalogo: true },
  { nome: "Rinascimento", dominio: "rinascimento.com", genere: "donna", fast: false, fascia: "medio", catalogo: true },
  { nome: "Vicolo", dominio: "vicolo.com", genere: "donna", fast: false, fascia: "medio", catalogo: true },
  { nome: "Fracomina", dominio: "fracomina.it", genere: "donna", fast: false, fascia: "medio", catalogo: true },
  { nome: "Pinko", dominio: "pinko.com", genere: "donna", fast: false, fascia: "alto", catalogo: true },
  { nome: "Yamamay", dominio: "yamamay.com", fast: false, fascia: "accessibile", catalogo: true },
  { nome: "Dolly Noire", dominio: "dollynoire.com", fast: false, fascia: "medio", catalogo: true },
  { nome: "Rifò", dominio: "rifo-lab.com", fast: false, fascia: "medio", catalogo: true },
  { nome: "Colorful Standard", dominio: "colorfulstandard.com", fast: false, fascia: "medio", catalogo: true },
  { nome: "Organic Basics", dominio: "organicbasics.com", fast: false, fascia: "medio", catalogo: true },
  { nome: "Armedangels", dominio: "armedangels.com", fast: false, fascia: "medio", catalogo: true },
  { nome: "Ecoalf", dominio: "ecoalf.com", fast: false, fascia: "medio", catalogo: true },
  { nome: "Thinking Mu", dominio: "thinkingmu.com", fast: false, fascia: "medio", catalogo: true },
  { nome: "Terranova", dominio: "terranovastyle.com", fast: true, fascia: "accessibile", catalogo: true },
  { nome: "Blanks", dominio: "blanks.it", fast: false, fascia: "accessibile", catalogo: true },
  { nome: "Pangaia", dominio: "thepangaia.com", fast: false, fascia: "alto", catalogo: true },
  { nome: "Knowledge Cotton Apparel", dominio: "knowledgecottonapparel.com", fast: false, fascia: "medio", catalogo: true },
  { nome: "MUD Jeans", dominio: "mudjeans.eu", fast: false, fascia: "medio", catalogo: true },
  { nome: "Komodo", dominio: "komodo.co.uk", fast: false, fascia: "medio", catalogo: true },
  { nome: "Slam Jam", dominio: "slamjam.com", fast: false, fascia: "alto", catalogo: true },

  // raggiungibili solo con la ricerca, per ora
  { nome: "Sorbino", dominio: "sorbino.it", fast: false, fascia: "medio" },
  { nome: "Gutteridge", dominio: "gutteridge.com", fast: false, fascia: "medio" },
  { nome: "COS", dominio: "cos.com", fast: false, fascia: "medio" },
  { nome: "Arket", dominio: "arket.com", fast: false, fascia: "medio" },
  // Provati: non pubblicano il catalogo in chiaro, quindi qui ci si arriva
  // solo cercando. Meglio elencarli che fingere che non esistano.
  { nome: "Nudie Jeans", dominio: "nudiejeans.com", fast: false, fascia: "alto" },
  { nome: "Asket", dominio: "asket.com", fast: false, fascia: "alto" },
  { nome: "Veja", dominio: "veja-store.com", fast: false, fascia: "medio" },
  { nome: "Dedicated", dominio: "dedicatedbrand.com", fast: false, fascia: "medio" },
  { nome: "Octopus", dominio: "octopusbrand.com", fast: false, fascia: "accessibile" },

  // Sportivi. Lotto è anche in catalogo — il suo negozio pubblica i capi in
  // chiaro; gli altri quattro no, quindi qui ci arrivi solo con la ricerca.
  { nome: "Lotto", dominio: "lottosport.com", fast: false, fascia: "accessibile", catalogo: true },
  { nome: "Nike", dominio: "nike.com", fast: false, fascia: "medio" },
  { nome: "Puma", dominio: "puma.com", fast: false, fascia: "accessibile" },
  { nome: "Asics", dominio: "asics.com", fast: false, fascia: "medio" },
  { nome: "New Balance", dominio: "newbalance.it", fast: false, fascia: "medio" },
  { nome: "Massimo Dutti", dominio: "massimodutti.com", fast: false, fascia: "medio" },
  { nome: "Uniqlo", dominio: "uniqlo.com", fast: false, fascia: "accessibile" },
  { nome: "Zalando", dominio: "zalando.it", fast: false, fascia: "accessibile" },
  { nome: "Piazza Italia", dominio: "piazzaitalia.it", fast: true, fascia: "accessibile" },
  { nome: "Zara", dominio: "zara.com", fast: true, fascia: "accessibile" },
  { nome: "H&M", dominio: "hm.com", fast: true, fascia: "accessibile" },
  { nome: "Mango", dominio: "mango.com", fast: true, fascia: "accessibile" },
  { nome: "Vinted", dominio: "vinted.it", fast: false, fascia: "second-hand" },

  // I marchi che la gente conosce e cerca per nome. Non li abbiamo in
  // catalogo — i loro siti non pubblicano i capi in chiaro — ma servono due
  // volte: la ricerca fuori per fascia li include, e la mappa dei negozi li
  // riconosce, che in una via di centro sono quasi tutte le vetrine.
  //
  // Il lusso.
  { nome: "Gucci", dominio: "gucci.com", fast: false, fascia: "lusso" },
  { nome: "Prada", dominio: "prada.com", fast: false, fascia: "lusso" },
  { nome: "Giorgio Armani", dominio: "armani.com", fast: false, fascia: "lusso" },
  { nome: "Valentino", dominio: "valentino.com", fast: false, fascia: "lusso" },
  { nome: "Dolce&Gabbana", dominio: "dolcegabbana.com", fast: false, fascia: "lusso" },
  { nome: "Versace", dominio: "versace.com", fast: false, fascia: "lusso" },
  { nome: "Fendi", dominio: "fendi.com", fast: false, fascia: "lusso" },
  { nome: "Bottega Veneta", dominio: "bottegaveneta.com", fast: false, fascia: "lusso" },
  { nome: "Max Mara", dominio: "maxmara.com", genere: "donna", fast: false, fascia: "lusso" },
  { nome: "Moncler", dominio: "moncler.com", fast: false, fascia: "lusso" },
  { nome: "Burberry", dominio: "burberry.com", fast: false, fascia: "lusso" },
  { nome: "Louis Vuitton", dominio: "louisvuitton.com", fast: false, fascia: "lusso" },
  { nome: "Saint Laurent", dominio: "ysl.com", fast: false, fascia: "lusso" },
  { nome: "Miu Miu", dominio: "miumiu.com", genere: "donna", fast: false, fascia: "lusso" },
  { nome: "Brunello Cucinelli", dominio: "brunellocucinelli.com", fast: false, fascia: "lusso" },
  { nome: "Loro Piana", dominio: "loropiana.com", fast: false, fascia: "lusso" },
  { nome: "Ferragamo", dominio: "ferragamo.com", fast: false, fascia: "lusso" },
  { nome: "Etro", dominio: "etro.com", fast: false, fascia: "lusso" },
  // Il premium: marchi da negozio di centro, sopra la media ma non lusso.
  { nome: "Twinset", dominio: "twinset.com", genere: "donna", fast: false, fascia: "alto" },
  { nome: "Liu Jo", dominio: "liujo.com", fast: false, fascia: "alto" },
  { nome: "Patrizia Pepe", dominio: "patriziapepe.com", genere: "donna", fast: false, fascia: "alto" },
  { nome: "Max&Co.", dominio: "maxandco.com", genere: "donna", fast: false, fascia: "alto" },
  { nome: "Hugo Boss", dominio: "hugoboss.com", fast: false, fascia: "alto" },
  { nome: "Ralph Lauren", dominio: "ralphlauren.it", fast: false, fascia: "alto" },
  { nome: "Tommy Hilfiger", dominio: "tommy.com", fast: false, fascia: "alto" },
  { nome: "Calvin Klein", dominio: "calvinklein.it", fast: false, fascia: "alto" },
  { nome: "Lacoste", dominio: "lacoste.com", fast: false, fascia: "alto" },
  { nome: "Guess", dominio: "guess.eu", fast: false, fascia: "alto" },
  { nome: "Marella", dominio: "marella.com", genere: "donna", fast: false, fascia: "alto" },
  { nome: "Sandro", dominio: "sandro-paris.com", fast: false, fascia: "alto" },
  { nome: "Maje", dominio: "maje.com", genere: "donna", fast: false, fascia: "alto" },
  { nome: "& Other Stories", dominio: "stories.com", genere: "donna", fast: false, fascia: "alto" },
  { nome: "Furla", dominio: "furla.com", genere: "donna", fast: false, fascia: "alto" },
  // La fascia di mezzo.
  { nome: "Benetton", dominio: "benetton.com", fast: false, fascia: "medio" },
  { nome: "Sisley", dominio: "sisley.com", fast: false, fascia: "medio" },
  { nome: "Levi's", dominio: "levi.com", fast: false, fascia: "medio" },
  { nome: "Motivi", dominio: "motivi.com", genere: "donna", fast: false, fascia: "medio" },
  { nome: "Diesel", dominio: "diesel.com", fast: false, fascia: "medio" },
  { nome: "Napapijri", dominio: "napapijri.com", fast: false, fascia: "medio" },
  { nome: "The North Face", dominio: "thenorthface.it", fast: false, fascia: "medio" },
  { nome: "Adidas", dominio: "adidas.it", fast: false, fascia: "medio" },
  { nome: "Geox", dominio: "geox.com", fast: false, fascia: "medio" },
  { nome: "Superga", dominio: "superga.com", fast: false, fascia: "medio" },
  // Quelli che costano poco. Il fast fashion è segnato come tale: chi lo
  // esclude dai filtri non lo ritrova nemmeno qui.
  { nome: "Bershka", dominio: "bershka.com", fast: true, fascia: "accessibile" },
  { nome: "Pull&Bear", dominio: "pullandbear.com", fast: true, fascia: "accessibile" },
  { nome: "Stradivarius", dominio: "stradivarius.com", genere: "donna", fast: true, fascia: "accessibile" },
  { nome: "OVS", dominio: "ovs.it", fast: true, fascia: "accessibile" },
  { nome: "Primark", dominio: "primark.com", fast: true, fascia: "accessibile" },
  { nome: "Kiabi", dominio: "kiabi.it", fast: true, fascia: "accessibile" },
  { nome: "Alcott", dominio: "alcott.eu", fast: true, fascia: "accessibile" },
  { nome: "Oysho", dominio: "oysho.com", genere: "donna", fast: true, fascia: "accessibile" },
  { nome: "Calzedonia", dominio: "calzedonia.com", fast: false, fascia: "accessibile" },
  { nome: "Intimissimi", dominio: "intimissimi.com", fast: false, fascia: "accessibile" },
  { nome: "Tezenis", dominio: "tezenis.com", fast: false, fascia: "accessibile" },
  // L'usato.
  { nome: "Vestiaire Collective", dominio: "vestiairecollective.com", fast: false, fascia: "second-hand" },
  { nome: "Depop", dominio: "depop.com", fast: false, fascia: "second-hand" },
];

// Le fasce come si chiamano a voce, nell'ordine in cui si leggono.
export const FASCE = [
  { id: "lusso", etichetta: "Lusso" },
  { id: "alto", etichetta: "Premium" },
  { id: "medio", etichetta: "Fascia media" },
  { id: "accessibile", etichetta: "Accessibile" },
  { id: "second-hand", etichetta: "Usato" },
];

// Quanti negozi stanno in una ricerca sola. Google legge le prime 32 parole
// e ignora le altre, e ogni negozio ne vale due («site:x.com OR»): con la
// descrizione del capo davanti, oltre dieci gli ultimi non li guardava
// nessuno. Prima i negozi erano cinquanta in una domanda sola, e quaranta
// erano lì per finta.
const NEGOZI_PER_RICERCA = 10;

/**
 * La ricerca fuori, divisa per fascia: per ognuna i link, a gruppi di dieci
 * negozi, che Google legga davvero tutti.
 *
 * @returns [{ id, etichetta, gruppi: [{ url, negozi }] }] — le fasce vuote no
 */
export function ricerchePerFascia({ capo, colore, taglia, materiale, genere = "", negozi = NEGOZI } = {}) {
  return FASCE.map((f) => {
    const dentro = negozi.filter((n) => n.fascia === f.id);
    const gruppi = [];
    // Gruppi della stessa misura: undici negozi fanno sei e cinque, non dieci
    // e uno, che sembra un link dimenticato.
    const misura = Math.ceil(dentro.length / Math.ceil(dentro.length / NEGOZI_PER_RICERCA)) || 1;
    for (let i = 0; i < dentro.length; i += misura) {
      const gruppo = dentro.slice(i, i + misura);
      const url = urlNeiNegozi({ capo, colore, taglia, materiale, genere, negozi: gruppo.map((n) => n.dominio) });
      if (url) gruppi.push({ url, negozi: gruppo });
    }
    return { ...f, gruppi };
  }).filter((f) => f.gruppi.length);
}

// Dal budget dichiarato dall'utente alla fascia da cercare: sotto, perché
// nessuno spende esattamente la cifra pensata; sopra, un margine del 20%.
export function fasciaDaBudget(budget) {
  const b = Number(String(budget).replace(/[^\d]/g, ""));
  if (!b || b <= 0) return { min: "", max: "" };
  return { min: Math.max(0, Math.round(b * 0.35)), max: Math.round(b * 1.2) };
}

// Mette insieme le parole che descrivono il capo. L'ordine conta poco per
// Google, ma la precisione sì: "blu notte" trova più cose di "blu".
export function descriviCapo({ capo = "", colore = "", taglia = "", materiale = "", genere = "" } = {}) {
  return [
    capo.trim(),
    // Il genere è la prima parola che toglie di mezzo metà dei risultati, e
    // fino a ieri non arrivava a Google: si impostava "uomo" nel profilo, si
    // premeva "Cerca nei negozi scelti", e la ricerca partiva senza. Da
    // "camicia bianca" a "camicia bianca da uomo" cambia tutto.
    genere === "uomo" ? "da uomo" : genere === "donna" ? "da donna" : "",
    colore.trim(),
    materiale.trim(),
    taglia.trim() && `taglia ${taglia.trim()}`,
  ]
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ");
}

/**
 * I negozi in cui ha senso cercare, per chi sta cercando.
 *
 * Cinque dei negozi in elenco vendono solo da donna e due solo da uomo:
 * infilarli tutti nella stessa ricerca voleva dire mandare un uomo dentro
 * Kocca, Rinascimento, Vicolo, Fracomina e Pinko, che di roba da uomo non ne
 * hanno neanche una. Non è un filtro in più: è il motivo per cui l'elenco è
 * scelto invece che completo.
 */
// C'è davvero qualcosa da cercare? Il genere da solo non conta: da quando
// entra anche lui nelle parole, "da uomo" bastava a far sembrare valida una
// ricerca in cui non era stato scritto nessun capo.
const qualcosaDaCercare = ({ capo = "", colore = "", materiale = "" } = {}) =>
  Boolean(capo.trim() || colore.trim() || materiale.trim());

export function negoziPerGenere(negozi = [], genere = "") {
  if (!genere) return negozi;
  return negozi.filter((n) => !n.genere || n.genere === genere);
}

// Ricerca su Google Shopping, con fascia di prezzo applicata.
export function urlShopping({ capo, colore, taglia, materiale, genere = "", min, max } = {}) {
  if (!qualcosaDaCercare({ capo, colore, materiale })) return null;
  const q = descriviCapo({ capo, colore, taglia, materiale, genere });

  const tbs = ["mr:1"];
  if (min !== "" && min != null) tbs.push(`price:1`, `ppr_min:${Math.round(Number(min))}`);
  if (max !== "" && max != null) {
    if (!tbs.includes("price:1")) tbs.push("price:1");
    tbs.push(`ppr_max:${Math.round(Number(max))}`);
  }

  const p = new URLSearchParams({ q, tbm: "shop", hl: "it", gl: "IT" });
  if (tbs.length > 1) p.set("tbs", tbs.join(","));
  return `https://www.google.com/search?${p.toString()}`;
}

// Ricerca ristretta ai soli negozi scelti: niente Shein, niente Temu,
// niente marketplace a caso. È qui che l'app tiene la sua promessa.
export function urlNeiNegozi({ capo, colore, taglia, materiale, genere = "", negozi = [] } = {}) {
  if (!qualcosaDaCercare({ capo, colore, materiale }) || !negozi.length) return null;
  const q = descriviCapo({ capo, colore, taglia, materiale, genere });
  const siti = negozi.map((d) => `site:${d}`).join(" OR ");
  const p = new URLSearchParams({ q: `${q} (${siti})`, hl: "it", gl: "IT" });
  return `https://www.google.com/search?${p.toString()}`;
}

// Link diretto alla ricerca interna di un singolo negozio, quando esiste:
// più preciso di Google, perché è il negozio a cercare nel proprio catalogo.
export function negoziPerFascia({ escludiFast = false, fascia = null } = {}) {
  return NEGOZI.filter((n) => (escludiFast ? !n.fast : true)).filter((n) =>
    fascia ? n.fascia === fascia || n.fascia === "second-hand" : true,
  );
}
