# Para Luisa — camino de graduación

Experiencia web móvil con 11 casillas, personaje pixel-art y citas. Pensada para abrirse en el celular y compartirse por link (GitHub Pages).

## Desarrollo local

```bash
npm install
npm run dev
```

## Publicar en GitHub Pages

1. Sube este repo a GitHub (nombre sugerido: `luisa-graduation`).
2. En el repo: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Haz push a `main`. El workflow `.github/workflows/deploy.yml` publica el build.
4. El link quedará en: `https://<tu-usuario>.github.io/luisa-graduation/`

Si el repo no se llama `luisa-graduation`, cambia `base` en [`vite.config.js`](vite.config.js).

## Reemplazar textos

Edita [`src/stations.js`](src/stations.js): cada casilla tiene `title`, `verse` y `note`. La casilla 11 también tiene `finaleTitle` y `photo`.

## Reemplazar la foto del final

Sustituye el archivo:

`public/assets/photo-placeholder.jpg`

o cambia la ruta `photo` de la casilla 11 en `stations.js`.

## Controles

- **Subir / Bajar**: mueve al personaje entre casillas (1 abajo → 11 arriba).
- Durante la caminata los botones se bloquean.
- En la casilla 11 aparece la foto y “¡Felicitaciones, Luisa!”.
