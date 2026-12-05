// Versión del juego e historial de cambios (se muestra con el botón de versión de la portada).
// Para publicar una versión nueva: añade una entrada AL PRINCIPIO de CHANGELOG.
export const CHANGELOG = [
  {
    v: '0.40', date: '5 dic 2026', title: 'Estadísticas anónimas',
    items: [
      'El juego envía estadísticas anónimas (cuánta gente juega, cuánto rato, qué circuitos y modos), sin cookies y sin grabar la pantalla.',
      'Se pueden desactivar en Ajustes → 📊 Enviar estadísticas anónimas.',
    ],
  },
  {
    v: '0.39', date: '5 dic 2026', title: 'Nitro y carreras más igualadas',
    items: [
      'Nuevo objeto 🔥 Nitro: al usarlo tienes 7 segundos para machacar la E; cada pulsación es un acelerón y, si no paras, el turbo no se corta. Les toca sobre todo a los últimos.',
      'El segundo, de vez en cuando, recibe la serpiente para cazar al primero.',
      'Si el primero se escapa mucho, a los de detrás les tocan objetos de un puesto más atrasado (más turbos, cometas y nitros).',
      'El primero recibe menos monedas y escudos, así que le cuesta más escaparse.',
    ],
  },
  {
    v: '0.38', date: '4 dic 2026', title: 'Kartódromo más jugable y serpiente más rápida',
    items: [
      'Kartódromo rehecho: la pista es bastante más ancha y entre horquilla y horquilla hay rectas más largas, así que aunque salgas de una curva con turbo da tiempo a colocarte para la siguiente.',
      'La serpiente corre más (78 en vez de 62) y coge velocidad antes, así que alcanza al primero bastante más rápido.',
    ],
  },
  {
    v: '0.37', date: '4 dic 2026', title: 'Fotos de los circuitos nuevos',
    items: [
      'Río Salvaje, Pico Glaciar, Islas del Cielo, Kartódromo, Rally del Bosque y Casco Antiguo ya tienen su imagen en la pantalla de selección.',
    ],
  },
  {
    v: '0.36', date: '4 dic 2026', title: 'Copa Derrape y la serpiente',
    items: [
      'Nueva Copa Derrape con 3 circuitos llenos de curvas cerradas: Kartódromo (horquillas en zigzag y muros de neumáticos), Rally del Bosque (tramos de tierra, saltos y pinos) y Casco Antiguo (calles de adoquines con curvas de 90°).',
      'Algunas curvas casi no se pueden tomar sin derrapar. En la tierra, sin derrapar el kart gira menos, pero el derrape carga el miniturbo antes.',
      'Nuevo objeto 🐍 Serpiente: va reptando por la pista directa a por el primero y explota al alcanzarlo. Si eres el primero, verás el aviso «¡SERPIENTE!» abajo.',
    ],
  },
  {
    v: '0.35', date: '3 dic 2026', title: 'Copa Vértigo',
    items: [
      'Nueva copa con 3 circuitos más largos y con cuestas de verdad: Río Salvaje, Pico Glaciar e Islas del Cielo.',
      'Tramos sin muro: si te caes al vacío o al agua, un dron te recoge y te deja en la pista, pero pierdes tus objetos y 5 monedas. La IA también se cae a veces.',
      'Saltos entre zonas (hace falta velocidad), caminos alternativos para elegir, agua que frena y corrientes que empujan, rachas de viento, géiseres, plataformas que se hunden, bolas de nieve y gravedad lunar.',
      'Vuelta final con sorpresa: en Río Salvaje se inunda la llanura y en Pico Glaciar el lago helado se agrieta.',
    ],
  },
  {
    v: '0.34', date: '3 dic 2026', title: 'Selector de piloto más cómodo',
    items: [
      'Piloto y kart: personajes, karts, ruedas y colores ya no van en un carrusel horizontal con flechas. Ahora es una lista vertical que ocupa todo el panel y se baja con la rueda del ratón (también en la sala online).',
      'El precio de lo que aún no tienes va debajo del nombre y se ve entero (antes se montaba encima del dibujo).',
    ],
  },
  {
    v: '0.33', date: '3 dic 2026', title: 'Globos bien inclinados',
    items: [
      'Batalla de globos: los globos de los lados se inclinaban hacia dentro (hacia el del medio). Ahora los tres hilos salen del mismo punto y los globos se abren en abanico hacia fuera.',
    ],
  },
  {
    v: '0.32', date: '3 dic 2026', title: 'Imágenes de las arenas',
    items: [
      'Las 5 arenas tienen imagen en la selección: Coliseo del Desierto, Plaza Neón, Gran Explanada, Lago Glaciar y Cañón Dorado.',
    ],
  },
  {
    v: '0.31', date: '3 dic 2026', title: 'Explanadas más tranquilas',
    items: [
      'Corona, caza de monedas, infección y bomba: todos los karts van un 12 % más despacio (en una arena cerrada a tope era demasiado rápido).',
      'Caza de monedas: las monedas que se le caen a alguien duran 5 s en el suelo (antes 10) y parpadean al final.',
      'Las arenas ya pueden tener imagen en la selección (assets/tracks/<id>.jpg, como los circuitos).',
    ],
  },
  {
    v: '0.30', date: '3 dic 2026', title: 'Dos arenas nuevas y menos locura',
    items: [
      'Arenas nuevas, algo más grandes que la Gran Explanada: Lago Glaciar (hielo, pinos nevados, bloques de hielo y una isla en el centro) y Cañón Dorado (desierto, la más grande, con mesetas que parten el mapa en pasillos). Sirven para los 4 modos de la explanada y para la batalla de globos.',
      'Corona, caza de monedas, infección y bomba: la mitad de cajas de objetos (2 por fila) y tardan más en volver a salir (7 s).',
      'Caza de monedas: las monedas del suelo tardan más en volver (14 s).',
      'Caza de monedas: cada kart lleva sus monedas apiladas encima (hasta 30), así ves de un vistazo quién va ganando.',
      'Caza de monedas: cuantas más llevas, más pierdes con un golpe: 3, y una más por cada 5 que tengas (como mucho 10).',
    ],
  },
  {
    v: '0.29', date: '3 dic 2026', title: 'Infectados que se ven de lejos',
    items: [
      'Infección: los infectados se vuelven verdes de arriba abajo (kart y piloto, con un brillo que late), llevan un aura verde, un anillo brillante en el suelo y un virus flotando encima, y van soltando chispas verdes.',
      'Los que siguen sanos llevan un anillo azul claro bajo el kart, así se distingue a simple vista quién es quién.',
    ],
  },
  {
    v: '0.28', date: '3 dic 2026', title: 'Flecha de dirección en el mini-mapa',
    items: [
      'En las arenas, el mini-mapa muestra con una flecha hacia dónde mira cada kart (la tuya, grande y amarilla). Así es más fácil orientarse en la Gran Explanada.',
    ],
  },
  {
    v: '0.27', date: '3 dic 2026', title: 'Gran Explanada y 4 modos nuevos',
    items: [
      'Nueva arena: la Gran Explanada, un mapa abierto y redondo sin pista (muro solo por fuera), con rocas para cubrirse. Tamaño pensado para 8 karts. También sirve para la batalla de globos.',
      '👑 Rey de la corona: coge la corona y aguanta con ella. Un golpe te la hace soltar y si te chocan te la roban. Gana quien llegue a 30 s con ella (o quien más tenga a los 2 minutos).',
      '🪙 Caza de monedas: monedas por toda la explanada. Cada golpe te hace soltar 3 que puede coger cualquiera. Gana quien más tenga a los 2 minutos.',
      '🦠 Infección: uno empieza infectado y contagia a quien toque. Suma puntos aguantando sano y contagiando. 90 s.',
      '💣 Bomba caliente: pásale la bomba a otro chocando con él antes de que explote. Quien la lleve al explotar queda fuera; gana el último.',
      'La IA sabe jugar a todos: persigue, huye, va a por la corona, las monedas o las cajas y esquiva las rocas. Todo funciona online.',
      'Al acabar una batalla o supervivencia por tiempo, ya no sale «¡ELIMINADO!» a los que no ganan: sale «¡SE ACABÓ!».',
    ],
  },
  {
    v: '0.26', date: '3 dic 2026', title: 'Logros en la cuenta',
    items: [
      'Con la sesión iniciada, tus logros y estadísticas se guardan en tu cuenta y los recuperas en cualquier navegador.',
      'Al entrar, se juntan los del navegador con los de la cuenta (de cada cosa se queda lo mayor): no se pierde nada y los logros ya cobrados no se vuelven a cobrar.',
    ],
  },
  {
    v: '0.25', date: '3 dic 2026', title: 'Arreglos de supervivencia y monedas',
    items: [
      'Monedas: ya no sale «has terminado demasiado rápido». El servidor solo acepta un premio cada 30 s, y al acabar la partida a veces llegaba antes el de un logro; ahora los premios seguidos se juntan y se suman en cuanto se puede (verás cuántos segundos faltan).',
      'Supervivencia: los objetos se reparten según tu puesto entre los que siguen vivos. Si quedáis 2 o 3 y vas detrás, te tocan objetos para remontar.',
    ],
  },
  {
    v: '0.24', date: '3 dic 2026', title: 'Boomerang que llega y cajas dobles',
    items: [
      'Boomerang: sale bastante más rápido, llega más lejos antes de volver y a la ida se tuerce un poco hacia el rival que tengas delante. Ya alcanza a los que van por delante a tu misma velocidad.',
      'Cajas dobles: en algunas curvas cerradas, la caja del lado de fuera de la curva es doble (dos cristales dorados, uno encima de otro). Cuesta abrirse para cogerla, pero te llena las dos ranuras de objeto.',
    ],
  },
  {
    v: '0.23', date: '3 dic 2026', title: 'Reglas competitivas',
    items: [
      'Carrera personalizada → Reglas → ⚖️ Competitivo: todos reciben los mismos objetos vayan primeros o últimos, y no salen cometa, rayo, tinta ni imán (los que castigan al que va delante).',
      'En competitivo, la IA no hace «goma elástica»: no se acelera cuando vas lejos ni se frena cuando se escapa.',
      'Funciona también online (lo elige el anfitrión en la sala).',
    ],
  },
  {
    v: '0.22', date: '3 dic 2026', title: 'Repetición de la llegada',
    items: [
      'En los resultados de una carrera, 🎬 Ver la llegada repite tus últimos 5 segundos: cámara lenta al cruzar la meta y cámara de televisión junto a la línea.',
      'Esc, Enter o Espacio cortan la repetición y vuelves a los resultados.',
    ],
  },
  {
    v: '0.21', date: '3 dic 2026', title: 'Arreglo: invitados expulsados en resultados',
    items: [
      'Online: el anfitrión ya no saca de la sala a los invitados a los pocos segundos de salir la pantalla de resultados.',
    ],
  },
  {
    v: '0.20', date: '3 dic 2026', title: 'Volver a la carrera',
    items: [
      'Online: si se te cae la conexión o cierras la pestaña a mitad de carrera, vuelve a entrar a la sala (con el enlace o el código) y recuperas tu kart donde esté, con tus vueltas.',
      'Mientras no estás, tu kart lo lleva la IA, como antes.',
    ],
  },
  {
    v: '0.19', date: '3 dic 2026', title: 'Estadísticas',
    items: [
      'Logros → pestaña 📊 Estadísticas: partidas, victorias, podios, % de victorias, copas, partidas y victorias online, objetos usados, golpes dados y recibidos, derrapes morados y más.',
      '«Entre amigos»: tu víctima favorita y tu némesis (el jugador que más te ha dado). Solo cuentan los jugadores de verdad, no la IA.',
      'Los golpes recibidos, objetos usados, victorias online y víctimas empiezan a contar desde esta versión.',
    ],
  },
  {
    v: '0.18', date: '3 dic 2026', title: 'Clasificación de la copa',
    items: [
      'Copas (también online): tras cada carrera, debajo de los resultados sale la clasificación general ordenada por puntos, con ▲/▼ según cuántos puestos has subido o bajado.',
    ],
  },
  {
    v: '0.17', date: '3 dic 2026', title: 'Revancha online',
    items: [
      'Online: al acabar, todos votáis el siguiente circuito (o arena) en la pantalla de resultados.',
      'El anfitrión pulsa 🔁 Revancha y empieza la siguiente sin volver a la sala ni tener que marcar «listo». Si nadie vota, se repite el mismo circuito.',
      'Los que estaban mirando como espectadores entran a correr en la revancha.',
    ],
  },
  {
    v: '0.16', date: '3 dic 2026', title: 'Calidad gráfica en Ajustes',
    items: [
      'Ajustes → Gráficos: elige Automática, Alta, Media o Baja.',
      'Baja está pensada para ordenadores básicos: menos resolución, sin sombras y sin suavizado de bordes (esto último al recargar la página).',
      'Si eliges Automática, la calidad vuelve a empezar en alta (antes, si bajaba una vez, se quedaba baja para siempre).',
    ],
  },
  {
    v: '0.15', date: '3 dic 2026', title: 'Plátanos y boomerang de dos tiros',
    items: [
      'Objeto nuevo: 🍌 Plátano. Suéltalo detrás (X) o lánzalo hacia delante (E): quien lo pise hace un trompo.',
      'A veces tocan 3 plátanos de golpe: se tiran de uno en uno.',
      'Boomerang: si lo recoges cuando vuelve, puedes lanzarlo una vez más.',
      'Si hay varios charcos o plátanos juntos, al pisarlos solo se gasta uno.',
    ],
  },
  {
    v: '0.14', date: '3 dic 2026', title: 'Online con la pestaña minimizada',
    items: [
      'Online: si el anfitrión minimiza la pestaña o cambia a otra, la carrera sigue para los demás en vez de congelarse.',
      'Online: un invitado que minimiza la pestaña ya no es expulsado de la carrera a los 6 segundos.',
    ],
  },
  {
    v: '0.13', date: '3 dic 2026', title: 'Colores nuevos',
    items: [
      '14 colores nuevos en la tienda: 6 pasteles (rosa pastel, menta, lavanda, celeste, melocotón y limón pastel) y turquesa, coral, verde lima, azul marino, granate, marrón, plateado y dorado.',
    ],
  },
  {
    v: '0.12', date: '3 dic 2026', title: 'Menú por pasos y ajustes',
    items: [
      'El menú de partida va ahora en 3 pasos: modo de juego → piloto y kart → circuito (las copas se saltan el último).',
      'Derrape con contravolante: carga más despacio que girando hacia el derrape, pero ya no tan lento.',
      'Batalla de globos: la IA da media vuelta para ir a por el rival más cercano, en vez de girar siempre en el mismo sentido.',
      'Supervivencia y batalla: contador grande abajo en el centro de la pantalla (en rojo si eres el último).',
    ],
  },
  {
    v: '0.11', date: '3 dic 2026', title: 'Modos nuevos, segunda ranura y logros',
    items: [
      'Segunda ranura de objeto: si coges una caja con un objeto en la mano, el nuevo se guarda y lo usas después del primero.',
      'Objetos nuevos: ⛈️ Nube tormentosa (pásasela a otro chocando antes de que te caiga el rayo) y 🪃 Boomerang (va y vuelve golpeando a todos).',
      'El imán ahora también atrae las monedas cercanas.',
      'El misil ya no se pierde por el camino: atraviesa a los demás karts, acelera si está lejos y dura más, así que si te avisa, te llega.',
      'Modo 💀 Supervivencia: cada 25 s cae eliminado el último hasta que solo queda uno.',
      'Modo 🎈 Batalla de globos en dos arenas nuevas (Coliseo del Desierto y Plaza Neón).',
      'Modo 🎛️ Personalizada: elige vueltas, rivales, velocidad, límite de monedas y qué objetos salen.',
      'Online: votación de circuito (se sortea entre los votados) y chat en la sala y en carrera (Enter).',
      '22 logros con premio en monedas (botón Logros en la portada).',
      'Audio renovado: música más completa y distinta en cada circuito, que se acelera y sube de intensidad en la última vuelta, y efectos nuevos.',
      'Menú de Ajustes con el volumen de la música y de los efectos por separado (M sigue silenciando todo).',
      'Cámara de llegada: al cruzar la meta la cámara gira alrededor de tu kart con confeti.',
    ],
  },
  {
    v: '0.10', date: '3 dic 2026', title: 'Monedas, derrape morado y objeto a la vista',
    items: [
      'Ahora puedes llevar hasta 20 monedas y cada una da algo más de velocidad punta (+0,6 %, hasta +12 %).',
      'Hay menos monedas repartidas por los circuitos.',
      'El objeto que llevas se ve en grande arriba en el centro, y brilla cuando está listo para usar.',
      'Derrape: las chispas cargan rápido si giras hacia el lado del derrape, más despacio si vas recto y casi nada con contravolante.',
      'Nuevo nivel de derrape morado (ultra turbo), después del naranja: cuesta más de cargar pero da el turbo más largo.',
    ],
  },
  {
    v: '0.9', date: '3 dic 2026', title: 'Zonas, karts nuevos y mapas renovados',
    items: [
      'Cada circuito tiene ahora zonas distintas con su propia luz, clima y suelo: túneles, puentes, cuevas, bosques, lagos helados…',
      'Bahía Soleada renovada: pueblo pesquero, muelle de madera sobre el mar y cueva marina.',
      'Cráter Ardiente renovado: cueva de lava, puente sobre un río de lava y llanura con lluvia de ceniza.',
      'Ciudad Nocturna renovada: túnel iluminado, puente del puerto al atardecer y parque central.',
      'Zonas nuevas en el resto: túnel de luces y autopista turbo (Neón), bosque con ventisca y lago helado que resbala (Valle Nevado), santuario y puente colgante (Templo Perdido), galería de cristales y puente del abismo (Mina Dorada), patio de armas, foso y cementerio con niebla (Castillo), tubo de cristal, zona de gravedad cero y hangar (Estación Orbital).',
      '3 karts nuevos en la tienda: Carrito de helados, Sofá y Tiburón.',
      'La carrera ya no se queda bloqueada: cuando llega el primer jugador, los demás tienen 30 s para cruzar la meta.',
      'Ilustraciones nuevas de cada circuito en la pantalla de selección.',
      'Botón de versión con este historial de cambios.',
    ],
  },
  {
    v: '0.8', date: '3 dic 2026', title: 'Rendimiento y controles',
    items: [
      'Calidad gráfica automática: si el juego va lento, baja la resolución y las sombras solo.',
      'Arreglada una fuga de memoria que hacía ir más lento el juego tras muchas carreras.',
      'Nueva pantalla de Controles con teclado, mando, 2 jugadores y trucos de pilotaje.',
      'Corregida la orientación de las vigas en Mina Dorada y Castillo Encantado.',
    ],
  },
  {
    v: '0.7', date: '3 dic 2026', title: 'Menús nuevos',
    items: [
      'Rediseño completo de los menús: botones, tarjetas, iconos y animaciones nuevas.',
      'Tipografías incluidas en el juego (ya no dependen de Google Fonts).',
    ],
  },
  {
    v: '0.6', date: 'dic 2026', title: 'Cuentas y tienda',
    items: ['Cuentas de jugador con monedas que se ganan corriendo.', 'Tienda de personajes, karts, ruedas y colores.'],
  },
  {
    v: '0.5', date: 'dic 2026', title: 'Garaje, contrarreloj y misiones',
    items: ['Garaje para combinar personaje, kart, ruedas y color.', 'Contrarreloj con fantasma, ranking y misiones.'],
  },
  {
    v: '0.4', date: 'dic 2026', title: 'Más circuitos',
    items: ['6 circuitos nuevos y 3 copas.', 'Atajos, rampas con truco y obstáculos (rocas, mazos, pistones).'],
  },
  {
    v: '0.3', date: 'dic 2026', title: 'Online',
    items: ['Multijugador online con amigos mediante salas con código.'],
  },
  {
    v: '0.2', date: 'dic 2026', title: 'Pantalla dividida',
    items: ['2 jugadores en el mismo PC y soporte de mando.'],
  },
  {
    v: '0.1', date: 'dic 2026', title: 'Primera versión',
    items: ['Carreras de karts en 3D contra la IA, con objetos, derrapes y mini-turbos.'],
  },
];
export const VERSION = CHANGELOG[0].v;
