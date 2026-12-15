# G63 nuevo: colocar al reparto y quitar piezas

El sitio en vivo usa ahora tu `Mercedes-Benz_G63_AMG.blend` en lugar del 6x6. El reparto quedó en una colocación de partida
(la tuya de antes, bajada 0.28 m para que las cabezas con gorra entren bajo el techo). La colocación final es tuya.

## Pasos
1. Abre en Blender `E:\tmp\mto-g63-nuevo\colocar-g63-manos.blend` (es tu `colocar-g63.blend` de las 05:19 más los controles de abajo; tus cruces,
   tu pose y tus piezas del techo no se movieron, medido). La vista arranca en la cámara «Cabina» como la dejaste; en la línea de tiempo hay
   cinco marcas (Cabina y las cuatro tomas de la banda). Los pasos también están en la pestaña **Scripting** (texto LEEME).
   Ojo: en tu archivo de las 05:19 la cámara «Cabina» quedó **afuera** del coche (5.40, 2.23, 2.47; a las 05:18 estaba en 1.47, 0.06, 1.54), y así
   la dejé; para ver las manos dentro de la cabina usa las marcas de las cámaras `cam_<nombre>_asiento`. La reconstrucción no lee las cámaras de este archivo.
2. Se pueden seleccionar: las cuatro cruces `posicion_manager`, `posicion_hector`, `posicion_alejandro`, `posicion_diego`, los controles de
   manos y codos, y las piezas del techo (abajo). Cada cruz mueve a su personaje entero, con sus manos (la botella de Héctor va con su mano).
3. **G** mueve, **R** gira (Z para girar sobre el piso), no uses **S**. Teclea un número después (`G`, `Z`, `-0.05`, Enter).
   Clic derecho o Esc cancela.
4. Revisa cada cámara (Numpad 0 y las flechas de la línea de tiempo): que nadie atraviese el techo, el asiento ni la puerta.
5. `Ctrl+S`. Avísale al dron o a la nave nodriza: «leer reparto de `<ruta de tu archivo>`».

## Manos (dentro de la cabina)
Cada personaje tiene cuatro controles, dos por mano (`izq` y `der` son la izquierda y la derecha **del personaje**, no las tuyas):

| Control | Forma | Qué hace |
|---|---|---|
| `mano_izq_<nombre>`, `mano_der_<nombre>` (`mano_izq_hector`, …) | flechas en la muñeca | **G** mueve la mano y el brazo la sigue; **R** gira la mano |
| `codo_izq_<nombre>`, `codo_der_<nombre>` | bolita cerca del codo | hacia dónde apunta el codo: súbela, bájala o ábrela |

- Los controles cuelgan de la cruz del personaje: si mueves la cruz, las manos van con él.
- Los dedos conservan tu pose. **Agarre** (opcional): selecciona la mano, abajo a la derecha Propiedades > pestaña Objeto > Propiedades
  personalizadas > `agarre` (0 = tu pose, 1 = puño; los 4 dedos y el pulgar). Las manos del modelo son tipo manopla, así que cierra como manopla.
- El brazo no se estira: si pones la mano más lejos de lo que llega, el brazo queda recto y la mano no alcanza el control. Acércala.
- La botella de Héctor cuelga del control de su mano derecha (`mano_der_hector`): se mueve con ella.
- No toques **S** en nada, ni borres controles. Los huesos del brazo no se seleccionan; todo se hace con los controles.

## Cosas del techo
La carga nueva (2026-11-20, archivo `colocar-g63-carga.blend`): dos maletas de vuelo (cada una con sus calcas), dos estuches de guitarra, una bolsa y una
mochila, más la dona y el alien. Cada pieza tiene su cruz, en su centro: `techo_maleta_a`, `techo_maleta_b`, `techo_guitarra_a`, `techo_guitarra_b`,
`techo_bolsa`, `techo_mochila`, `techo_dona`, `techo_alien` (con su nombre visible). **G** mueve, **R** gira, sin **S**. Las calcas (el atlas de las siete
de `blender/props/calcas-r1`) van pegadas a cada pieza y viajan con su cruz. La red `carga_red` cubre todo menos el alien; el alien va aparte, con sus dos
correas `carga_red_alien`, por encima de la red. Ninguna de las dos se puede seleccionar y **no siguen a las piezas** mientras acomodas (en Blender se ven
viejas): se vuelven a tender solas sobre donde las dejes cuando se reconstruye (`scripts/vivo-g63.sh` con `VOLCADO=<tu volcado>`, o
`blender/g63_red_ajustar.py` sobre tu archivo). Si quieres verlas bien mientras acomodas, escóndelas con el ojo del Outliner; la red solo cubre el área
entre las barras: una pieza que saques de ahí queda sin red.

