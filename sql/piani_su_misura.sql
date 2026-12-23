-- Le ricerche si pianificano ogni volta sui valori veri.
--
-- PostgREST, che sta fra l'app e il database, prepara le domande una volta e
-- le riusa. Postgres, dopo cinque esecuzioni di una domanda preparata, prova
-- un piano «generico», che va bene per qualunque valore, e se gli sembra
-- buono lo tiene. Per la ricerca del catalogo non lo è: il piano giusto
-- dipende dalla parola cercata e dai colori, e uno che vada bene per tutti
-- li scorre tutti.
--
-- Misurato il 23 dicembre 2026, la stessa ricerca dei jeans otto volte sullo
-- stesso collegamento: cinque volte 0,1 secondi, la sesta 6,1, poi fra 0,7 e
-- 0,9. Dal sito questo era «il catalogo non ha risposto», a caso, una ricerca
-- sì e una no. Con il piano rifatto ogni volta: dieci su dieci a 0,1.
--
-- Il prezzo è ripianificare a ogni domanda, che qui costa qualche
-- millisecondo contro i secondi persi.
alter role anon          set plan_cache_mode = force_custom_plan;
alter role authenticated set plan_cache_mode = force_custom_plan;

-- PostgREST legge le impostazioni dei ruoli all'avvio: va avvisato.
notify pgrst, 'reload config';
