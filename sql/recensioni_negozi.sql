-- Le recensioni dei negozi, scritte da chi usa Dress.
--
-- Un negozio qui è un negozio della mappa, e si chiama come lo chiama
-- OpenStreetMap: «node123», «way456». Non c'è una tabella dei negozi da
-- tenere allineata: il codice viene da lì e lì resta.
--
-- Tre scelte, e perché.
--
-- 1. Una recensione a testa per negozio. Chi ci torna e cambia idea la
--    corregge, non ne aggiunge una seconda: altrimenti la media la fa chi
--    scrive di più, non chi ci è stato.
--
-- 2. Chi l'ha scritta non si vede. La tabella ha l'utente, perché serve a
--    sapere di chi è e a lasciargliela correggere; ma a chi legge arrivano
--    solo stelle, testo e data, dalla vista qui sotto. Un nome accanto a
--    «il commesso era scortese» è un problema per chi l'ha scritto, e non
--    aggiunge niente a chi legge.
--
-- 3. Una riga si può nascondere («nascosta») senza cancellarla: se qualcuno
--    scrive una cosa che non va, la si toglie dalla vista e resta la traccia.
--    Chi l'ha scritta non può farla ricomparire da sé.

create table if not exists public.recensioni_negozi (
  id        bigserial primary key,
  negozio   text not null check (negozio ~ '^(node|way|relation)[0-9]{1,15}$'),
  utente    uuid not null references auth.users(id) on delete cascade,
  stelle    smallint not null check (stelle between 1 and 5),
  testo     text check (testo is null or char_length(testo) <= 600),
  creata    timestamptz not null default now(),
  cambiata  timestamptz not null default now(),
  nascosta  boolean not null default false,
  unique (negozio, utente)
);

create index if not exists recensioni_negozi_negozio on public.recensioni_negozi (negozio, cambiata desc);
create index if not exists recensioni_negozi_utente  on public.recensioni_negozi (utente, creata desc);

alter table public.recensioni_negozi enable row level security;

-- Chi non ha fatto l'accesso la tabella non la tocca nemmeno: le regole qui
-- sotto gli darebbero comunque zero righe, ma è meglio che la domanda sia
-- rifiutata che risposta a vuoto. Gli anonimi leggono dalla vista.
revoke all on public.recensioni_negozi from anon;
revoke all on sequence public.recensioni_negozi_id_seq from anon;

drop policy if exists "recensioni: leggi le tue"     on public.recensioni_negozi;
drop policy if exists "recensioni: scrivi la tua"    on public.recensioni_negozi;
drop policy if exists "recensioni: correggi la tua"  on public.recensioni_negozi;
drop policy if exists "recensioni: togli la tua"     on public.recensioni_negozi;

-- Dalla tabella ognuno legge solo le sue. Quelle degli altri si leggono
-- dalla vista, che l'utente non lo porta.
create policy "recensioni: leggi le tue"
  on public.recensioni_negozi for select
  to authenticated
  using (auth.uid() = utente);

create policy "recensioni: scrivi la tua"
  on public.recensioni_negozi for insert
  to authenticated
  with check (auth.uid() = utente and not nascosta);

-- Una recensione nascosta non si corregge: correggendola si potrebbe
-- rimettere nascosta = false e farla ricomparire.
create policy "recensioni: correggi la tua"
  on public.recensioni_negozi for update
  to authenticated
  using (auth.uid() = utente and not nascosta)
  with check (auth.uid() = utente and not nascosta);

create policy "recensioni: togli la tua"
  on public.recensioni_negozi for delete
  to authenticated
  using (auth.uid() = utente);

-- Dieci recensioni nuove al giorno a testa. Nessuno visita dieci negozi in
-- un giorno e ha qualcosa da dire su tutti; chi ne scrive cento sta facendo
-- un'altra cosa. Lo controlla il database, così vale qualunque strada
-- prenda la richiesta.
create or replace function public.recensioni_al_giorno()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(*) from public.recensioni_negozi
      where utente = new.utente and creata > now() - interval '1 day') >= 10 then
    raise exception 'TROPPE_RECENSIONI' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists recensioni_al_giorno on public.recensioni_negozi;
create trigger recensioni_al_giorno
  before insert on public.recensioni_negozi
  for each row execute function public.recensioni_al_giorno();

-- Quello che si legge in pubblico: senza utente, senza le nascoste.
--
-- La vista gira coi permessi di chi l'ha creata, non di chi la legge — è il
-- comportamento normale delle viste, ed è voluto: chi legge non ha accesso
-- alla tabella, e la vista gli mostra solo queste cinque colonne.
create or replace view public.recensioni_pubbliche as
  select id, negozio, stelle, testo, cambiata as quando
  from public.recensioni_negozi
  where not nascosta;

-- La media di ogni negozio. Il «quante» serve a chi la mostra: con una o due
-- recensioni una media non vuol dire niente, e l'app la mostra da tre in su.
create or replace view public.medie_negozi as
  select negozio,
         round(avg(stelle)::numeric, 1) as media,
         count(*)::int as quante
  from public.recensioni_negozi
  where not nascosta
  group by negozio;

revoke all on public.recensioni_pubbliche from anon, authenticated;
revoke all on public.medie_negozi        from anon, authenticated;
grant select on public.recensioni_pubbliche to anon, authenticated;
grant select on public.medie_negozi        to anon, authenticated;
