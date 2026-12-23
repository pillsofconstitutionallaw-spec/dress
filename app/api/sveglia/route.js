import { NextResponse } from "next/server";
import { getSupabaseAnon } from "@/lib/supabaseClient";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 15;

// La sveglia del database. Vercel la chiama una volta al giorno (vercel.json).
//
// Sul piano gratuito Supabase mette in pausa un progetto dopo sette giorni
// senza traffico, e un progetto in pausa sparisce da internet: l'app non si
// apre più. Il traffico di tutte le notti lo fanno già i lavori di GitHub,
// ma GitHub li spegne da solo dopo sessanta giorni senza commit — il 9
// dicembre 2026 è successo, e due settimane dopo il database era fermo.
// Questa sveglia non dipende da GitHub: se una delle due si ferma, l'altra
// basta.
//
// Una riga sola, mai dalla cache: una risposta servita dalla rete senza
// arrivare al database non sveglierebbe niente.
export async function GET() {
  const supabase = getSupabaseAnon();
  if (!supabase) return NextResponse.json({ ok: false, motivo: "Supabase non configurato" });

  const { error } = await supabase.from("tendenze").select("taglio").limit(1);
  return NextResponse.json(
    { ok: !error, ...(error ? { motivo: "Archivio non raggiungibile" } : {}) },
    { status: error ? 503 : 200, headers: { "Cache-Control": "no-store" } },
  );
}
