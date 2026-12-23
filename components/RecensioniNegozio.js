"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch, getUser } from "@/lib/session";
import { RECENSIONI_PER_UNA_MEDIA, TESTO_MASSIMO, scriviMedia } from "@/lib/recensioni";

// Le recensioni di un negozio, dentro la sua scheda nella mappa.
//
// Si caricano quando la scheda si apre, non con l'elenco: trenta negozi per
// trenta richieste, per leggere le recensioni di quello che interessa.
// Nell'elenco basta la media, e quella arriva già con i negozi.

const stelline = (n) => "★".repeat(n) + "☆".repeat(5 - n);

const quando = (data) =>
  new Date(data).toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" });

export default function RecensioniNegozio({ negozio }) {
  const [stato, setStato] = useState(null);
  const [utente, setUtente] = useState(undefined);
  const [stelle, setStelle] = useState(0);
  const [testo, setTesto] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [messaggio, setMessaggio] = useState("");

  const carica = useCallback(async () => {
    try {
      const d = await apiFetch(`/api/recensioni?negozio=${encodeURIComponent(negozio)}`);
      setStato(d);
      if (d?.mia) {
        setStelle(d.mia.stelle);
        setTesto(d.mia.testo || "");
      }
    } catch {
      // Le recensioni sono un di più: se non si leggono, la scheda resta
      // quella che era, con indirizzo e indicazioni.
      setStato({ attive: false });
    }
  }, [negozio]);

  useEffect(() => {
    carica();
    getUser().then((u) => setUtente(u || null)).catch(() => setUtente(null));
  }, [carica]);

  if (!stato?.attive) return null;

  const salva = async () => {
    setSalvando(true);
    setMessaggio("");
    try {
      await apiFetch("/api/recensioni", { method: "POST", body: { negozio, stelle, testo } });
      setMessaggio(stato.mia ? "Aggiornata." : "Pubblicata. Grazie.");
      await carica();
    } catch (e) {
      setMessaggio(e.message);
    }
    setSalvando(false);
  };

  const togli = async () => {
    setSalvando(true);
    setMessaggio("");
    try {
      await apiFetch(`/api/recensioni?negozio=${encodeURIComponent(negozio)}`, { method: "DELETE" });
      setStelle(0);
      setTesto("");
      setMessaggio("Tolta.");
      await carica();
    } catch (e) {
      setMessaggio(e.message);
    }
    setSalvando(false);
  };

  const { media, quante, ultime = [], mia } = stato;

  return (
    <div style={{ borderTop: "1px solid var(--line)", paddingTop: 14, display: "grid", gap: 12 }}>
      <span className="label" style={{ marginBottom: 0 }}>Recensioni di chi usa Dress</span>

      <p style={{ margin: 0, fontSize: 14 }}>
        {media
          ? <><strong style={{ fontWeight: 500 }}>{scriviMedia(media.media)} ★</strong> su {media.quante} recensioni</>
          : quante
            ? `${quante === 1 ? "Una recensione" : `${quante} recensioni`}: la media la mostriamo da ${RECENSIONI_PER_UNA_MEDIA} in su.`
            : "Ancora nessuna recensione."}
      </p>

      {ultime.length ? (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 10 }}>
          {ultime.map((r) => (
            <li key={r.id} style={{ fontSize: 14 }}>
              <span aria-label={`${r.stelle} stelle su 5`}>{stelline(r.stelle)}</span>
              <span className="muted" style={{ fontSize: 12, marginLeft: 8 }}>{quando(r.quando)}</span>
              {r.testo ? <p style={{ margin: "4px 0 0", whiteSpace: "pre-wrap" }}>{r.testo}</p> : null}
            </li>
          ))}
        </ul>
      ) : null}

      {utente === null ? (
        <p className="muted" style={{ margin: 0, fontSize: 13 }}>
          Ci sei stato? <Link href="/">Accedi</Link> per scriverne una.
        </p>
      ) : utente ? (
        mia?.nascosta ? (
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>
            La tua recensione è stata nascosta e non si può più cambiare.
          </p>
        ) : (
          <div style={{ display: "grid", gap: 10 }}>
            <div role="radiogroup" aria-label="Quante stelle" style={{ display: "flex", gap: 4 }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={stelle === n}
                  aria-label={`${n} ${n === 1 ? "stella" : "stelle"}`}
                  onClick={() => setStelle(n)}
                  style={{ background: "none", border: 0, padding: "2px 4px", fontSize: 24, lineHeight: 1, cursor: "pointer", color: "var(--ink)" }}
                >
                  {n <= stelle ? "★" : "☆"}
                </button>
              ))}
            </div>
            <textarea
              className="control"
              rows={3}
              maxLength={TESTO_MASSIMO}
              value={testo}
              onChange={(e) => setTesto(e.target.value)}
              placeholder="Com'è andata? (facoltativo)"
              aria-label="La tua recensione"
            />
            <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
              <button type="button" className="btn" onClick={salva} disabled={!stelle || salvando}>
                {mia ? "Aggiorna la mia" : "Pubblica"}
              </button>
              {mia ? (
                <button type="button" onClick={togli} disabled={salvando}
                  style={{ background: "none", border: 0, padding: 0, font: "inherit", fontSize: 13, textDecoration: "underline", cursor: "pointer", color: "inherit" }}>
                  Toglila
                </button>
              ) : null}
              <span className="muted" style={{ fontSize: 12 }}>
                {testo.length > TESTO_MASSIMO - 100 ? `${testo.length}/${TESTO_MASSIMO} · ` : ""}
                Senza nome: nessuno vede chi l&apos;ha scritta.
              </span>
            </div>
            {messaggio ? <p role="status" style={{ margin: 0, fontSize: 13 }}>{messaggio}</p> : null}
          </div>
        )
      ) : null}
    </div>
  );
}
