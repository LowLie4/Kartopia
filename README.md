# Kartopía 🏁

Juego de carreras de karts 3D para navegador. 12 personajes originales, 6 karts, 4 tipos de ruedas y 10 colores combinables, 9 circuitos en 3 copas, atajos secretos, obstáculos, derrapes con mini-turbo, rebufo, turbo de salida, monedas, trucos en rampa, 12 objetos, contrarreloj con fantasmas, ranking online, misiones diarias y tienda con cuentas para desbloquear personajes, karts, ruedas y colores.

**Circuitos:**
- **Copa Arcoíris:** Bahía Soleada, Cráter Ardiente y Ciudad Nocturna.
- **Copa Estrella:** Autopista Neón, Valle Nevado y Templo Perdido. Son más largos, con horquillas, chicanes y turbos que solo ocupan parte del carril.
- **⚡ Copa Trueno:** Mina Dorada (rocas que cruzan la pista rodando), Castillo Encantado (mazas con pinchos que se balancean) y Estación Orbital (pistones que caen sobre los carriles; su sombra se pone roja justo antes).

En una copa, cada carrera empieza con la parrilla en el orden en que acabasteis la anterior (el ganador, delante).

- **En este PC:** 1 jugador, o 2 con pantalla dividida (J1: WASD · J2: flechas).
- **Online:** hasta 5 amigos, cada uno en su ordenador, entrando con un enlace. La IA rellena hasta 8 corredores.

## Jugar online

1. Abre la web del juego → **ONLINE** → escribe tu nombre → **Crear sala**.
2. Pulsa **Copiar enlace** y pásaselo a tus amigos (WhatsApp, Discord…).
3. Ellos abren el enlace, escriben su nombre y pulsan **Unirse**.
4. Cada uno elige su combinación (personaje, kart, ruedas y color; se pueden repetir). El anfitrión elige modo, circuito y dificultad y pulsa **¡Empezar!**

También se puede entrar escribiendo el código de 5 letras en la pantalla Online.

