# Glass Music

## Avvio (Node.js 20+)
    npm install
    npm run dev
Apri http://127.0.0.1:5173 e in Impostazioni premi "Prova le API".

## Spotify (opzionale: serve Premium a chi crea l'app)
1. https://developer.spotify.com/dashboard, crea un'app con Web API.
2. Redirect URI: http://127.0.0.1:5173/ (identico, con la barra finale).
3. Copia il Client ID in Impostazioni e accedi. Il Client Secret non serve.
Senza Premium: incolla righe "Artista - Titolo" o il contenuto di un CSV.

## Metterla online e installarla (gratis)
1. Estrai lo zip. Su github.com crea un account e un nuovo repository.
2. "uploading an existing file": trascina il CONTENUTO della cartella glass-music e conferma.
3. Su vercel.com accedi con GitHub (piano Hobby), importa il repository e premi Deploy.
4. Ottieni un indirizzo https. Per Spotify aggiungilo, con / finale, ai Redirect URI.

- iPhone: apri l'indirizzo in Safari, Condividi, Aggiungi alla schermata Home.
- Android: Chrome, menu, Installa app.
- Computer: Chrome o Edge, icona Installa nella barra dell'indirizzo.

## Non ancora incluso
Wikimedia Commons e altre fonti, ricerca per album, consigli, uso offline.
