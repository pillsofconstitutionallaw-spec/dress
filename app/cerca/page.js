"use client";

import { paletteAggiornata } from "@/lib/stagioni";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { taglieDa } from "@/lib/taglie";
import { NEGOZI, fasciaDaBudget, negoziPerGenere, ricerchePerFascia, urlShopping } from "@/lib/ricerca";
import CapiTrovati from "@/components/CapiTrovati";
import { soloCifre } from "@/lib/numeri";
import { riassuntoFiltri } from "@/lib/filtri";
import Perche from "@/components/Perche";

export default function Cerca() {
  const [capo, setCapo] = useState("");
  const [colore, setColore] = useState("");
  const [taglia, setTaglia] = useState("");
  // Le taglie del profilo: tolgono dai risultati i capi che nella tua
  // taglia non esistono. Diverse dalla «taglia» qui sopra, che è una parola
  // da aggiungere alla ricerca fuori dal catalogo.
  const [taglie, setTaglie] = useState({});
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const [escludiFast, setEscludiFast] = useState(true);
  const [palette, setPalette] = useState([]);
  const [capi, setCapi] = useState([]);
  const [cercando, setCercando] = useState(false);
  // «Non c'è niente così» e «non ho potuto chiedere» sono due cose diverse.
  // Vedi il messaggio in fondo, e il commento che gli sta accanto.
  const [guasto, setGuasto] = useState(false);
  const [tentativo, setTentativo] = useState(0);
  const [genere, setGenere] = useState("");
  const [stile, setStile] = useState("");
  const [stiliDisponibili, setStiliDisponibili] = useState([]);
  const [tagli, setTagli] = useState([]);
  // Un negozio solo, quando si arriva da «Guarda i suoi capi» sulla mappa.
  const [negozio, setNegozio] = useState("");

  // Se si arriva da un capo suggerito ("mocassini in pelle marrone"), la
  // casella è già compilata: il consiglio deve portare da qualche parte.
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get("capo")) setCapo(p.get("capo"));
    if (p.get("negozio")) setNegozio(p.get("negozio").slice(0, 80));
  }, []);

  // Cosa si porta adesso, contato sul catalogo.
  useEffect(() => {
    fetch("/api/tendenze")
      .then((r) => r.json())
      .then((d) => setTagli(d.tagli || []))
      // I tagli sono un di più: senza, la ricerca funziona uguale e i tasti
      // semplicemente non compaiono. Qui ingoiare è la scelta giusta.
      .catch(() => {});
  }, []);

  // La palette e il budget arrivano dall'analisi già fatta, se c'è.
  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem("dress:session") || "null");
      if (s?.result?.palette?.length) setPalette(paletteAggiornata(s.result));
      if (s?.result?.stili?.length) setStiliDisponibili(s.result.stili.map((x) => x.nome));
      if (s?.result?.stileScelto) setStile(s.result.stileScelto);
      setTaglie(taglieDa(s?.profile));
      const sesso = s?.profile?.sex;
      if (sesso === "female") setGenere("donna");
      else if (sesso === "male") setGenere("uomo");
      if (s?.budget) {
        const f = fasciaDaBudget(s.budget);
        setMin(String(f.min));
        setMax(String(f.max));
      }
    } catch {
      /* nessuna sessione salvata */
    }
  }, []);

  // I capi veri del catalogo: si cercano da soli appena c'è la palette.
  //
  // Che capo cerchi e di che colore adesso arrivano fin qui. Prima le due
  // caselle servivano solo a comporre i link verso Google: si sceglieva "blu
  // navy", i capi sotto restavano gli stessi, e sembrava che la scelta non
  // contasse niente — infatti non contava.
  useEffect(() => {
    if (!palette.length) return;
    let vivo = true;
    setCercando(true);
    // Si scrive una lettera alla volta: senza una pausa partirebbe una
    // ricerca per ogni tasto premuto.
    const quando = setTimeout(async () => {
      try {
        const res = await fetch("/api/capi", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            palette, min, max, genere,
            stile: stile || null,
            capo: capo.trim() || null,
            colore: colore || null,
            escludiFast, quanti: 48,
            taglie,
            negozio: negozio || null,
          }),
        });
        const dati = await res.json().catch(() => null);
        if (!vivo) return;
        if (!res.ok || !dati?.ok) throw new Error(String(res.status));
        setGuasto(false);
        setCapi(dati.capi || []);
      } catch {
        // I capi di prima si buttano, e non per pulizia: erano la risposta a
        // un'altra domanda. Lasciandoli, la riga qui sotto — «Filtrati:
        // «cappotto»» — li presenterebbe come i capi di questa.
        if (vivo) {
          setCapi([]);
          setGuasto(true);
        }
      }
      if (vivo) setCercando(false);
    }, capo ? 400 : 0);
    return () => {
      vivo = false;
      clearTimeout(quando);
    };
  }, [palette, min, max, genere, stile, capo, colore, escludiFast, tentativo, taglie, negozio]);

  // Anche la ricerca fuori tiene conto di chi sei: prima il tasto diceva
  // "cerca nei 48 negozi scelti" e ce li infilava tutti, Kocca e Pinko
  // compresi, che di roba da uomo non ne hanno. E alla ricerca su Google la
  // parola "uomo" non arrivava proprio.
  const negoziAmmessi = useMemo(
    () => negoziPerGenere(NEGOZI, genere).filter((n) => (escludiFast ? !n.fast : true)),
    [escludiFast, genere],
  );

  const attivi = riassuntoFiltri({ colore, taglia, min, max, genere, stile, escludiFast });

  const linkShopping = urlShopping({ capo, colore, taglia, genere, min, max });
  // Un link per fascia, e dentro ogni fascia a gruppi di dieci: Google non
  // legge oltre, e un solo link con cinquanta negozi ne cercava davvero dieci.
  const perFascia = ricerchePerFascia({ capo, colore, taglia, genere, negozi: negoziAmmessi });

  return (
    <div className="wrap" style={{ paddingTop: 48, paddingBottom: 48, maxWidth: 760 }}>
      <h1 className="h2">Cerca un capo</h1>
      <p className="muted" style={{ margin: "8px 0 0" }}>Descrivilo come lo diresti a voce.</p>
      {negozio ? (
        <div className="chips" style={{ marginTop: 16 }}>
          <button
            type="button"
            className="chip"
            aria-pressed="true"
            aria-label={`Togli il filtro: solo ${negozio}`}
            onClick={() => {
              setNegozio("");
              // Via anche dall'indirizzo: tornando indietro o ricaricando,
              // il filtro tolto non deve ricomparire.
              const u = new URL(window.location.href);
              u.searchParams.delete("negozio");
              window.history.replaceState(null, "", u);
            }}
          >
            Solo {negozio} <span aria-hidden="true" style={{ marginLeft: 6 }}>×</span>
          </button>
        </div>
      ) : null}

      <div style={{ display: "grid", gap: 22, marginTop: 24 }}>
        <div>
          <input
            className="control"
            aria-label="Che capo cerchi"
            value={capo}
            onChange={(e) => setCapo(e.target.value)}
            placeholder="es. jeans baggy chiaro, décolleté nere"
          />
          <Perche etichetta="Posso scrivere una marca?">
            Sì: se in catalogo non c’è, i link in fondo alla pagina la cercano fuori, ristretta ai
            negozi scelti.
          </Perche>
        </div>

        {tagli.length ? (
          <div>
            <span className="label">Di moda adesso</span>
            <div className="chips">
              {tagli.slice(0, 8).map((t) => (
                <button
                  key={t.taglio}
                  type="button"
                  className="chip"
                  onClick={() => setCapo((c) => (c.toLowerCase().includes(t.taglio.toLowerCase()) ? c : `${c} ${t.taglio}`.trim()))}
                >
                  {t.taglio}
                  <span className="muted" style={{ marginLeft: 6, fontSize: 11 }}>{t.quanti}</span>
                </button>
              ))}
            </div>
            <Perche etichetta="Come lo sappiamo?">
              Non è un’opinione: è quanti capi di quel taglio i negozi hanno in vendita in questo
              momento, contati sul catalogo.
            </Perche>
          </div>
        ) : null}

        {!palette.length ? (
          <p className="muted" style={{ fontSize: 14, margin: 0 }}>
            <Link href="/start" style={{ color: "var(--ink)", textDecoration: "underline", textUnderlineOffset: 3 }}>Fai l’analisi</Link> e qui troverai i tuoi colori già pronti.
          </p>
        ) : null}

        {/* I filtri in un pannello chiuso: aperti erano mezza pagina fra la
            ricerca e i risultati. Da chiuso dice quali sono accesi, perché il
            genere e il prezzo arrivano dal profilo e chi non li ha messi lui
            non sa che ci sono. */}
        <details className="filtri">
          <summary>
            <span style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontWeight: 500 }}>
              <span>Filtri{attivi.length ? ` · ${attivi.length} ${attivi.length === 1 ? "attivo" : "attivi"}` : ""}</span>
              <span className="segno" aria-hidden="true">+</span>
            </span>
            {attivi.length ? <span className="muted" style={{ fontSize: 13 }}>{attivi.join(" · ")}</span> : null}
          </summary>

          <div style={{ display: "grid", gap: 18, paddingBottom: 20 }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <label>
                <span className="label">Colore</span>
                {palette.length ? (
                  <select className="control" value={colore} onChange={(e) => setColore(e.target.value)}>
                    <option value="">Qualsiasi</option>
                    {palette.map((c) => (
                      <option key={c.hex} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                ) : (
                  <input className="control" value={colore} onChange={(e) => setColore(e.target.value)} placeholder="es. blu notte" />
                )}
              </label>
              <label>
                <span className="label">Taglia</span>
                <input className="control" value={taglia} onChange={(e) => setTaglia(e.target.value)} placeholder="es. 44" />
              </label>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <label>
                <span className="label">Prezzo da (€)</span>
                <input className="control" inputMode="numeric" value={min} onChange={(e) => setMin(soloCifre(e.target.value, 6))} placeholder="—" />
              </label>
              <label>
                <span className="label">Fino a (€)</span>
                <input className="control" inputMode="numeric" value={max} onChange={(e) => setMax(soloCifre(e.target.value, 6))} placeholder="es. 80" />
              </label>
            </div>

            <div>
              <span className="label">Per chi</span>
              <div className="chips">
                {[["uomo", "Uomo"], ["donna", "Donna"], ["", "Tutti"]].map(([id, nome]) => (
                  <button key={id || "tutti"} type="button" className="chip" aria-pressed={genere === id} onClick={() => setGenere(id)}>
                    {nome}
                  </button>
                ))}
              </div>
              <Perche etichetta="Cosa resta fuori?">
                Parte da come ti sei presentato nel profilo. Restano fuori i capi dell&apos;altro sesso e
                quelli da bambino — anche quando il negozio non lo scrive: una gonna la riconosciamo dal
                nome. Le sneaker, gli zaini e i berretti restano, perché non sono di nessun sesso.
              </Perche>
            </div>

            {stiliDisponibili.length ? (
              <div>
                <span className="label">Stile</span>
                <div className="chips">
                  <button type="button" className="chip" aria-pressed={!stile} onClick={() => setStile("")}>Tutti</button>
                  {stiliDisponibili.map((n) => (
                    <button key={n} type="button" className="chip" aria-pressed={n === stile} onClick={() => setStile(n === stile ? "" : n)}>
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <label style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <input type="checkbox" checked={escludiFast} onChange={(e) => setEscludiFast(e.target.checked)} />
              <span>Escludi il fast fashion</span>
            </label>

            {palette.length ? (
              <Perche etichetta="Perché il colore non sempre torna?">
                I colori proposti sono quelli della tua palette. I link verso Google però cercano
                <em> parole</em>, non colori: due capi chiamati “{palette[0].name}” possono essere tonalità
                diverse.
              </Perche>
            ) : null}
          </div>
        </details>
      </div>

      {(cercando || capi.length > 0) && (
        <section style={{ marginTop: 34 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 14 }}>
            <h2 className="h3" style={{ margin: 0 }}>
              {colore ? `Tutto il ${colore.toLowerCase()}` : stile ? `${stile}, nei tuoi colori` : "Dalla tua palette"}
            </h2>
            {capi.length ? <span className="muted" style={{ fontSize: 13 }}>{capi.length} capi</span> : null}
          </div>
          <CapiTrovati capi={capi} caricamento={cercando} />
          <p className="muted" style={{ fontSize: 12, marginTop: 12 }}>
            Sono capi veri, con il prezzo di adesso, presi dai cataloghi dei negozi.
            {[
              capo.trim() ? `che c'entrano con «${capo.trim()}»` : null,
              colore ? `del tuo ${colore.toLowerCase()}` : null,
              stile ? `di stile ${stile}` : null,
              genere ? `da ${genere}` : null,
            ].filter(Boolean).length
              ? ` Filtrati: ${[
                  capo.trim() ? `«${capo.trim()}»` : null,
                  colore ? colore.toLowerCase() : null,
                  stile || null,
                  genere || null,
                ].filter(Boolean).join(" · ")}.`
              : " Ordinati per quanto il colore corrisponde ai tuoi."}
          </p>
        </section>
      )}

      {/* Il catalogo non ha risposto. Prima si finiva sul messaggio qui
          sotto — «in catalogo non c'è niente che somigli a...» — che è una
          notizia sul catalogo data senza averlo guardato. Chi la legge
          cambia parola, riprova, e sbaglia di nuovo credendo di aver capito
          come funziona. */}
      {palette.length > 0 && !cercando && guasto && (
        <div style={{ marginTop: 30 }}>
          <p className="muted" style={{ margin: 0 }}>
            Il catalogo non ha risposto, quindi di questa ricerca non sappiamo niente —
            né che c'è, né che non c'è. Di solito basta riprovare.
          </p>
          <button type="button" className="btn-app" style={{ marginTop: 16 }}
            onClick={() => { setGuasto(false); setCercando(true); setTentativo((n) => n + 1); }}>
            Riprova
          </button>
        </div>
      )}

      {palette.length > 0 && !cercando && !guasto && capi.length === 0 && (
        <p className="muted" style={{ marginTop: 30 }}>
          {capo.trim()
            ? `In catalogo non c’è niente che somigli a «${capo.trim()}» dentro questi filtri. Prova con una parola più generica — “giubbino” invece di “giubbino North Face” — oppure cercalo fuori con i tasti qui sotto.`
            : colore
              ? `Di ${colore.toLowerCase()} non c’è niente dentro questa fascia di prezzo. Prova un altro colore della tua palette, o allarga il prezzo.`
              : "In catalogo non c’è ancora niente dei tuoi colori dentro questa fascia di prezzo. Prova ad allargarla, oppure cerca fuori con i tasti qui sotto."}
        </p>
      )}

      {/* Ultima riga, e piccola. Cercare fuori è quello che si fa quando qui
          non si è trovato niente: va in fondo, in una riga. Prima erano due
          tasti grossi seguiti dall'elenco di quarantotto domini — nomi da
          leggere invece che capi da guardare, e quello che ogni negozio ha
          davvero si scopre solo vedendolo, non leggendone l'indirizzo. */}
      <p className="muted" style={{ marginTop: 36, paddingTop: 18, borderTop: "1px solid var(--line)", fontSize: 13, lineHeight: 1.65 }}>
        {capo.trim() || colore ? (
          <>
            Non l&apos;hai trovato qui?{" "}
            {linkShopping ? (
              <a href={linkShopping} target="_blank" rel="noopener noreferrer">Confronta i prezzi su Google</a>
            ) : null}
            {perFascia.length ? ", oppure cercalo nei negozi che conosciamo, per fascia" : null}.
            {genere ? ` La ricerca fuori parte già “da ${genere}”, e i negozi che vendono solo all’altro sesso restano fuori.` : ""}
            {perFascia.map((f) => (
              <span key={f.id} style={{ display: "block", marginTop: 6 }}>
                <strong style={{ fontWeight: 500, color: "var(--ink)" }}>{f.etichetta}</strong>
                {" — "}
                {f.gruppi.map((g, i) => (
                  <span key={g.url}>
                    {i ? " · " : ""}
                    <a href={g.url} target="_blank" rel="noopener noreferrer">
                      {g.negozi.slice(0, 3).map((n) => n.nome).join(", ")}
                      {g.negozi.length > 3 ? ` e altri ${g.negozi.length - 3}` : ""}
                    </a>
                  </span>
                ))}
              </span>
            ))}
          </>
        ) : (
          "Scrivi che capo cerchi: qui sopra trovi quello che c’è in catalogo, e in fondo il link per cercarlo fuori."
        )}
      </p>

      {/* Il catalogo è grande ma è pur sempre uno schermo: c'è chi le cose
          vuole provarsele, e c'è un momento in cui la risposta giusta è un
          indirizzo, non un altro link. */}
      <p className="muted" style={{ fontSize: 13, marginTop: 26 }}>
        Preferisci provartele? <Link href="/vicini">Guarda i negozi qui intorno</Link>.
      </p>

    </div>
  );
}
