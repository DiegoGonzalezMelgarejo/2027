-- =====================================================================
-- Catequesis 2027 - Esquema inicial (PostgreSQL 14+)
-- Una sola parroquia. La pieza central es la INSCRIPCION:
-- un alumno inscrito en un sacramento durante un periodo.
-- Nada se borra fisicamente: los retiros cambian el estado.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Catalogos y configuracion
-- ---------------------------------------------------------------------

CREATE TABLE periodo (
    id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre             VARCHAR(60)  NOT NULL UNIQUE,
    fecha_inicio       DATE         NOT NULL,
    fecha_fin          DATE         NOT NULL,
    estado             VARCHAR(20)  NOT NULL DEFAULT 'PLANIFICADO'
                       CHECK (estado IN ('PLANIFICADO', 'ABIERTO', 'CERRADO')),
    faltas_alerta      INTEGER      NOT NULL DEFAULT 3 CHECK (faltas_alerta > 0),
    nota_minima        NUMERIC(2,1) NOT NULL DEFAULT 3.0 CHECK (nota_minima BETWEEN 0 AND 5),
    creado_en          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CHECK (fecha_fin >= fecha_inicio)
);

CREATE TABLE sacramento (
    id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre             VARCHAR(60)  NOT NULL UNIQUE,
    edad_minima        INTEGER      CHECK (edad_minima >= 0),
    activo             BOOLEAN      NOT NULL DEFAULT TRUE
);

-- Catalogo general de documentos que se pueden exigir
CREATE TABLE requisito (
    id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre             VARCHAR(120) NOT NULL UNIQUE,
    descripcion        VARCHAR(500),
    activo             BOOLEAN      NOT NULL DEFAULT TRUE
);

-- Que se pide cada periodo para cada sacramento
CREATE TABLE requisito_periodo (
    id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    periodo_id         BIGINT       NOT NULL REFERENCES periodo(id),
    sacramento_id      BIGINT       NOT NULL REFERENCES sacramento(id),
    requisito_id       BIGINT       NOT NULL REFERENCES requisito(id),
    obligatorio        BOOLEAN      NOT NULL DEFAULT TRUE,
    fecha_limite       DATE,
    UNIQUE (periodo_id, sacramento_id, requisito_id)
);

-- Lo que se cobra cada periodo por sacramento
CREATE TABLE concepto_pago (
    id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    periodo_id         BIGINT        NOT NULL REFERENCES periodo(id),
    sacramento_id      BIGINT        NOT NULL REFERENCES sacramento(id),
    nombre             VARCHAR(120)  NOT NULL,
    monto_total        NUMERIC(12,2) NOT NULL CHECK (monto_total >= 0),
    obligatorio        BOOLEAN       NOT NULL DEFAULT TRUE,
    numero_cuotas      INTEGER       NOT NULL DEFAULT 1 CHECK (numero_cuotas >= 1),
    UNIQUE (periodo_id, sacramento_id, nombre)
);

-- Con 1 cuota es pago unico; con n cuotas cada una tiene monto y vencimiento
CREATE TABLE cuota_concepto (
    id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    concepto_pago_id   BIGINT        NOT NULL REFERENCES concepto_pago(id),
    numero             INTEGER       NOT NULL CHECK (numero >= 1),
    monto              NUMERIC(12,2) NOT NULL CHECK (monto >= 0),
    fecha_vencimiento  DATE,
    UNIQUE (concepto_pago_id, numero)
);

-- ---------------------------------------------------------------------
-- Personas y grupos
-- ---------------------------------------------------------------------

