-- =====================================================================
-- Una ficha por alumno y sacramento, con los datos que van a los libros
-- parroquiales. Un alumno puede prepararse para varios sacramentos en el
-- mismo periodo, pero va a un solo grupo: el del sacramento mayor.
-- =====================================================================

-- El tipo define que datos lleva la ficha y el orden:
-- Bautismo < Comunion < Confirmacion < Matrimonio.
ALTER TABLE sacramento ADD COLUMN tipo VARCHAR(20) NOT NULL DEFAULT 'OTRO'
    CHECK (tipo IN ('OTRO', 'BAUTISMO', 'COMUNION', 'CONFIRMACION', 'MATRIMONIO'));
UPDATE sacramento SET tipo = CASE
    WHEN nombre ILIKE '%bauti%'                               THEN 'BAUTISMO'
    WHEN nombre ILIKE '%comuni%' OR nombre ILIKE '%eucarist%' THEN 'COMUNION'
    WHEN nombre ILIKE '%confirma%'                            THEN 'CONFIRMACION'
    WHEN nombre ILIKE '%matrimoni%'                           THEN 'MATRIMONIO'
    ELSE 'OTRO' END;

-- ---------------------------------------------------------------------
-- Alumno
-- ---------------------------------------------------------------------
ALTER TABLE alumno
    ADD COLUMN tipo_documento   VARCHAR(5) CHECK (tipo_documento IN ('RC', 'TI', 'CC', 'CE', 'PPT', 'PAS')),
    ADD COLUMN lugar_nacimiento VARCHAR(150),
    ADD COLUMN nombre_padre     VARCHAR(150),
    ADD COLUMN nombre_madre     VARCHAR(150);

-- ---------------------------------------------------------------------
-- Fichas y padrinos
-- ---------------------------------------------------------------------
CREATE TABLE ficha_sacramento (
    id                    BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    alumno_id             BIGINT       NOT NULL REFERENCES alumno(id),
    sacramento_id         BIGINT       NOT NULL REFERENCES sacramento(id),
    recibido              BOOLEAN      NOT NULL DEFAULT FALSE,
    -- Fecha en que lo recibio o, si aun no lo recibe, la programada
    fecha                 DATE,
    parroquia             VARCHAR(150),
    ciudad                VARCHAR(100),
    diocesis              VARCHAR(100),
    ministro              VARCHAR(150),
    libro                 VARCHAR(20),
    folio                 VARCHAR(20),
    numero                VARCHAR(20),
    -- Solo Primera Comunion
    fecha_confesion       DATE,
    -- Solo Confirmacion: cuando se aviso a la parroquia de bautismo
    fecha_aviso_bautismo  DATE,
    observaciones         VARCHAR(1000),
    UNIQUE (alumno_id, sacramento_id)
);

CREATE TABLE padrino (
    id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ficha_id           BIGINT       NOT NULL REFERENCES ficha_sacramento(id) ON DELETE CASCADE,
    tipo               VARCHAR(10)  NOT NULL CHECK (tipo IN ('PADRINO', 'MADRINA')),
    nombres            VARCHAR(150) NOT NULL,
    documento          VARCHAR(30),
    telefono           VARCHAR(30),
    fecha_nacimiento   DATE,
    confirmado         BOOLEAN      NOT NULL DEFAULT FALSE
);
CREATE INDEX idx_padrino_ficha ON padrino(ficha_id);

-- Los que ya estan (o estuvieron) inscritos empiezan con su ficha
INSERT INTO ficha_sacramento (alumno_id, sacramento_id, recibido)
SELECT alumno_id, sacramento_id, bool_or(estado = 'RECIBIO_SACRAMENTO')
FROM inscripcion
WHERE estado <> 'RETIRADO'
GROUP BY alumno_id, sacramento_id;

-- La parroquia de bautismo pasa a la ficha de Bautismo. Quien la tenia y no se
-- esta preparando para el Bautismo queda como ya bautizado.
INSERT INTO ficha_sacramento (alumno_id, sacramento_id, recibido, parroquia)
SELECT a.id, s.id, TRUE, trim(a.parroquia_bautismo)
FROM alumno a
CROSS JOIN (SELECT min(id) AS id FROM sacramento WHERE tipo = 'BAUTISMO') s
WHERE trim(a.parroquia_bautismo) <> '' AND s.id IS NOT NULL
ON CONFLICT (alumno_id, sacramento_id) DO UPDATE SET parroquia = EXCLUDED.parroquia;
COMMENT ON COLUMN alumno.parroquia_bautismo IS 'Obsoleta: el dato esta en ficha_sacramento.parroquia';

-- ---------------------------------------------------------------------
-- Un solo grupo por alumno y periodo
-- ---------------------------------------------------------------------
-- Solo la inscripcion del sacramento mayor guarda el grupo; las demas lo comparten.
-- La asistencia y las notas anteriores no se tocan. Los periodos cerrados quedan como estaban.
WITH ordenadas AS (
    SELECT i.id,
           row_number() OVER (
               PARTITION BY i.alumno_id, i.periodo_id
               ORDER BY array_position(ARRAY['OTRO', 'BAUTISMO', 'COMUNION', 'CONFIRMACION', 'MATRIMONIO'], s.tipo::text) DESC,
                        s.id DESC) AS puesto
    FROM inscripcion i
    JOIN sacramento s ON s.id = i.sacramento_id
    JOIN periodo p    ON p.id = i.periodo_id
    WHERE i.estado <> 'RETIRADO' AND p.estado <> 'CERRADO'
)
UPDATE inscripcion i
SET grupo_id = NULL,
    observaciones = right(concat_ws(E'\n', i.observaciones, 'Grupo anterior: ' || g.nombre), 1000)
FROM ordenadas o, grupo g
WHERE o.id = i.id AND o.puesto > 1 AND g.id = i.grupo_id;

-- ---------------------------------------------------------------------
-- Documentos: vigencia, fecha de expedicion y "no aplica"
-- ---------------------------------------------------------------------
ALTER TABLE requisito_periodo ADD COLUMN vigencia_dias INTEGER CHECK (vigencia_dias > 0);
ALTER TABLE documento_entregado
    ADD COLUMN no_aplica        BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN fecha_expedicion DATE,
    ADD CHECK (NOT (entregado AND no_aplica));

INSERT INTO requisito (nombre, descripcion) VALUES
    ('Registro civil de nacimiento', 'Copia reciente del registro civil del alumno'),
    ('Documento de identidad del padrino o madrina', 'Copia de la cédula'),
    ('Partida de confirmación del padrino o madrina', 'O partida de matrimonio por la Iglesia'),
    ('Certificado del curso prebautismal', 'De los padres y padrinos')
ON CONFLICT (nombre) DO NOTHING;

-- ---------------------------------------------------------------------
-- Descuento a un alumno en un concepto, con su anotacion
-- ---------------------------------------------------------------------
-- Cada sacramento se cobra por separado. El descuento se resta de las ultimas cuotas.
CREATE TABLE descuento (
    id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    inscripcion_id     BIGINT        NOT NULL REFERENCES inscripcion(id),
    concepto_pago_id   BIGINT        NOT NULL REFERENCES concepto_pago(id),
    valor              NUMERIC(12,2) NOT NULL CHECK (valor > 0),
    motivo             VARCHAR(500)  NOT NULL,
    autorizado_por     VARCHAR(120)  NOT NULL,
    fecha              TIMESTAMPTZ   NOT NULL DEFAULT now(),
    UNIQUE (inscripcion_id, concepto_pago_id)
);
