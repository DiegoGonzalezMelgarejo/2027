# Sistema visual de Catequesis

**Para quién.** El catequista que toma lista de pie, en el celular, con el grupo esperando; la secretaria que
cobra y recibe documentos en el despacho; el coordinador que quiere saber quién está listo y qué falta.
**Cómo se siente.** Un libro parroquial bien llevado: claro, ordenado, tranquilo.

## Elementos propios
- **Camino al sacramento** (`components/camino.tsx`): documentos, pagos y trabajos como tres puntos unidos por una línea.
  Punto olivo con visto = cumplido; aro color cera = falta, y el texto dice qué falta.
- **Símbolo por sacramento**: agua (Bautismo), trigo (Comunión), fuego (Confirmación), alianza (Matrimonio).
  Esos cuatro colores se usan solo ahí. Un sacramento nuevo usa el símbolo genérico.
- **Palotes** para las faltas, como en la libreta de lista.

## Color (variables en `frontend/src/estilos.css`)
- Fondo `--cal`, tarjetas `--papel`, texto `--tinta` / `--tinta-2` / `--tinta-3`.
- `--manto` (azul) es el único color de acción: botones, enlaces, selección, foco.
- `--olivo` cumplido, `--cera` pendiente o aviso, `--granate` solo vencido, falta, error o acción peligrosa.
  "No apto" va en gris: a mitad de periodo es lo normal, no una alarma.

## Tipografía
- Alegreya Sans 700/800 en títulos y cifras; Source Sans 3 en todo lo demás. Base 16 px, números tabulares.

## Forma
- Espacio en múltiplos de 4 (`--e1` a `--e7`). Tarjeta 24 px (16 en celular).
- Radios: 6 controles, 10 tarjetas, 14 modales.
- Profundidad con bordes finos; la única sombra es la del modal.
- Botón 38 px (32 en tablas); en el celular las marcas de asistencia y el menú miden 44 px.
- Una cifra protagonista por pantalla (aptos en Inicio, saldo en Pagos); el resto, más pequeño.

## Celular
- Asistencia: sesiones en tira horizontal, cuatro botones a lo ancho y "Guardar lista" siempre a la vista.
- Estado de apto: cada alumno es un bloque. Las demás tablas se desplazan dentro de su tarjeta.

## Uso (reglas tomadas de la skill ui-ux-pro-max)
Esta identidad manda en color y tipografía; `ui-ux-pro-max` se consulta para accesibilidad, formularios, navegación y celular.
- Nada se descarta sin preguntar: asistencia y notas usan `cambios.ts`; los formularios, el propio `Modal`.
- Todo error de carga ofrece **Reintentar** (`<Aviso onReintentar>`). Quitar algo pide confirmación.
- En el celular los controles miden 44 px. Un rol con 5 pantallas o menos navega con la barra inferior; los demás, con el menú.
- Texto con contraste mínimo de 4.5:1; aros y bordes con significado, 3:1 (`--cera-trazo`, no `--cera-viva`).
- Campos obligatorios con asterisco. Al cambiar de pantalla, el foco va al contenido.