CREATE TABLE familia (
    id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre             VARCHAR(120) NOT NULL,
    direccion          VARCHAR(250),
    telefono           VARCHAR(30),
    creado_en          TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- Precio personalizado que fija el parroco a una familia para un concepto.
-- monto_total es POR ALUMNO de esa familia y reemplaza el monto_total del concepto.
CREATE TABLE precio_especial (
    id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    familia_id         BIGINT        NOT NULL REFERENCES familia(id),
    concepto_pago_id   BIGINT        NOT NULL REFERENCES concepto_pago(id),
    monto_total        NUMERIC(12,2) NOT NULL CHECK (monto_total >= 0),
    autorizado_por     VARCHAR(120)  NOT NULL,
    fecha              TIMESTAMPTZ   NOT NULL DEFAULT now(),
    motivo             VARCHAR(500),
    UNIQUE (familia_id, concepto_pago_id)
);

CREATE TABLE alumno (
    id                    BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    familia_id            BIGINT       REFERENCES familia(id),
    nombres               VARCHAR(120) NOT NULL,
    apellidos             VARCHAR(120) NOT NULL,
    documento             VARCHAR(30)  UNIQUE,
    fecha_nacimiento      DATE,
    sexo                  VARCHAR(1)   CHECK (sexo IN ('M', 'F')),
    colegio               VARCHAR(150),
    parroquia_bautismo    VARCHAR(150),
    creado_en             TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX idx_alumno_familia ON alumno(familia_id);
CREATE INDEX idx_alumno_apellidos ON alumno(lower(apellidos), lower(nombres));

-- Solo como contacto: los padres no entran al sistema
CREATE TABLE representante (
    id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    familia_id         BIGINT       NOT NULL REFERENCES familia(id),
    nombres            VARCHAR(150) NOT NULL,
    parentesco         VARCHAR(40),
    telefono           VARCHAR(30),
    correo             VARCHAR(150)
);
CREATE INDEX idx_representante_familia ON representante(familia_id);

CREATE TABLE catequista (
    id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombres            VARCHAR(150) NOT NULL,
    documento          VARCHAR(30)  UNIQUE,
    telefono           VARCHAR(30),
    correo             VARCHAR(150),
    fecha_ingreso      DATE,
    activo             BOOLEAN      NOT NULL DEFAULT TRUE
);

-- Usuarios del sistema: coordinador, secretaria/tesoreria y catequistas
CREATE TABLE usuario (
    id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre_usuario     VARCHAR(60)  NOT NULL UNIQUE,
    clave_hash         VARCHAR(100) NOT NULL,
    nombre_completo    VARCHAR(150) NOT NULL,
    rol                VARCHAR(20)  NOT NULL
                       CHECK (rol IN ('COORDINADOR', 'SECRETARIA', 'CATEQUISTA')),
    catequista_id      BIGINT       UNIQUE REFERENCES catequista(id),
    activo             BOOLEAN      NOT NULL DEFAULT TRUE,
    CHECK (rol <> 'CATEQUISTA' OR catequista_id IS NOT NULL)
);

-- El salon de clase de ese periodo
CREATE TABLE grupo (
    id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    periodo_id         BIGINT       NOT NULL REFERENCES periodo(id),
    sacramento_id      BIGINT       NOT NULL REFERENCES sacramento(id),
    nombre             VARCHAR(80)  NOT NULL,
    dia_semana         VARCHAR(15),
    hora               TIME,
    aula               VARCHAR(60),
    cupo               INTEGER      CHECK (cupo > 0),
    UNIQUE (periodo_id, sacramento_id, nombre)
);

CREATE TABLE grupo_catequista (
    id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    grupo_id           BIGINT       NOT NULL REFERENCES grupo(id),
    catequista_id      BIGINT       NOT NULL REFERENCES catequista(id),
    rol                VARCHAR(20)  NOT NULL DEFAULT 'TITULAR'
                       CHECK (rol IN ('TITULAR', 'AUXILIAR')),
    UNIQUE (grupo_id, catequista_id)
);

-- ---------------------------------------------------------------------
-- Movimientos del periodo
-- ---------------------------------------------------------------------

CREATE TABLE inscripcion (
    id                   BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    alumno_id            BIGINT       NOT NULL REFERENCES alumno(id),
    periodo_id           BIGINT       NOT NULL REFERENCES periodo(id),
    sacramento_id        BIGINT       NOT NULL REFERENCES sacramento(id),
    grupo_id             BIGINT       REFERENCES grupo(id),
    fecha                DATE         NOT NULL DEFAULT CURRENT_DATE,
    estado               VARCHAR(20)  NOT NULL DEFAULT 'ACTIVO'
                         CHECK (estado IN ('ACTIVO', 'RETIRADO', 'APTO', 'NO_APTO', 'RECIBIO_SACRAMENTO')),
    -- El coordinador puede forzar el resultado de aptitud con una observacion
    aptitud_forzada      BOOLEAN,
    motivo_forzado       VARCHAR(500),
    observaciones        VARCHAR(1000),
    creado_en            TIMESTAMPTZ  NOT NULL DEFAULT now()
);
-- Un alumno no puede tener dos inscripciones vigentes en el mismo sacramento y periodo
CREATE UNIQUE INDEX uq_inscripcion_vigente
    ON inscripcion(alumno_id, periodo_id, sacramento_id)
    WHERE estado <> 'RETIRADO';
CREATE INDEX idx_inscripcion_grupo ON inscripcion(grupo_id);
CREATE INDEX idx_inscripcion_periodo ON inscripcion(periodo_id, sacramento_id);

CREATE TABLE sesion (
    id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    grupo_id           BIGINT       NOT NULL REFERENCES grupo(id),
    fecha              DATE         NOT NULL,
    tema               VARCHAR(200),
    tipo               VARCHAR(20)  NOT NULL DEFAULT 'CLASE'
                       CHECK (tipo IN ('CLASE', 'MISA', 'RETIRO', 'CONVIVENCIA'))
);
CREATE INDEX idx_sesion_grupo ON sesion(grupo_id, fecha);

-- Las tardanzas y las faltas justificadas NO cuentan como falta
CREATE TABLE asistencia (
    id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    sesion_id          BIGINT       NOT NULL REFERENCES sesion(id),
    inscripcion_id     BIGINT       NOT NULL REFERENCES inscripcion(id),
    estado             VARCHAR(20)  NOT NULL
                       CHECK (estado IN ('PRESENTE', 'TARDE', 'FALTA', 'JUSTIFICADA')),
    observacion        VARCHAR(300),
    UNIQUE (sesion_id, inscripcion_id)
);
CREATE INDEX idx_asistencia_inscripcion ON asistencia(inscripcion_id);

CREATE TABLE trabajo (
    id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    grupo_id           BIGINT       NOT NULL REFERENCES grupo(id),
    titulo             VARCHAR(200) NOT NULL,
    descripcion        VARCHAR(1000),
    fecha_entrega      DATE,
    obligatorio        BOOLEAN      NOT NULL DEFAULT TRUE
);
CREATE INDEX idx_trabajo_grupo ON trabajo(grupo_id);

-- Nota de 0 a 5 con un decimal. Sin fila (o sin nota) = no entregado
CREATE TABLE entrega_trabajo (
    id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    trabajo_id         BIGINT       NOT NULL REFERENCES trabajo(id),
    inscripcion_id     BIGINT       NOT NULL REFERENCES inscripcion(id),
    nota               NUMERIC(2,1) CHECK (nota BETWEEN 0 AND 5),
    fecha              DATE,
    UNIQUE (trabajo_id, inscripcion_id)
);
CREATE INDEX idx_entrega_inscripcion ON entrega_trabajo(inscripcion_id);

-- Solo se marca entregado / no entregado; no se sube archivo. Se genera al inscribir
CREATE TABLE documento_entregado (
    id                    BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    inscripcion_id        BIGINT       NOT NULL REFERENCES inscripcion(id),
    requisito_periodo_id  BIGINT       NOT NULL REFERENCES requisito_periodo(id),
    entregado             BOOLEAN      NOT NULL DEFAULT FALSE,
    fecha                 DATE,
    recibido_por          VARCHAR(120),
    UNIQUE (inscripcion_id, requisito_periodo_id)
);

-- Un cargo por cada cuota de cada concepto; se genera al inscribir.
-- monto = monto normal de la cuota o la parte proporcional del precio especial de la familia
CREATE TABLE cargo (
    id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    inscripcion_id     BIGINT        NOT NULL REFERENCES inscripcion(id),
    cuota_concepto_id  BIGINT        NOT NULL REFERENCES cuota_concepto(id),
    monto              NUMERIC(12,2) NOT NULL CHECK (monto >= 0),
    precio_especial    BOOLEAN       NOT NULL DEFAULT FALSE,
    UNIQUE (inscripcion_id, cuota_concepto_id)
);

-- Admite abonos parciales
CREATE TABLE pago (
    id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    cargo_id           BIGINT        NOT NULL REFERENCES cargo(id),
    monto              NUMERIC(12,2) NOT NULL CHECK (monto > 0),
    fecha              DATE          NOT NULL DEFAULT CURRENT_DATE,
    metodo             VARCHAR(20)   NOT NULL CHECK (metodo IN ('EFECTIVO', 'TRANSFERENCIA')),
    numero_recibo      VARCHAR(40)   UNIQUE,
    registrado_por     VARCHAR(120)  NOT NULL,
    creado_en          TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX idx_pago_cargo ON pago(cargo_id);

-- ---------------------------------------------------------------------
-- Vistas de apoyo para reportes
-- ---------------------------------------------------------------------

-- Saldo de cada cargo
CREATE VIEW v_saldo_cargo AS
SELECT c.id                                   AS cargo_id,
       c.inscripcion_id,
       cc.concepto_pago_id,
       cp.nombre                              AS concepto,
       cp.obligatorio,
       cc.numero                              AS cuota,
       cc.fecha_vencimiento,
       c.monto,
       COALESCE(SUM(p.monto), 0)              AS pagado,
       c.monto - COALESCE(SUM(p.monto), 0)    AS saldo
FROM cargo c
JOIN cuota_concepto cc ON cc.id = c.cuota_concepto_id
JOIN concepto_pago cp  ON cp.id = cc.concepto_pago_id
LEFT JOIN pago p       ON p.cargo_id = c.id
GROUP BY c.id, c.inscripcion_id, cc.concepto_pago_id, cp.nombre, cp.obligatorio,
         cc.numero, cc.fecha_vencimiento, c.monto;

-- Faltas sin justificar por inscripcion (tardanzas y justificadas no cuentan)
CREATE VIEW v_faltas_inscripcion AS
SELECT i.id AS inscripcion_id,
       COUNT(a.id) FILTER (WHERE a.estado = 'FALTA') AS faltas
FROM inscripcion i
LEFT JOIN asistencia a ON a.inscripcion_id = i.id
GROUP BY i.id;

-- ---------------------------------------------------------------------
-- Datos iniciales
-- ---------------------------------------------------------------------

INSERT INTO sacramento (nombre, edad_minima) VALUES
    ('Bautismo', NULL),
    ('Primera Comunión', 8),
    ('Confirmación', 14),
    ('Matrimonio', 18);

INSERT INTO requisito (nombre, descripcion) VALUES
    ('Partida de bautismo', 'Copia de la partida de bautismo del alumno'),
    ('Copia de documento de identidad', 'Copia del documento del alumno'),
    ('Foto', 'Foto tamaño carné');
