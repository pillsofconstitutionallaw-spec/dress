// Chiedere a Overpass, il motore di ricerca di OpenStreetMap, senza
// dipendere da un server solo.
//
// Overpass è un servizio pubblico tenuto da volontari, e ogni tanto è giù:
// il 23 dicembre 2026 il server principale rispondeva 502 e la mappa dei
// negozi diceva «non risponde» a tutti. Gli stessi dati li servono altri
// server, di altri volontari, con la stessa interfaccia: se il primo non
// risponde si chiede al successivo. Quasi sempre ne cade uno alla volta.

export const SERVER_OVERPASS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

// Senza un User-Agent riconoscibile Overpass risponde 406 e non spiega
// perché. Ci è costato il primo tentativo.
const CHI_SIAMO = "DressApp/1.0 (https://www.dressapp.it)";

/**
 * La risposta del primo server che ne dà una buona.
 *
 * Il tempo è diviso fra i server, non dato tutto al primo: Vercel ferma la
 * funzione a trenta secondi, e venticinque spesi ad aspettare un server
 * guasto lasciavano agli altri niente.
 *
 * @param domanda  la domanda in linguaggio Overpass
 * @param opzioni  server, tempo totale in millisecondi, e fetch (per le prove)
 * @returns gli "elements" della risposta; lancia un errore se nessuno risponde
 */
export async function chiediAOverpass(domanda, { server = SERVER_OVERPASS, tempo = 24000, fetch: prendi = fetch } = {}) {
  const fine = Date.now() + tempo;
  const errori = [];
  for (let i = 0; i < server.length; i++) {
    const resta = fine - Date.now();
    if (resta < 1500) break;
    // Al primo la metà del tempo, perché di solito è lui che risponde; agli
    // altri una parte uguale di quello che avanza.
    const quanto = i === 0 ? Math.round(resta / 2) : Math.round(resta / (server.length - i));
    try {
      const res = await prendi(server[i], {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": CHI_SIAMO },
        body: new URLSearchParams({ data: domanda }),
        signal: AbortSignal.timeout(quanto),
      });
      if (!res.ok) throw new Error(`${res.status}`);
      // Un server sovraccarico a volte risponde 200 con una pagina di testo
      // al posto dei dati: anche quello è un server che non ha risposto.
      const dati = await res.json();
      if (!Array.isArray(dati?.elements)) throw new Error("senza elements");
      return dati.elements;
    } catch (e) {
      errori.push(`${new URL(server[i]).hostname}: ${e?.message || e}`);
    }
  }
  throw new Error(`overpass: ${errori.join("; ") || "tempo finito"}`);
}
