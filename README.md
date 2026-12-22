# En una nota

Juego para adivinar canciones con un segundo de música. Acertar suma un punto y errar resta uno.
Quien crea la partida la maneja desde su celular;
los demás pulsan el botón rojo desde el suyo y la tele muestra el QR, los puntos y pone la música.

- `/` crear partida o entrar con código · `/crear` pantalla del creador · `/j/CODIGO` jugador · `/tv` tele

## Desarrollo

    redis-server --port 6399 --save ""
    REDIS_URL=redis://localhost:6399 npm run dev
    npm test

## Agregar listas o temas

Editá `scripts/listas.txt` (`# id | Nombre` y después `Título - Artista`) y corré:

    uvx --with yt-dlp python scripts/buscar-videos.py

Busca los videos de lo nuevo y actualiza `data/listas.json`. Se puede corregir a mano: `videos` son IDs de YouTube
en orden de preferencia; si uno no se puede reproducir, el juego usa el siguiente.

## Cómo funciona

El estado de cada sala vive en Redis (8 horas) y se escribe con comparación atómica, así gana el primer pulsador que llega.
Los cambios se avisan por pub/sub y llegan a cada pantalla por Server-Sent Events (`app/api/rooms/[code]/events`).
Las reglas están en `lib/game.ts`; `view()` decide qué ve cada pantalla para no filtrar respuestas.