## Lo que pasa después
La pose del reparto en tu archivo es la tuya de `colocar-reparto-v3` (hueso por hueso, `blender/props/reparto_pose_dueno.json`). Si abres el
`reparto.glb` en Blender, el manager, Héctor y Diego salen en reposo (no en tu pose) solo porque el importador deja su clip en una pista NLA
silenciada y activa nada más el de Alejandro; el archivo y la página tienen tu pose exacta (0.0000 m en los cuatro, medido). Para verla en Blender,
asigna la acción de cada uno como activa. `blender/vivo_reparto_volcar.py` lee tu archivo (probado: sin mover
nada devuelve tu pose con 0.0000 m de error y z -0.28), el exportador viejo hornea al reparto en esa pose (`VIVO_POSE`), `scripts/vivo-g63.sh`
mete el coche nuevo y se sube un preview nuevo. Nada de esto toca producción. El volcado ahora también lleva las manos y los brazos tal como
quedan con tus controles (cada hueso evaluado), y la posición de cada pieza del techo (`props`): el coche se reconstruye con las piezas donde
las dejes y la red tendida encima.

Qué se tocó en el archivo de manos: a los huesos del brazo y antebrazo se les alargó la cola hasta el hueso siguiente (el importador los dejó
con un hueco de ~2 cm y Blender no resuelve IK así); la cabeza, la orientación y la pose de los huesos quedan iguales.

## Lo que viene en el coche (cada pieza es un objeto, bórrala si no la quieres)
| Objeto (en el archivo del coche `vivo-g63.blend`) | Qué es |
|---|---|
| `rack_barra0-2`, `rack_pie*` | Las tres barras de aluminio y sus pies de plástico negro (sin estrella) |
| `k3_maleta_a/b`, `k3_guitarra_a/b`, `k3_bolsa`, `k3_mochila` | La carga nueva del techo, con sus calcas |
| `k3_dona`, `k3_alien` | La dona y el alien, acostado de cabeza hacia adelante, sobre la red |
| `carga_red`, `carga_red_alien` | La red que sujeta todo menos el alien (cuerda de 7 mm, celdas de 22 cm) y las dos correas del alien |
| `vest_flecos` | Los flecos, las placas de terciopelo y la franja «MAFIA TUMBADA» del parabrisas |
| `vest_fresa`, `vest_banderin` | La fresa y el banderín |
| `vest_emblema`, `vest_placa` | El emblema MT (cofre) y la placa de Veracruz (defensa) |

No se trajeron: los focos y el alambre del barandal de la caja (los pediste fuera), la barra de LED del techo, los asientos y la consola
de Tripo, la consola del techo. El coche nuevo trae los suyos.

## Pintura y luces
El coche conserva su pintura azul marino metálico. Las luces del coche (faros DRL y calaveras) son materiales que brillan, no objetos
`luz_*` sueltos como en el 6x6; los faros de la carretera salen de los DRL.

## Cadera y piernas (sentados)
`blender/colocacion_g63_sentados.py` se aplica a cualquier archivo de colocación que ya tenga los controles de manos (el tuyo, cuando lo guardes, o una copia).
Cada personaje recibe, además de los de las manos, estos controles (cuelgan de su cruz `posicion_<nombre>`):

| Control | Forma | Qué hace |
|---|---|---|
| `cadera_<nombre>` | cubo en la pelvis | **G** mueve la pelvis, **R** la gira; el torso y la cabeza la siguen, las manos y los pies se quedan en sus controles |
| `pie_izq_<nombre>`, `pie_der_<nombre>` | flechas en el tobillo | **G** mueve el pie y la pierna lo sigue; **R** gira el pie |
| `rodilla_izq_<nombre>`, `rodilla_der_<nombre>` | bolita | hacia dónde apunta la rodilla |

- Las piernas no se estiran: si el pie queda más lejos de lo que llega la pierna, queda recta y el pie no alcanza el control.
- Al agregarlos, nada de lo tuyo se mueve (medido contra el volcado de las 07:15: huesos 0.0001 m, cruces, props y controles de mano 0.0000 m).
- Pose de partida (por defecto; `--sin-pose` la omite): pelvis sobre el cojín (el vértice más bajo a 2 mm de la superficie, medido por rayo contra el coche),
  muslos a lo largo del asiento, pies en el piso si la pierna llega o colgando con la espinilla recta hacia abajo si no (los niños tienen piernas cortas:
  muslo + espinilla ≈ 0.2 m, y el cojín está a ~0.45 m del piso). Tú la ajustas con los controles. El volcado (`blender/vivo_reparto_volcar.py`) lleva
  `cadera` y `piernas` y todos los huesos, así que la reconstrucción usa la pose tal cual.
