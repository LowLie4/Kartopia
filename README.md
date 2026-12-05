# Kartopía 🏁

Juego de carreras de karts 3D para navegador. 12 personajes originales, 6 karts, 4 tipos de ruedas y 10 colores combinables, 12 circuitos en 4 copas, cuestas y precipicios, atajos secretos, obstáculos, derrapes con mini-turbo, rebufo, turbo de salida, monedas, trucos en rampa, 16 objetos, contrarreloj con fantasmas, ranking online, misiones diarias y tienda con cuentas para desbloquear personajes, karts, ruedas y colores.

**Circuitos:**
- **Copa Arcoíris:** Bahía Soleada, Cráter Ardiente y Ciudad Nocturna.
- **Copa Estrella:** Autopista Neón, Valle Nevado y Templo Perdido. Son más largos, con horquillas, chicanes y turbos que solo ocupan parte del carril.
- **⚡ Copa Trueno:** Mina Dorada (rocas que cruzan la pista rodando), Castillo Encantado (mazas con pinchos que se balancean) y Estación Orbital (pistones que caen sobre los carriles; su sombra se pone roja justo antes).
- **🏔️ Copa Vértigo:** tres circuitos más largos (unos 2,2-2,5 km) con subidas y bajadas de verdad:
  - **Río Salvaje:** vados con corriente que te empuja de lado, una cornisa sobre el cañón sin muro, el salto de la cascada, una orilla donde te puedes caer al río y unos rápidos que se pueden evitar por el *Sendero de las rocas* (más alto y sin muro). En la vuelta final se inunda la llanura.
  - **Pico Glaciar:** puerto de montaña, la *Cresta del viento* (sin muros y con rachas de viento; las banderas avisan), bolas de nieve que bajan rodando por la ladera, el salto de la grieta, un lago helado que resbala (en la vuelta final se agrieta y salen agujeros) o la *Orilla del lago* para rodearlo, y fuentes termales con géiseres que te lanzan por los aires.
  - **Islas del Cielo:** islas flotando sobre las nubes unidas por saltos, el *Puente del viento*, plataformas que se hunden por turnos (su luz se pone amarilla antes de bajar y roja abajo), gravedad lunar con un salto enorme y el *Atajo del arcoíris*.
  - **Si te caes** al vacío o al agua, un dron te recoge y te deja en la pista en un par de segundos, pero **pierdes tus objetos y 5 monedas**. Para los saltos hace falta coger velocidad: despacio te quedas corto. El agua poco profunda frena (salvo con turbo). La IA también se cae a veces.
- **🌀 Copa Derrape:** circuitos llenos de curvas cerradas y horquillas; algunas casi no se pueden tomar sin derrapar.
  - **Kartódromo:** cuatro horquillas en zigzag unidas por rectas largas (da tiempo a frenar aunque salgas con turbo), una ese y muros de neumáticos.
  - **Rally del Bosque:** tramos de **tierra** (sin derrapar el kart gira menos, pero el derrape carga el miniturbo antes), saltos, horquillas entre pinos y balas de paja.
  - **Casco Antiguo:** circuito urbano de adoquines con curvas de 90°, un callejón estrecho, la chicane del mercado y la Plaza Mayor.

En una copa, cada carrera empieza con la parrilla en el orden en que acabasteis la anterior (el ganador, delante).

