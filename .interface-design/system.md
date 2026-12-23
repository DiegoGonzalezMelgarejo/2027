# Sistema visual de Catequesis

**Para quién.** El catequista que toma lista de pie, en el celular, con el grupo esperando; la secretaria que
cobra y recibe documentos en el despacho; el coordinador que quiere saber quién está listo y qué falta.
**Cómo se siente.** Minimalista, según la imagen que eligió la parroquia: mucho aire, tarjetas blancas, cifras finas
y pocos colores vivos sobre un fondo gris lila.

## Elementos propios
- **Camino al sacramento** (`components/camino.tsx`): documentos, pagos y trabajos como tres puntos unidos por una línea.
  Punto verde con visto = cumplido; aro gris vacío = falta, y el texto dice qué falta.
- **Símbolo por sacramento**: agua (Bautismo), trigo (Comunión), fuego (Confirmación), alianza (Matrimonio).
  Aro fino de color con ícono de línea adentro. Un sacramento nuevo usa el símbolo genérico.
- **Anillos y barras** (`components/graficos.tsx`): solo datos reales, siempre con la cifra escrita.
- **Palotes** para las faltas, como en la libreta de lista.

## Color (variables en `frontend/src/estilos.css`)
- Fondo `--fondo`, tarjetas `--tarjeta`, texto `--tinta` / `--tinta-2` / `--tinta-3`.
- `--indigo` es el único color de acción: botones, enlaces, selección, foco. `--lila` es su velo.
- Datos: documentos azul, pagos verde, trabajos índigo (`--d-*`). El color no cambia de requisito entre gráficos.
- Estados: `--verde` cumplido, `--azul` aviso o tardanza, `--coral` solo vencido, falta, error o acción peligrosa.
  "No apto" va en gris: a mitad de periodo es lo normal, no una alarma.
- Pantalla de ingreso: foto de la parroquia (`src/imagenes/`) a pantalla completa con un velo índigo y rosa suave, y el formulario
  en una tarjeta blanca a la derecha. En el celular la foto va arriba y el formulario abajo. El velo no lleva texto sobre zonas claras.

## Tipografía
- Poppins: 300 en cifras grandes, 400 en texto, 500 en títulos y nombres. Nada más grueso. Base 15 px.

## Forma
- Espacio en múltiplos de 4 (`--e1` a `--e7`). Tarjeta 24 px (16 en celular).
- Esquinas casi rectas: 4 px. Tarjetas sin borde, con sombra muy tenue (`--sombra`).
- Botón 38 px (32 en tablas); en el celular los controles miden 44 px.
- Menú de escritorio: 232 px con los nombres a la vista. Entre 801 y 1199 px es un riel de íconos de 72 px que se abre con
  el cursor o el teclado; en tabletas táctiles queda abierto; en el celular es un panel.
- El menú se agrupa por tarea y sigue el orden del trabajo: Inscripción y pagos (familia, alumno, inscripción, pago), Catequesis,
  Configuración. Con 6 opciones o menos no lleva secciones. La pantalla se titula igual que su enlace.

## Celular
- Asistencia: sesiones en tira horizontal, cuatro botones a lo ancho, con la palabra completa, y "Guardar lista" a la vista mientras haya cambios.
  "Tomar lista de hoy" es la acción principal; Editar y Borrar son de la sesión abierta. Tocar la marca elegida la quita.
- Estado de una lista: Completa con un visto verde, Faltan N en azul, Sin lista en coral si ya pasó y en azul si es hoy, Programada en gris.
- Estado de apto: cada alumno es un bloque. Las demás tablas se desplazan dentro de su tarjeta.

## Asistencia
- Sesiones como hojas de calendario: número fino, mes debajo y el tema como título.
- La sesión abierta empieza con la fecha en letra fina y el reparto del grupo: cuatro cifras y una barra de 3 px con sus colores.
- Las cuatro marcas son un solo control sobre un fondo gris. Solo la elegida lleva color, y solo Falta va rellena, para que se vea de un vistazo.
- "Guardar lista" aparece fija abajo al haber cambios; al guardar deja su confirmación en el mismo sitio.

## Uso (reglas tomadas de la skill ui-ux-pro-max)
Esta identidad manda en color y tipografía; `ui-ux-pro-max` se consulta para accesibilidad, formularios, navegación y celular.
- **Sin modales.** Crear o modificar siempre abre una pantalla propia con su dirección (`components/Formulario.tsx`): "Volver" arriba,
  una tarjeta de hasta 760 px y Cancelar / Guardar al final. Quitar, cerrar o descartar solo pide un sí o no.
- Al volver de un formulario la lista conserva filtros y selección (`filtros.ts` los guarda en la dirección).
- Nada se descarta sin preguntar: asistencia, notas y formularios usan `cambios.ts`.
- Todo error de carga ofrece **Reintentar** (`<Aviso onReintentar>`). Quitar algo pide confirmación.
- En el celular los controles miden 44 px. Un rol con 5 pantallas o menos navega con la barra inferior; los demás, con el menú.
- Texto con contraste mínimo de 4.5:1; aros y bordes con significado, 3:1 (`--trazo-pendiente`).
- Campos obligatorios con asterisco. Al cambiar de pantalla, el foco va al contenido.
- **Ficha por sacramento** (`components/FichasSacramento.tsx`): una tarjeta por sacramento con símbolo, estado, datos y lo que falta.
  Lo que falta va en texto normal; el aviso de color es solo para una condición que no se cumple.
- Varias inscripciones del mismo alumno y periodo se cambian con el control de segmentos, arriba de los datos.
- En formularios largos, cada bloque es un `fieldset` con su título y una línea que lo separa.