- Límites de la pose: `--tope=th,phi,psi,alpha` (grados: recline de cadera, flexión de columna, inclinación de cabeza, balanceo de la espinilla). Por defecto
  50,50,60,60; la «postura relajada» es `--tope=20,20,25,45`. El solver hace dos barridos gruesos y uno fino (pasos de 1.5°–3°, cada 2.º vértice) y al final
  informa por región cuántos vértices quedan dentro del coche (`DENTRO sentado`) y dónde (`DONDE`, caja en metros).

### Asientos bajados (2026-11-20)
La cabina del G63 escalado ×1.445 es más baja que la cabeza chibi con gorra (el techo estaba 4–18 cm por debajo de las cabezas incluso en tu pose), así que los
asientos bajan. Se hace en la tubería, no en tu archivo: `blender/g63_nuevo.py` (`ASIENTO_BAJA`, metros del coche terminado por asiento, en el orden
`front_m,front_p,rear_m,rear_p`; por defecto 0.15,0.15,0.12,0.12, ticket 04: el dueño pidió subir los delanteros menos que los 0.20 de la primera vuelta) baja cojín, respaldo, cabecera, el hilo del acolchado (Mesh.256) y la cubierta de la base.
Puertas, consola, piso y umbrales no se mueven; los cinturones (Mesh.261) se estiran: la punta de abajo (la hebilla) sigue a su asiento con la misma rampa del pedestal y la de arriba (el
anillo del pilar, z crudo 1.123) se queda. Con los delanteros a 0.15 la cabeza del manager entra 3.5 cm en el forro del techo y la de Héctor 1.3 cm; hay 9–14 cm entre el forro y el techo
exterior (rayo), así que `FORRO` en `g63_nuevo.py` sube el forro blanco (vértices sobre z 1.74) 5.5 cm sobre el manager (centro 1.33, 0.82) y 2.5 cm sobre Héctor (2.06, 0.85), con radio pleno
0.18 m y caída suave hasta 0.35 m; `FORRO=0` lo apaga (lo necesita `--orig` de `g63_asientos_aplicar.py`). El manager se resolvió aparte con `--tope=20,8,8,45 --solo=manager`: con 14° de columna y 14° de cabeza la visera le tapaba la cara en la toma 4. Las bases estaban a 0 mm del piso (medido por rayo), así que la bajada se reparte en el pedestal
(z ≤ 0.385 del modelo crudo no se mueve, z ≥ 0.58 baja entera): en los asientos delanteros (0.20 m) la franja del pedestal queda al 29 % de su altura.
Mueve solo Mesh.194/.195/.201/.202/.205/.251/.171/.256 (revisado con un render resaltando exactamente ese conjunto; .252 es la consola del techo,
.249/.196/.197 tablero y consola, .193 una pieza del pilar B, .152 los seguros de la puerta: no se tocan).
Para llevarlo a un archivo que ya tiene el coche viejo (el tuyo, una copia): `blender/g63_asientos_aplicar.py` compara dos salidas de `g63_nuevo.py`
(`--orig` con `ASIENTO_BAJA=0`, `--bajado` con la bajada) y suma el mismo desplazamiento por índice de vértice; si el coche del archivo no es el de `--orig`, lo omite
y lo dice. Ojo: variables de entorno hacia `blender.exe` solo pasan con `WSLENV=ASIENTO_BAJA:FORRO`.

## La muñeca de Diego
En tu pose las manos de Diego están giradas ~165° sobre el eje del antebrazo (las de los otros tres, 10°-98°). Con un solo hueso de antebrazo y otro de mano,
el skin se pellizca como envoltura de caramelo: el contorno de la muñeca bajaba de 26.5 cm (reposo) a 11.6 cm (en tu pose), el 44 %. El modelo no tiene
la culpa: el FBX de origen tiene el mismo contorno de muñeca que los otros (relación muñeca/antebrazo 1.0). `blender/cast_giro.py` agrega tres huesos de giro
por antebrazo (`mixamorig:<Left|Right>ForeArmTw1..3`, copian el giro de la mano a 1/4, 2/4 y 3/4) y reparte los pesos del antebrazo entre ellos;
el reposo no cambia. Con eso el contorno en tu pose queda en 25.2 y 22.6 cm (95 % y 99 % del reposo). La exportación en vivo agrega los mismos huesos
cuando el volcado los trae (`vivo_secciones_exportar.py`, no probada de punta a punta).