**Modos en arena:**
- **Batalla de globos:** 3 globos cada uno; cada golpe revienta uno. Arenas: Coliseo del Desierto, Plaza Neón y las tres explanadas.
- **Explanadas:** mapas abiertos y redondos, sin pista, con muro solo por fuera y rocas para cubrirse: Gran Explanada (playa, unos 130 m de punta a punta), Lago Glaciar (hielo, unos 145 m) y Cañón Dorado (desierto, unos 157 m). En estos cuatro modos los karts van un 12 % más despacio y hay la mitad de cajas de objetos, que tardan más en volver:
  - **👑 Rey de la corona:** coge la corona del centro y aguanta con ella. Un golpe te la hace soltar y si alguien choca contigo te la roba (al cogerla tienes 2 s de margen). Gana quien llegue a 30 s con ella, o quien más tenga a los 2 minutos.
  - **🪙 Caza de monedas:** monedas por toda la explanada (vuelven a los 14 s). Cada kart lleva sus monedas apiladas encima. Un golpe te hace soltar 3, y una más por cada 5 que lleves (máx. 10), que puede coger cualquiera durante 5 s. Gana quien más tenga a los 2 minutos.
  - **🦠 Infección:** uno empieza infectado y contagia a quien toque (los infectados van un poco más rápido). Puntos: los segundos que aguantas sano y 4 más por cada contagio. Dura 90 s o hasta que no queda nadie sano.
  - **💣 Bomba caliente:** alguien lleva una bomba con cuenta atrás que se pasa chocando con otro (quien la recibe no la puede devolver en 1 s). Al explotar, quien la lleva queda eliminado y sale otra. Gana el último que quede.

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
- Si un invitado se va a mitad de carrera, su kart pasa a la IA. Si vuelve a entrar a la sala (mismo navegador) antes de que acabe, recupera su kart donde esté.
- En algunas redes muy restrictivas (universidad, empresa, algunos datos móviles) la conexión directa puede fallar. Prueba con otra red o que haga de anfitrión otra persona.
- Cuando ya solo quedan bots por llegar, la carrera termina y su tiempo se estima según por dónde iban (≈).
- Si llegas a meta antes que otros jugadores, puedes ver su carrera: ← → cambia de jugador.
- Si alguien entra en la sala con una carrera ya empezada, la ve como espectador (← → cambia de jugador) y entra en el juego al volver a la sala o en la revancha.
- **Revancha:** al acabar, todos votan el siguiente circuito en la pantalla de resultados y el anfitrión pulsa **🔁 Revancha** para empezar sin volver a la sala. Si nadie vota, se repite el mismo.
- Si el anfitrión o un invitado minimiza la pestaña, la carrera sigue.

## Trucos de pilotaje

- **Turbo de salida:** pisa el acelerador cuando se enciende la 2.ª luz del semáforo. Mientras aceleras en la parrilla sale humo del tubo de escape (negro si has pisado demasiado pronto y se va a ahogar el motor).
- **Atajos secretos:** cada circuito tiene un camino de tierra escondido detrás de unos matorrales, por un hueco del muro. Ahorra unos 50 m, pero la tierra frena un poco (con turbo no).
- **Saltos:** algunas rampas solo ocupan un lado de la pista.
- **Caminos alternativos (Copa Vértigo):** en algunos tramos puedes elegir por dónde ir; cada camino tiene su riesgo (sin muro, agua, hielo…).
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

**Ajustes** (portada o pausa): volumen de música y efectos, y calidad gráfica (Automática, Alta, Media o Baja). En ordenadores básicos usa **Baja**: menos resolución, sin sombras y sin suavizado de bordes (esto último se aplica al recargar).

## Objetos

El objeto que te toca depende de tu posición: el primero recibe objetos flojos (monedas, aceite, plátanos, escudo, bomba) y los últimos, objetos para remontar o atacar (nitro, cometa, turbo, misil, rayo, tinta). El segundo, de vez en cuando, recibe la serpiente para cazar al primero. Y si el primero se escapa mucho (más de 120 m), a todos los de detrás les tocan objetos de un puesto más atrasado (más de 240 m: de dos).

**Cajas dobles:** en algunas curvas cerradas, la caja del lado de fuera es doble (dos cristales dorados apilados). Abrirse para cogerla cuesta tiempo, pero te da objeto para las dos ranuras.

**⚖️ Reglas competitivas** (carrera personalizada → Reglas): todos reciben los mismos objetos vayan donde vayan, sin cometa, rayo, tinta ni imán, y la IA no se acelera ni se frena para mantenerse cerca de ti (sin goma elástica).

| Objeto | Qué hace |
|---|---|
| 🚀 Misil | Persigue al de delante (E) o al de detrás (X) |
| 🐍 Serpiente | Va reptando por la pista directa a por **el primero** y explota al alcanzarlo, golpeando también a los que estén a su lado. Toca a los de mitad o final de la carrera y, de vez en cuando, al segundo |
| 🔥 Nitro | Durante 7 s, cada vez que pulsas E das un acelerón: machácala y el turbo no se corta. Toca sobre todo a los últimos |
| 🛢️ Aceite | Charco detrás (X) o lanzado por delante (E) |
| 🍌 Plátano | Piel detrás (X) o lanzada por delante (E); quien la pisa hace trompo. A veces tocan 3 y se tiran de uno en uno |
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
| ⛈️ Nube tormentosa | Te da un empujoncito; pásasela a otro chocando antes de que te caiga el rayo |
| 🪃 Boomerang | Va (apuntando un poco al rival que tengas delante) y vuelve golpeando a todos; si lo recoges al volver, puedes tirarlo una vez más |

