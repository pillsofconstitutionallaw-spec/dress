// Quali filtri di Cerca sono accesi, detti come si direbbero.
//
// Il pannello dei filtri sta chiuso, e un filtro che non si vede è un
// risultato che non si capisce: il genere e il prezzo arrivano dal profilo,
// e chi non li ha messi lui non sa che ci sono. Questo è il riassunto che
// resta visibile sotto il pannello chiuso.
//
// Escludere il fast fashion è il punto di partenza, quindi non si conta:
// si conta quando lo si toglie.
export function riassuntoFiltri({ colore, taglia, min, max, genere, stile, escludiFast } = {}) {
  const fuori = [];
  if (genere === "donna") fuori.push("Donna");
  if (genere === "uomo") fuori.push("Uomo");
  const da = String(min || "").trim();
  const a = String(max || "").trim();
  if (da && a) fuori.push(`${da}–${a} €`);
  else if (a) fuori.push(`fino a ${a} €`);
  else if (da) fuori.push(`da ${da} €`);
  if (colore) fuori.push(String(colore).toLowerCase());
  if (String(taglia || "").trim()) fuori.push(`taglia ${String(taglia).trim()}`);
  if (stile) fuori.push(stile);
  if (escludiFast === false) fuori.push("anche fast fashion");
  return fuori;
}
