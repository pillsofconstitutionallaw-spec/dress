import { NextResponse } from "next/server";
import { getSupabaseAnon } from "@/lib/supabaseClient";
import { readJson, requireUser } from "@/lib/authServer";
import { codiceNegozioValido, mediaDaMostrare, normalizzaRecensione } from "@/lib/recensioni";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Le recensioni di un negozio della mappa.
//
// Chi può fare cosa lo decidono le regole del database
// (sql/recensioni_negozi.sql), non questo file: qui si controlla solo che la
// richiesta abbia senso, per rispondere con una frase invece che con un
// errore di Postgres. Vale lo stesso ragionamento scritto in
// app/api/armadio/route.js.

const SENZA_CACHE = { "Cache-Control": "no-store" };

// La tabella non c'è ancora: il file SQL non è stato applicato. Non è un
// guasto, è una funzione non ancora accesa, e la pagina semplicemente non la
// mostra.
const tabellaMancante = (e) =>
  /42P01|PGRST205|does not exist|Could not find the (table|relation)/i.test(`${e?.code || ""} ${e?.message || ""}`);

export async function GET(req) {
  const negozio = new URL(req.url).searchParams.get("negozio") || "";
  if (!codiceNegozioValido(negozio)) {
    return NextResponse.json({ error: "NEGOZIO_NON_VALIDO" }, { status: 400, headers: SENZA_CACHE });
  }
  const sb = getSupabaseAnon();
  if (!sb) return NextResponse.json({ ok: true, attive: false }, { headers: SENZA_CACHE });

  const [ultime, media] = await Promise.all([
    sb.from("recensioni_pubbliche").select("id, stelle, testo, quando")
      .eq("negozio", negozio).order("quando", { ascending: false }).limit(5),
    sb.from("medie_negozi").select("media, quante").eq("negozio", negozio).maybeSingle(),
  ]);
  const errore = ultime.error || media.error;
  if (errore) {
    if (tabellaMancante(errore)) return NextResponse.json({ ok: true, attive: false }, { headers: SENZA_CACHE });
    return NextResponse.json({ error: "Le recensioni non si leggono, in questo momento." }, { status: 503, headers: SENZA_CACHE });
  }

  // La propria, se chi guarda ha fatto l'accesso: serve a mostrargliela già
  // compilata invece di un modulo vuoto. Senza accesso, semplicemente no.
  let mia = null;
  if (req.headers.get("authorization")) {
    const { db } = await requireUser(req);
    if (db) {
      const { data } = await db.from("recensioni_negozi").select("stelle, testo, nascosta")
        .eq("negozio", negozio).maybeSingle();
      mia = data || null;
    }
  }

  return NextResponse.json(
    {
      ok: true,
      attive: true,
      ultime: ultime.data || [],
      quante: media.data?.quante || 0,
      media: mediaDaMostrare(media.data),
      mia,
    },
    { headers: SENZA_CACHE },
  );
}

export async function POST(req) {
  const { user, db, error } = await requireUser(req);
  if (error) return error;

  const { body, error: bruttoJson } = await readJson(req);
  if (bruttoJson) return bruttoJson;

  const { recensione, errore } = normalizzaRecensione(body);
  if (errore) return NextResponse.json({ error: errore }, { status: 400, headers: SENZA_CACHE });

  // Una a testa per negozio: scrivere di nuovo vuol dire correggere.
  const { error: err } = await db
    .from("recensioni_negozi")
    .upsert({ ...recensione, utente: user.id, cambiata: new Date().toISOString() }, { onConflict: "negozio,utente" });

  if (err) {
    if (/TROPPE_RECENSIONI/.test(err.message || "")) {
      return NextResponse.json({ error: "Per oggi ne hai scritte abbastanza: riprova domani." }, { status: 429, headers: SENZA_CACHE });
    }
    if (tabellaMancante(err)) {
      return NextResponse.json({ error: "Le recensioni non sono ancora attive." }, { status: 503, headers: SENZA_CACHE });
    }
    // Una recensione nascosta non si corregge (vedi il file SQL): la regola
    // del database la fa sembrare un permesso negato.
    if (/row-level security|42501/i.test(`${err.code || ""} ${err.message || ""}`)) {
      return NextResponse.json({ error: "Questa recensione non si può più cambiare." }, { status: 403, headers: SENZA_CACHE });
    }
    return NextResponse.json({ error: "Non siamo riusciti a salvarla. Riprova fra poco." }, { status: 500, headers: SENZA_CACHE });
  }
  return NextResponse.json({ ok: true }, { headers: SENZA_CACHE });
}

export async function DELETE(req) {
  const { user, db, error } = await requireUser(req);
  if (error) return error;

  const negozio = new URL(req.url).searchParams.get("negozio") || "";
  if (!codiceNegozioValido(negozio)) {
    return NextResponse.json({ error: "NEGOZIO_NON_VALIDO" }, { status: 400, headers: SENZA_CACHE });
  }
  const { error: err } = await db.from("recensioni_negozi").delete().eq("negozio", negozio).eq("utente", user.id);
  if (err) return NextResponse.json({ error: "Non siamo riusciti a toglierla. Riprova fra poco." }, { status: 500, headers: SENZA_CACHE });
  return NextResponse.json({ ok: true }, { headers: SENZA_CACHE });
}