Los obstáculos de la Copa Trueno también te hacen trompo; con la cometa o el fantasma pasas sin problema.

## Contrarreloj, ranking y misiones

- **⏱ Contrarreloj:** tú solo contra el reloj, con 3 turbos. Puedes correr contra el fantasma de tu mejor vuelta y, con cuenta, contra el del récord mundial. En cada vuelta ves si vas por delante o por detrás (±).
- **🏆 Ranking:** los 20 mejores tiempos de cada circuito y quién ha ganado más monedas. Hace falta tener las cuentas activadas (sin ellas solo ves tus récords locales).
- **🎬 Repetición:** en los resultados de una carrera, «Ver la llegada» repite tus últimos 5 segundos con cámara lenta al cruzar la meta (Esc para salir).
- **📊 Estadísticas:** en Logros → Estadísticas ves tus victorias, podios, golpes dados y recibidos, objetos usados, tu víctima favorita y tu némesis entre tus amigos.
- **🎯 Misiones:** 3 misiones nuevas cada día (fácil, media y difícil), como ganar una carrera, coger un atajo o hacer turbos de salida. Al completarlas cobras 60, 100 o 150 monedas.
## Cuentas y tienda

Cada carrera da monedas (menos que antes, para que cueste más desbloquearlo todo): según tu puesto, las monedas que cojas en pista, la dificultad, el bonus online y el puesto final de la copa. Con ellas desbloqueas en la **🛒 Tienda** personajes, karts, ruedas y colores. Al empezar tienes 4 personajes, 2 karts, 2 ruedas y 4 colores, más 300 monedas.

Con la sesión iniciada, los **logros y estadísticas** también se guardan en tu cuenta: al entrar desde otro navegador se juntan con los que tengas ahí (de cada cosa se queda lo mayor) y los logros ya cobrados no se vuelven a cobrar.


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
js/track.js       circuitos (splines), arenas (también la explanada abierta), atajos y geometría de pista
js/zones.js       zonas de cada circuito: túneles, puentes, decorado, luz y clima
js/version.js     número de versión e historial de novedades (añade las nuevas arriba)
js/analytics.js   estadísticas anónimas con PostHog (vendor/posthog.module.js): eventos de partida; se desactivan en Ajustes
js/physics.js     física arcade de los karts
js/race.js        vueltas, posiciones, objetos, choques, contrarreloj, reglas de las arenas
js/obstacles.js   obstáculos móviles de la Copa Trueno (y las bolas de nieve de Pico Glaciar)
js/vertigo3d.js   Copa Vértigo (dibujo): acantilados, agua, plataformas, géiseres, grietas, banderas y el dron
js/icons.js       iconos SVG de los menús
js/controls.js    pantalla de controles (tabla única de teclas y botones)
assets/           fondos de los menús (bg-menu, bg-night, bg-podium) y fuentes (licencia OFL)
assets/tracks/    imágenes opcionales de cada circuito y arena para la selección (<id>.jpg, ver LEEME.txt)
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

## Estadísticas de uso

El juego manda estadísticas **anónimas** a PostHog (región EE. UU., sin cookies, sin grabar la pantalla ni los clics). Cada jugador puede desactivarlas en **Ajustes → 📊 Enviar estadísticas anónimas**. En `localhost` no se envía nada (para probarlo en local, añade `?analytics=1` a la dirección).

| Evento | Cuándo | Datos |
|---|---|---|
| `$pageview` / `$pageleave` | Abrir y cerrar el juego | (automático) |
| `sigue_jugando` | Cada 2 min con la pestaña visible | Sirve para medir el tiempo de juego |
| `carrera_inicio` | Empieza una carrera o batalla | circuito, modo, online, jugadores, rivales, dificultad, copa |
| `carrera_fin` | Pantalla de resultados | circuito, modo, puesto, de, tiempo_carrera, duracion_s |
| `copa_fin` | Última carrera de una copa | copa, puesto, de, online |
| `online_crear_sala` / `online_unirse` | Botones de la pantalla online | — |
| `compra` | Comprar algo en el garaje | objeto, precio |
