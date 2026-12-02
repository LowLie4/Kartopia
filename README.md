# Kartopía 🏁

Juego de carreras de karts 3D para navegador. 8 personajes originales, 3 circuitos, derrapes con mini-turbo, objetos y copa de 3 carreras.

- **En este PC:** 1 jugador, o 2 con pantalla dividida (J1: WASD · J2: flechas).
- **Online:** hasta 5 amigos, cada uno en su ordenador, entrando con un enlace. La IA rellena hasta 8 corredores.

## Jugar online

1. Abre la web del juego → **ONLINE** → escribe tu nombre → **Crear sala**.
2. Pulsa **Copiar enlace** y pásaselo a tus amigos (WhatsApp, Discord…).
3. Ellos abren el enlace, escriben su nombre y pulsan **Unirse**.
4. Cada uno elige personaje. El anfitrión elige modo, circuito y dificultad y pulsa **¡Empezar!**

También se puede entrar escribiendo el código de 5 letras en la pantalla Online.

**Cómo funciona:** el navegador de quien crea la sala hace de anfitrión. Decide objetos, golpes, vueltas y posiciones. Cada jugador conduce su kart en su propio PC, así los controles no tienen retraso. La conexión es directa entre navegadores (WebRTC con [Trystero](https://github.com/dmotz/trystero)) y no hace falta ningún servidor propio. Para encontrarse, los navegadores usan a la vez varios relés públicos de Nostr: si alguno cae, se usan los demás.

**Si no se puede crear la sala:** desactiva el bloqueador de anuncios en la web del juego o prueba con otra red, porque algunas redes de empresa o universidad bloquean estas conexiones.

- Si el anfitrión cierra la pestaña, la sala se cierra para todos.
- Si un invitado se va a mitad de carrera, su kart pasa a la IA.
- En algunas redes muy restrictivas (universidad, empresa, algunos datos móviles) la conexión directa puede fallar. Prueba con otra red o que haga de anfitrión otra persona.

## Controles

| Acción | Teclado | Mando |
|---|---|---|
| Acelerar / frenar | ↑ ↓ o W S | A / B (o gatillos) |
| Girar | ← → o A D | Stick izquierdo |
| Derrapar (mantén en la curva para el mini-turbo) | Espacio | RB |
| Usar objeto | X | LB o X |
| Pausa | Esc | Start |
| Silenciar | M | — |

Con 2 jugadores en el mismo PC: **J1** usa WASD, Espacio (derrape) y E (objeto). **J2** usa las flechas, Shift derecho (derrape) y Enter (objeto).

## Publicarlo en GitHub Pages

1. En GitHub: **New repository** → nombre `kartopia` → **Public** → *Create repository*.
2. En el repositorio vacío: **uploading an existing file**. Arrastra **todo el contenido** de la carpeta `kartopia` (`index.html`, `js/`, `vendor/`…), no la carpeta en sí. Pulsa **Commit changes**.
3. **Settings → Pages** → *Source: Deploy from a branch* → rama `main`, carpeta `/ (root)` → **Save**.
4. En 1–2 minutos estará en `https://TU-USUARIO.github.io/kartopia/`.

Con git desde la terminal:

```bash
cd kartopia
git init -b main
git add .
git commit -m "Kartopía"
git remote add origin https://github.com/TU-USUARIO/kartopia.git
git push -u origin main
```

Después activa Pages como en el paso 3.

## Probar en local

Los módulos JavaScript necesitan un servidor web (abrir `index.html` con doble clic no funciona):

```bash
cd kartopia
python3 -m http.server 8000
# abre http://localhost:8000
```

Los tests de la lógica (pista, física, carrera e IA) se lanzan con `node --test tests/`.

## Estructura

```
index.html        pantallas, HUD y estilos
js/main.js        menús, bucle del juego, modo online
js/track.js       circuitos (splines) y geometría de pista
js/physics.js     física arcade de los karts
js/race.js        vueltas, posiciones, objetos, choques
js/ai.js          IA de los rivales
js/render.js      gráficos 3D (Three.js)
js/audio.js       sonido y música sintetizados
js/input.js       teclado y mandos
js/net.js         conexión P2P (Trystero)
js/online.js      paquetes de red e interpolación
vendor/           Three.js 0.160 y Trystero 0.27 (incluidos para no depender de CDNs)
tests/            tests de la lógica (node --test)
```
