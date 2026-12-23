// Le voci della barra in basso e le schede di ognuna. Le icone stanno in
// components/Cornice.js: qui solo i dati, perché si possano provare.
//
// Quattro posti, non dodici.
//
// La barra in basso aveva sei voci, più una rotella in alto, più otto schede
// nel Guardaroba che portavano alle stesse pagine e ad altre che dalla barra
// non si raggiungevano: i saldi, gli smalti, i negozi vicini. Chi apriva
// l'app non sapeva da dove cominciare, e chi cercava una cosa doveva
// ricordarsi da quale porta si entrava.
//
// Adesso ogni pagina sta dentro uno di quattro posti, e ogni posto ha in
// alto le sue schede. Una pagina che non è nella barra si trova lo stesso,
// perché sta sotto la voce di cui fa parte.
export const SEZIONI = [
  {
    href: "/tuo-stile",
    label: "I miei colori",
    schede: [
      { href: "/tuo-stile", label: "Colori e stili" },
      { href: "/unghie", label: "Smalti" },
      { href: "/colors", label: "Colori dell'anno" },
    ],
  },
  {
    href: "/cerca",
    label: "Cerca",
    schede: [
      { href: "/cerca", label: "Catalogo" },
      { href: "/offers", label: "In sconto" },
      { href: "/vicini", label: "Vicino a te" },
    ],
  },
  {
    href: "/armadio",
    label: "Armadio",
    // Cinque schede non stavano su un telefono: le ultime finivano fuori
    // dallo schermo. Abbina e Vendi si fanno sui propri capi, e da «I miei
    // capi» ci si arriva con due tasti; restano pagine dell'Armadio.
    schede: [
      { href: "/armadio", label: "I miei capi" },
      { href: "/dashboard", label: "Preferiti" },
      { href: "/outfit", label: "Completi" },
    ],
    anche: ["/wardrobe", "/vendi"],
  },
  {
    // Le impostazioni stavano sotto una rotella fissa in alto a destra, che
    // copriva i titoli delle pagine. Sono cose del proprio account: stanno
    // col profilo.
    href: "/profilo",
    label: "Profilo",
    schede: [
      { href: "/profilo", label: "Profilo" },
      { href: "/impostazioni", label: "Impostazioni" },
    ],
  },
];

export const dentro = (percorso, href) => percorso === href || percorso.startsWith(href + "/");

/** La voce della barra in basso a cui appartiene una pagina. */
export function sezioneDi(percorso) {
  return SEZIONI.find(
    (s) => s.schede.some((sc) => dentro(percorso, sc.href)) || (s.anche || []).some((h) => dentro(percorso, h)),
  );
}
