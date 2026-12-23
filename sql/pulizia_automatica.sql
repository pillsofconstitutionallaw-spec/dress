-- Il catalogo che si pulisce da solo, e le ricerche che non cadono a freddo.
--
-- Ogni notte l'importazione riscrive i capi e la pulizia toglie quelli
-- esauriti o spariti dai negozi (sql/pulisci_catalogo.sql). Ogni riga tolta
-- o riscritta lascia nella tabella la sua versione vecchia, una «riga morta»,
-- che le ricerche devono comunque scorrere finché qualcuno non la spazza via.
--
-- Spazzarle è il lavoro dell'autovacuum di Postgres, che però parte solo
-- quando le righe morte sono il 20% della tabella. Il 23 dicembre 2026 erano
-- 15.747 su 80.422 — il 19,6%, appena sotto — e la pulizia non partiva:
-- dopo un VACUUM a mano le stesse ricerche sono tornate sotto i 3,5 secondi.
-- Al 2% parte quasi ogni notte, dopo l'importazione, e il catalogo resta
-- pulito senza che nessuno ci pensi.

alter table public.prodotti set (
  autovacuum_vacuum_scale_factor  = 0.02,
  autovacuum_vacuum_threshold     = 1000,
  autovacuum_analyze_scale_factor = 0.02,
  autovacuum_analyze_threshold    = 1000
);

-- Le ricerche di chi non ha fatto l'accesso avevano tre secondi, quelle di
-- chi l'ha fatto otto. Tre bastano quando il catalogo è in memoria — misurate
-- fra 0,1 e 0,4 secondi — ma non quando il database lo deve rileggere dal
-- disco, che sul piano gratuito è lento: la stessa ricerca dei jeans è stata
-- misurata a 2,9 secondi a freddo, e fuori tempo dal sito, dove ai tre
-- secondi del database si somma il resto. A chi cerca «jeans» arrivava
-- «il catalogo non ha risposto».
--
-- Otto secondi sono il limite che hanno già gli utenti con l'accesso, e la
-- funzione che risponde a Cerca ha trenta secondi per finire
-- (app/api/capi/route.js): c'è posto anche per il ripiego sui colori
-- principali, se la prima domanda non ci sta.
alter role anon set statement_timeout = '8s';

-- PostgREST legge i limiti dei ruoli all'avvio: va avvisato.
notify pgrst, 'reload config';
