// Le spiegazioni che dicono cose vere ma non servono a tutti: chiuse sotto
// una riga, aperte da chi le vuole. Un <details> e non uno stato React,
// perché si apre da tastiera e lo legge un lettore di schermo senza una riga
// di codice in più.
export default function Perche({ children, etichetta = "Perché?" }) {
  return (
    <details className="perche">
      <summary>{etichetta}</summary>
      <div>{children}</div>
    </details>
  );
}