**Cómo funciona:** el navegador de quien crea la sala hace de anfitrión. Decide objetos, golpes, vueltas y posiciones. Cada jugador conduce su kart en su propio PC, así los controles no tienen retraso. La conexión es directa entre navegadores (WebRTC con [Trystero](https://github.com/dmotz/trystero)) y no hace falta ningún servidor propio. Para encontrarse, los navegadores usan a la vez varios relés públicos de Nostr: si alguno cae, se usan los demás.

**Si no se puede crear la sala:** desactiva el bloqueador de anuncios en la web del juego o prueba con otra red, porque algunas redes de empresa o universidad bloquean estas conexiones.

- Si el anfitrión cierra la pestaña, la sala se cierra para todos.
- Si un invitado se va a mitad de carrera, su kart pasa a la IA.
- En algunas redes muy restrictivas (universidad, empresa, algunos datos móviles) la conexión directa puede fallar. Prueba con otra red o que haga de anfitrión otra persona.
- Cuando ya solo quedan bots por llegar, la carrera termina y su tiempo se estima según por dónde iban (≈).
- Si llegas a meta antes que otros jugadores, puedes ver su carrera: ← → cambia de jugador.
- Si alguien entra en la sala con una carrera ya empezada, la ve como espectador (← → cambia de jugador) y entra en el juego al volver a la sala.

## Trucos de pilotaje

- **Turbo de salida:** pisa el acelerador cuando se enciende la 2.ª luz del semáforo. Mientras aceleras en la parrilla sale humo del tubo de escape (negro si has pisado demasiado pronto y se va a ahogar el motor).
- **Atajos secretos:** cada circuito tiene un camino de tierra escondido detrás de unos matorrales, por un hueco del muro. Ahorra unos 50 m, pero la tierra frena un poco (con turbo no).
- **Saltos:** algunas rampas solo ocupan un lado de la pista.
- **Contravolante:** derrapando, girar hacia el otro lado abre la curva, pero el kart sigue girando un poco hacia el lado del derrape.
- **Rebufo:** ponte justo detrás de otro kart; cuando se llena la barra, sales con un mini-turbo.
- **Derrape:** chocar con otro kart ya no lo cancela.
- **Misil:** si te persigue uno, verás un aviso abajo con la distancia. Es el momento de sacar el escudo.
- **Récords:** se guardan tu mejor vuelta y tu mejor carrera en cada circuito.

## Controles

| Acción | Teclado | Mando |
|---|---|---|
| Acelerar / frenar | ↑ ↓ o W S | A / B (o gatillos) |
| Girar | ← → o A D | Stick izquierdo |
| Derrapar (mantén en la curva para el mini-turbo) | Espacio | RB |
| Lanzar objeto hacia delante | E | X (□) |
| Lanzar objeto hacia atrás | X | Y (△) o LB |
| Pausa | Esc | Start |
| Silenciar | M | — |

Con 2 jugadores en el mismo PC: **J1** usa WASD, Espacio (derrape), E (objeto adelante) y Q (atrás). **J2** usa las flechas, Shift derecho (derrape), Enter (objeto adelante) y - (atrás).

## Objetos

El objeto que te toca depende de tu posición: el primero recibe objetos flojos (monedas, aceite, escudo, bomba) y los últimos, objetos para remontar o atacar (cometa, turbo, misil, rayo, tinta).

| Objeto | Qué hace |
|---|---|
| 🚀 Misil | Persigue al de delante (E) o al de detrás (X) |
| 🛢️ Aceite | Charco detrás (X) o lanzado por delante (E) |
| 💣 Bomba | Lanzada adelante (E) o soltada atrás (X); explota en área |
| ⚡ Turbo | Acelerón |
| 🛡️ Escudo | Bloquea un golpe |
| 🌩️ Rayo | Encoge a todos los que van delante |
| ☄️ Cometa | Piloto automático invencible y muy rápido; arrolla a quien toques |
| 🦑 Tinta | Mancha la pantalla y frena a todos los que van delante |
| 💰 Monedas | +3 monedas |
| 🧊 Bola de hielo | Va recta (E) o hacia atrás (X), rebota en los muros y congela a quien toque |
| 🧲 Imán | Te arrastra hacia el de delante; al alcanzarlo le robas 2 monedas |
| 👻 Fantasma | 3,5 s intangible (nada te golpea y atraviesas a los demás) y le quitas el objeto al más cercano de delante que tenga uno |

Los obstáculos de la Copa Trueno también te hacen trompo; con la cometa o el fantasma pasas sin problema.

## Contrarreloj, ranking y misiones

- **⏱ Contrarreloj:** tú solo contra el reloj, con 3 turbos. Puedes correr contra el fantasma de tu mejor vuelta y, con cuenta, contra el del récord mundial. En cada vuelta ves si vas por delante o por detrás (±).
- **🏆 Ranking:** los 20 mejores tiempos de cada circuito y quién ha ganado más monedas. Hace falta tener las cuentas activadas (sin ellas solo ves tus récords locales).
- **🎯 Misiones:** 3 misiones nuevas cada día (fácil, media y difícil), como ganar una carrera, coger un atajo o hacer turbos de salida. Al completarlas cobras 60, 100 o 150 monedas.
## Cuentas y tienda

Cada carrera da monedas (menos que antes, para que cueste más desbloquearlo todo): según tu puesto, las monedas que cojas en pista, la dificultad, el bonus online y el puesto final de la copa. Con ellas desbloqueas en la **🛒 Tienda** personajes, karts, ruedas y colores. Al empezar tienes 4 personajes, 2 karts, 2 ruedas y 4 colores, más 300 monedas.

- **Sin configurar nada**, todo el mundo juega como invitado y el monedero se guarda en su navegador.
- **Con cuentas** (inicio de sesión con nombre y contraseña), el monedero se guarda en una base de datos gratuita de [Supabase](https://supabase.com) y sirve desde cualquier PC.

### Activar las cuentas (unos 5 minutos, gratis)

1. Crea una cuenta en supabase.com → **New project** (elige región Europa y una contraseña de base de datos cualquiera).
2. En el proyecto: **SQL Editor → New query**, pega todo el contenido de `supabase/schema.sql` y pulsa **Run**.
3. **Authentication → Sign In / Providers → Email**: desactiva **Confirm email** (los nombres de piloto se convierten en correos ficticios `nombre@kartopia.app`).
4. **Project Settings → API**: copia la **Project URL** y la clave **anon public**, y pégalas en `js/config.js`.
5. Sube los cambios a GitHub. En la web aparecerá **👤 Invitado** arriba a la derecha: pulsa ahí → **Crear cuenta**.

Mientras no hagas estos pasos, el formulario de inicio de sesión avisa de que las cuentas no están activadas; todo lo demás (tienda, misiones y contrarreloj) funciona guardándose en el navegador.

**Si ya tenías Supabase activado:** vuelve a ejecutar `supabase/schema.sql` entero (SQL Editor → pegar → Run). Se puede repetir sin perder datos, y añade lo necesario para el ranking, los fantasmas del récord y las misiones.

La clave `anon` es pública y puede ir en GitHub: la seguridad la ponen las reglas del SQL. Cada jugador solo puede leer su propio perfil, y nadie puede cambiar sus monedas directamente. Comprar y cobrar pasa por funciones del servidor, que ponen los precios y limitan a 600 monedas por carrera, una carrera cada 30 s y 6000 monedas al día. Las monedas de cada carrera las calcula el navegador, así que alguien con conocimientos podría hacer trampas, pero solo dentro de esos límites.

Si cambias precios en `js/shop.js`, ejecuta `node tools/gen-prices.mjs` y pega la salida en la lista de precios de `supabase/schema.sql`; luego vuelve a ejecutar el SQL en Supabase. Hay un test que avisa si no coinciden.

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

Los tests de la lógica (pista, física, carrera e IA) se lanzan con `node --test tests/core.test.mjs`.

## Estructura

```
index.html        pantallas, HUD y estilos
js/main.js        menús, bucle del juego, modo online
js/track.js       circuitos (splines), atajos y geometría de pista
js/zones.js       zonas de cada circuito: túneles, puentes, decorado, luz y clima
js/version.js     número de versión e historial de novedades (añade las nuevas arriba)
js/physics.js     física arcade de los karts
js/race.js        vueltas, posiciones, objetos, choques, contrarreloj
js/obstacles.js   obstáculos móviles de la Copa Trueno
js/icons.js       iconos SVG de los menús
js/controls.js    pantalla de controles (tabla única de teclas y botones)
assets/           fondos de los menús (bg-menu, bg-night, bg-podium) y fuentes (licencia OFL)
assets/tracks/    imágenes opcionales de cada circuito para la selección (<id>.jpg, ver LEEME.txt)
js/missions.js    misiones diarias
js/ai.js          IA de los rivales
js/render.js      gráficos 3D (Three.js)
js/garage.js      personajes, karts, ruedas, colores y estadísticas
js/models.js      modelos 3D de pilotos y karts, retratos
js/audio.js       sonido y música sintetizados
js/input.js       teclado y mandos
js/net.js         conexión P2P (Trystero)
js/online.js      paquetes de red e interpolación
js/shop.js        tienda: piezas de serie, precios y recompensas
js/account.js     cuentas (Supabase) y monedero local
js/config.js      URL y clave de Supabase (vacío = sin cuentas)
supabase/schema.sql  tablas, reglas de seguridad y funciones de la tienda
tools/gen-prices.mjs genera la lista de precios para el SQL
vendor/           Three.js 0.160 y Trystero 0.27 (incluidos para no depender de CDNs)
tests/            tests de la lógica (node --test)
```
