// Le recensioni dei negozi della mappa: cosa si accetta e cosa si mostra.
//
// Le regole vere stanno nel database (sql/recensioni_negozi.sql): una a
// testa per negozio, dieci al giorno, chi l'ha scritta non si vede. Qui c'è
// quello che serve prima di chiedere — rifiutare subito una cosa sbagliata,
// con una frase che si capisce — e dopo, per decidere cosa far vedere.

// Il codice di un negozio come lo costruisce lib/vicini.js da OpenStreetMap.
const CODICE = /^(node|way|relation)[0-9]{1,15}$/;

export const TESTO_MASSIMO = 600;

// Sotto questo numero una media non vuol dire niente: due persone che danno
// cinque stelle sono due persone, non un negozio da cinque stelle.
export const RECENSIONI_PER_UNA_MEDIA = 3;

export function codiceNegozioValido(codice) {
  return typeof codice === "string" && CODICE.test(codice);
}

/**
 * Quello che arriva dal browser, ripulito; o un errore da far leggere.
 *
 * @returns { recensione: { negozio, stelle, testo } } oppure { errore }
 */
export function normalizzaRecensione(dati) {
  const negozio = String(dati?.negozio || "").trim();
  if (!codiceNegozioValido(negozio)) return { errore: "Questo negozio non lo riconosciamo." };

  const stelle = Number(dati?.stelle);
  if (!Number.isInteger(stelle) || stelle < 1 || stelle > 5) {
    return { errore: "Scegli da una a cinque stelle." };
  }

  // Gli a capo restano, gli spazi in fila no: chi incolla un testo da un'altra
  // parte si porta dietro righe vuote e rientri che qui non servono.
  const testo = String(dati?.testo ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (testo.length > TESTO_MASSIMO) {
    return { errore: `Al massimo ${TESTO_MASSIMO} caratteri: questo ne ha ${testo.length}.` };
  }

  return { recensione: { negozio, stelle, testo: testo || null } };
}

/**
 * La media da mostrare, o null se le recensioni sono troppo poche.
 *
 * @param riga  { media, quante } dalla vista medie_negozi
 */
export function mediaDaMostrare(riga) {
  const quante = Number(riga?.quante) || 0;
  const media = Number(riga?.media);
  if (quante < RECENSIONI_PER_UNA_MEDIA || !Number.isFinite(media)) return null;
  return { media: Math.round(media * 10) / 10, quante };
}

// «4,5» come si scrive in italiano.
export function scriviMedia(media) {
  return media.toLocaleString("it-IT", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}
