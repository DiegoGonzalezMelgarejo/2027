# Catequesis 2027

Aplicación para que la parroquia gestione el ciclo catequético: inscripciones, catequistas y grupos,
asistencia, trabajos con nota, documentos exigidos, pagos en cuotas y el cálculo de quién está **apto**
para recibir el sacramento.

| Carpeta | Contenido |
|---|---|
| `backend/` | API REST en Java 21 + Spring Boot 4, PostgreSQL, seguridad con JWT |
| `frontend/` | Pantallas en React + TypeScript (Vite); ver [`frontend/README.md`](frontend/README.md) |

## Base de datos

Los scripts están en [`backend/src/main/resources/db/migration/`](backend/src/main/resources/db/migration/).
La API aplica sola al arrancar los que falten (Flyway), sin perder los datos guardados. También se pueden ejecutar a mano, en orden:

```bash
createdb catequesis
psql -d catequesis -f backend/src/main/resources/db/migration/V1__esquema_inicial.sql
psql -d catequesis -f backend/src/main/resources/db/migration/V2__fichas_por_sacramento.sql
```

La pieza central es la **inscripción**: un alumno en un sacramento durante un periodo. De ella cuelgan
asistencias, entregas de trabajos, documentos y cargos. Así el historial de cada alumno se conserva año tras año.
La **ficha de sacramento** guarda aparte, una vez por alumno y sacramento, los datos que piden los libros parroquiales:
fecha, parroquia, ministro, libro, folio y número, padrinos.

| Grupo | Tablas |
|---|---|
| Configuración | `periodo`, `sacramento`, `requisito`, `requisito_periodo`, `concepto_pago`, `cuota_concepto`, `precio_especial` |
| Personas | `familia`, `alumno`, `ficha_sacramento`, `padrino`, `representante`, `catequista`, `usuario`, `grupo`, `grupo_catequista` |
| Movimientos | `inscripcion`, `sesion`, `asistencia`, `trabajo`, `entrega_trabajo`, `documento_entregado`, `cargo`, `descuento`, `pago` |
| Vistas | `v_saldo_cargo`, `v_faltas_inscripcion` |

## Reglas de negocio

- **Varios sacramentos**: un alumno puede preparar varios en el mismo periodo, con una inscripción, una ficha,
  unos documentos y unos cobros por cada uno. Va a **un solo grupo, el del sacramento mayor**
  (Bautismo < Primera Comunión < Confirmación); la asistencia y las notas de ese grupo valen para todos.
  El resultado de apto se calcula por sacramento.
- **Fichas**: marcar un sacramento como recibido cierra su inscripción vigente e impide volver a inscribirlo.
  Los datos que faltan y las condiciones de los padrinos (16 años, confirmado, no ser el padre o la madre) solo avisan.
- **Apto** = las tres condiciones del periodo:
  1. todos los requisitos **obligatorios** marcados como entregados;
  2. todas las cuotas de conceptos **obligatorios** con saldo cero (al precio normal o al especial de la familia);
  3. promedio de trabajos **≥ 3.0** (configurable por periodo).
- El coordinador puede forzar el resultado con un motivo (`PUT /api/inscripciones/{id}/aptitud`).
- **Asistencia**: al llegar a **3 faltas** sin justificar (configurable) se marca una alerta; **no** impide ser apto.
  Las tardanzas y las faltas justificadas no cuentan.
- **Trabajos**: nota de 0 a 5 con un decimal. Un trabajo obligatorio sin nota cuenta como 0 cuando ya pasó su
  fecha de entrega (o no tiene fecha). Los opcionales solo cuentan si tienen nota.
- **Documentos**: se marca entregado, con su fecha de expedición, o "no aplica". Se generan como pendientes al inscribir.
  Lo entregado vale para todos los sacramentos que el alumno prepara en el periodo. Si el documento tiene vigencia en días
  y se entregó vencido, solo avisa.
- **Pagos**: por alumno. Cada concepto se cobra en 1 a n cuotas; al inscribir se crea un cargo por cuota.
  Se admiten abonos parciales, sin superar el saldo.
- **Descuento**: el coordinador puede descontar a un alumno parte de un concepto, siempre con una anotación.
  Se resta empezando por la última cuota. Sin descuento, paga todos los sacramentos que prepara.
- **Precio especial**: el párroco (rol coordinador) asigna a una familia un monto personalizado por concepto.
  Ese monto es **por alumno** de la familia, se reparte en las mismas cuotas y recalcula los cargos de los ya inscritos.
- Un alumno no puede tener dos inscripciones vigentes en el mismo sacramento y periodo.
- La edad mínima del sacramento y el cupo del grupo solo generan avisos.
- Un periodo cerrado no admite cambios. Nada se borra: un retiro cambia el estado de la inscripción.
  La excepción es una sesión creada por error: el catequista o el coordinador la puede borrar, con su lista.
- Si se agrega un requisito o un concepto de pago con el periodo abierto, `aplicarAInscritos: true` lo aplica
  a los ya inscritos.

## Roles

| Rol | Puede |
|---|---|
| `COORDINADOR` | Todo: configurar, inscribir, precios especiales, descuentos, forzar aptitud, usuarios |
| `SECRETARIA` | Familias, alumnos, inscripciones, documentos y pagos |
| `CATEQUISTA` | Solo sus grupos: sesiones, asistencia, trabajos y notas, aptitud y alertas de su grupo |

## Ejecutar en local

