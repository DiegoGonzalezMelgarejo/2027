# Catequesis 2027 · Front-end

Pantallas en **React 19 + TypeScript + Vite** que consumen la API REST de `backend/`.
Sin librerías de componentes: React Router para la navegación, CSS propio (`src/estilos.css`), íconos de Lucide y
la fuente Poppins incluida en el proyecto (no se pide a servidores externos).
El sistema visual está descrito en `../.interface-design/system.md`.

## Ejecutar en local

Con la API corriendo en `localhost:8080` (ver el README principal):

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173 — /api se redirige a la API
```

Usuario inicial del perfil `dev`: `coordinador` / `catequesis2027`.
Si la API está en otra dirección: `API_URL=http://otra:8080 npm run dev`.

## Pantallas y roles

| Menú | Pantalla | Coordinador | Secretaría | Catequista |
|---|---|:-:|:-:|:-:|
| | Inicio (tablero; el catequista ve sus grupos y alertas) | ✓ | ✓ | ✓ |
| Inscripción y pagos | Familias: representantes, alumnos y **precio especial por alumno** | ✓ (asigna) | ✓ (ve) | |
| | Alumnos: buscador, datos, historial y **una ficha por sacramento** con su registro y padrinos | ✓ | ✓ | |
| | Inscripciones: lista, nueva inscripción en uno o varios sacramentos, ficha con documentos, estado de cuenta y apto, cambio de grupo, retiro | ✓ | ✓ | |
| | Pagos: caja por alumno, **saldo por grupo**, cuotas con saldo y vencimiento, abonos parciales, **descuento con anotación** | ✓ (descuenta) | ✓ | |
| Catequesis | Asistencia: **lista de hoy** en un toque, sesiones con el estado de su lista (completa, incompleta, sin lista), corregir o borrar una sesión, faltas junto a cada nombre y alerta a las N faltas (pensada para celular) | ✓ | | ✓ |
| | Trabajos y notas: matriz alumno × trabajo, notas 0 a 5 con un decimal, promedio | ✓ | | ✓ |
| | Estado de apto: las tres condiciones, alerta de faltas, cambio manual con motivo | ✓ | ✓ | ✓ (su grupo) |
| | Grupos y asignación de catequistas, Catequistas | ✓ | | |
| | Detalle del grupo (el catequista entra por **Mi grupo**; si tiene varios, los elige en una lista): resumen, alumnos, asistencia por sesión, catequistas y **pagos** (solo coordinador) | ✓ | | ✓ (su grupo, sin pagos) |
| | Detalle del catequista: resumen del periodo, información, sus grupos, alumnos en alerta y grupos de otros periodos | ✓ | | |
| Configuración | Resumen del periodo (clic en la tabla): cifras generales, cobros, avance por sacramento y por grupo, alumnos en alerta | ✓ | | |
| | Periodos (abrir, cerrar, guardar aptos), Sacramentos, Documentos a pedir por sacramento y periodo, Cobros y cuotas, Usuarios | ✓ | | |

Crear y modificar se hace siempre en una pantalla propia con su dirección (`/alumnos/nuevo`, `/grupos/3/editar`…), sin modales.
El periodo de trabajo se elige en la barra superior. Un periodo cerrado queda en solo lectura.
El menú se arma según el rol que viene en el token; la API vuelve a validar cada permiso.

## Estructura

```
src/
  api.ts              cliente HTTP: token JWT, errores de la API como mensajes
  auth.tsx            sesión (login, salida, vencimiento del token)
  periodo.tsx         periodo elegido y catálogo de sacramentos
  rutas.ts            descarga de cada pantalla solo cuando se abre
  filtros.ts          filtros de las listas guardados en la dirección, para conservarlos al volver
  cambios.ts          pregunta antes de salir con algo sin guardar
  recado.ts           lo que un formulario le informa a la pantalla a la que vuelve
  types.ts            tipos de las respuestas de la API
  components/         layout, formularios y paneles compartidos (fichas, documentos, estado de cuenta, apto)
  pages/              una pantalla por archivo, junto con sus formularios
e2e/flujo.mjs         prueba de punta a punta en el navegador
```

## Prueba de punta a punta

Recorre un periodo completo como coordinador, secretaría y catequista: configuración, familia con precio especial,
inscripciones, documentos, pagos en cuotas, varios sacramentos con fichas y descuento, notas, tres faltas con su alerta, cambio manual de apto y la vista en celular.
Necesita la API con una base vacía:

```bash
npm run build && npx vite preview &      # sirve el front en :4173
npm run e2e                              # capturas en e2e/capturas/
```

GitHub Actions la ejecuta en cada PR que toque `frontend/` o `backend/`.

## Publicar

`npm run build` deja el sitio estático en `dist/`. Lo más simple es servirlo en el **mismo dominio** que la API,
con `/api` redirigido a Spring Boot (Nginx, Caddy o el proxy del proveedor). Si el front va en otro dominio,
compile con `VITE_API_URL=https://api.ejemplo.org` y habilite CORS para ese dominio en la API.
Como es una SPA, el servidor debe responder `index.html` para cualquier ruta que no sea un archivo.
