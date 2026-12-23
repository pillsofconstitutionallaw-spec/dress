-- L'importazione notturna smette di riscrivere i capi che non sono cambiati.
--
-- Fino a qui ogni notte ogni capo veniva riscritto: l'importazione li manda
-- tutti, e «aggiornato» diceva quali il negozio vendeva ancora, così quelli
-- rimasti indietro si toglievano. Ma riscrivere una riga in Postgres vuol
-- dire scriverne una nuova, con una voce nuova in ognuno dei nove indici:
-- ottantamila righe a notte, quasi tutta la tabella, per cambiare una data.
--
-- Sul piano gratuito il disco ha una quota, e il 23 dicembre 2026 la
-- lettura di una pagina che non stava in memoria costava un quarto di
-- secondo: una ricerca nuova ne leggeva una quindicina, e «giacca» la prima
-- volta impiegava quattro secondi, la seconda un decimo. La riscrittura
-- notturna era la spesa più grande, e in più buttava fuori dalla memoria le
-- pagine che servono alle ricerche.
--
-- Adesso:
--   · un capo identico a quello salvato non si riscrive, finché la sua data
--     ha meno di due giorni; poi sì, una volta, per dire che c'è ancora;
--   · chi è sparito da un negozio letto tutto lo dice l'elenco dei capi
--     visti stanotte (togli_spariti, qui sotto), non la data;
--   · la pulizia settimanale (pulisci_catalogo.sql) controlla che
--     l'importazione lavori guardando gli ultimi tre giorni invece di uno:
--     vedi lì.

-- «Uguale» vuol dire uguale in tutto quello che arriva dal negozio. Restano
-- fuori l'identità, la data, e le due colonne che Postgres calcola da sé
-- (cerca, colore_cube): in questo momento del salvataggio non sono ancora
-- state calcolate, e confrontarle direbbe sempre «diverso».
create or replace function public.salta_se_uguale()
returns trigger
language plpgsql
as $$
begin
  if old.aggiornato > now() - interval '2 days'
     and (to_jsonb(new) - array['id', 'aggiornato', 'cerca', 'colore_cube'])
       = (to_jsonb(old) - array['id', 'aggiornato', 'cerca', 'colore_cube']) then
    -- Niente da scrivere: la riga resta quella che è, e gli altri trigger
    -- (prodotti_touch, che rinfresca la data) non partono.
    return null;
  end if;
  return new;
end;
$$;

-- Il nome comincia per «a» perché Postgres fa girare i trigger in ordine
-- alfabetico, e questo deve venire prima di prodotti_touch.
drop trigger if exists prodotti_a_salta_se_uguale on public.prodotti;
create trigger prodotti_a_salta_se_uguale
  before update on public.prodotti
  for each row execute function public.salta_se_uguale();

-- I capi di un negozio che stanotte non c'erano.
--
-- Con prova = true li conta soltanto: l'importazione prima guarda quanti
-- sono, e se sono troppi per crederci non tocca niente (vedi togliSpariti in
-- scripts/importa-catalogo.mjs).
create or replace function public.togli_spariti(negozio_nome text, visti text[], prova boolean default true)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  n integer;
begin
  if prova then
    select count(*) into n from public.prodotti
    where negozio = negozio_nome and not (id_esterno = any(visti));
  else
    delete from public.prodotti
    where negozio = negozio_nome and not (id_esterno = any(visti));
    get diagnostics n = row_count;
  end if;
  return n;
end;
$$;

-- Toglie capi dal catalogo: la chiama solo l'importazione, con la chiave di
-- servizio. Chi usa l'app non deve poterla nemmeno vedere.
revoke execute on function public.togli_spariti(text, text[], boolean) from public, anon, authenticated;
grant execute on function public.togli_spariti(text, text[], boolean) to service_role;

notify pgrst, 'reload schema';