Requisitos: Java 21, Maven y PostgreSQL 14 o superior.

```bash
createdb catequesis
cd backend
mvn spring-boot:run -Dspring-boot.run.profiles=dev
```

El perfil `dev` usa `postgres/postgres` y crea el usuario `coordinador` con clave `catequesis2027`.

Luego, en otra terminal, el front-end:

```bash
cd frontend && npm install && npm run dev   # http://localhost:5173
```

También se puede probar la API directamente:

```bash
curl -s localhost:8080/api/auth/login -H 'Content-Type: application/json' \
     -d '{"usuario":"coordinador","clave":"catequesis2027"}'
# usar el token devuelto: -H "Authorization: Bearer <token>"
```

### Variables de entorno (producción / nube)

| Variable | Uso |
|---|---|
| `DB_URL`, `DB_USUARIO`, `DB_CLAVE` | Conexión a PostgreSQL |
| `JWT_SECRETO` | Clave para firmar los tokens, **mínimo 32 caracteres** (obligatoria) |
| `JWT_HORAS` | Vigencia del token, 12 por defecto |
| `ADMIN_USUARIO`, `ADMIN_CLAVE` | Primer coordinador; se crea solo si la base no tiene usuarios |
| `PORT` | Puerto HTTP, 8080 por defecto |

`/actuator/health` responde sin autenticación para los chequeos de salud del proveedor de nube.

### Publicar gratis (Render + Neon)

El [`Dockerfile`](Dockerfile) arma una sola imagen con las pantallas y la API, y [`render.yaml`](render.yaml)
describe el servicio gratis de Render. La base de datos va en Neon.

1. En Neon, crear un proyecto y copiar la cadena de conexión en formato **Java** (`jdbc:postgresql://...`).
2. En Render, **New > Blueprint**, elegir este repositorio y pegar esa cadena en `DB_URL`.
   Render genera `JWT_SECRETO` y `ADMIN_CLAVE`; la clave del usuario `coordinador` se ve en **Environment**.
3. Opcional: ejecutar [`despliegue/datos-ejemplo.sql`](despliegue/datos-ejemplo.sql) en el SQL Editor de Neon
   para probar con datos inventados.

No usar el perfil `dev` en internet: su clave y su secreto son públicos. El servicio gratis se duerme tras
15 minutos sin uso y tarda uno o dos minutos en despertar.

## Pruebas

```bash
cd backend
mvn test                                   # pruebas unitarias
TEST_DB_URL=jdbc:postgresql://localhost:5432/catequesis_test \
TEST_DB_USUARIO=postgres TEST_DB_CLAVE=postgres mvn test   # + flujo completo contra PostgreSQL
```

La prueba de flujo completo recorre un periodo entero: configuración, inscripción, precio especial,
asistencia, notas, documentos, pagos, cálculo de aptitud y cierre del periodo. GitHub Actions la ejecuta en cada PR.

## API

| Módulo | Endpoints principales |
|---|---|
| Autenticación | `POST /api/auth/login` |
| Configuración | `/api/periodos`, `PUT /api/periodos/{id}/estado`, `/api/sacramentos`, `/api/requisitos`, `GET /api/periodos/{id}/requisitos`, `POST /api/requisitos-periodo`, `GET /api/periodos/{id}/conceptos-pago`, `POST /api/conceptos-pago` |
| Familias y alumnos | `/api/familias`, `/api/familias/{id}/representantes`, `/api/familias/{id}/precios-especiales`, `/api/alumnos`, `GET /api/alumnos/{id}/inscripciones` |
| Fichas | `GET /api/alumnos/{id}/fichas`, `PUT /api/alumnos/{id}/fichas/{sacramentoId}` |
| Catequistas y usuarios | `/api/catequistas`, `GET /api/catequistas/{id}/grupos`, `/api/usuarios` |
| Grupos | `/api/grupos?periodoId=`, `POST /api/grupos/{id}/catequistas`, `GET /api/grupos/{id}/asistencia`, `GET /api/grupos/{id}/cuentas`, `GET /api/periodos/{id}/cuentas` |
| Inscripción | `POST /api/inscripciones`, `GET /api/inscripciones?periodoId=`, `PUT /api/inscripciones/{id}/grupo`, `POST /api/inscripciones/{id}/retiro` |
| Asistencia | `/api/grupos/{id}/sesiones`, `PUT /api/grupos/{id}/sesiones/{sesionId}`, `DELETE /api/sesiones/{id}`, `GET` y `PUT /api/sesiones/{id}/asistencia` (una marca sin estado se quita) |
| Trabajos | `/api/grupos/{id}/trabajos`, `GET` y `PUT /api/trabajos/{id}/notas` |
| Documentos | `GET /api/inscripciones/{id}/documentos`, `PUT /api/documentos/{id}` |
| Pagos | `GET /api/inscripciones/{id}/estado-cuenta`, `POST /api/cargos/{id}/pagos`, `POST /api/inscripciones/{id}/descuentos`, `DELETE /api/inscripciones/{id}/descuentos/{descuentoId}` |
| Aptitud y reportes | `GET`/`PUT /api/inscripciones/{id}/aptitud`, `POST /api/periodos/{id}/registrar-aptitud`, `GET /api/reportes/aptitud`, `GET /api/reportes/alertas-faltas` |

## Pendiente

- Exportar reportes a Excel / PDF, recibo imprimible, tablero de inicio.
- Clonar un periodo con sus grupos, requisitos y conceptos.
