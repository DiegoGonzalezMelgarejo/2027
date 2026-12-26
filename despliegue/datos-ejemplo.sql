-- Datos INVENTADOS para probar la aplicación publicada. Se ejecuta una sola vez, sobre una base recién
-- creada por la API (en Neon: SQL Editor). No crea usuarios: esos se crean en la pantalla Usuarios.
-- Si ya hay periodos se detiene sin cambiar nada.
DO $$
DECLARE
    p BIGINT;
BEGIN
    IF EXISTS (SELECT 1 FROM periodo) THEN
        RAISE EXCEPTION 'La base ya tiene periodos: no se cargan los datos de ejemplo';
    END IF;

    INSERT INTO periodo (nombre, fecha_inicio, fecha_fin, estado)
    VALUES ('2027 (ejemplo)', '2026-10-01', '2027-11-30', 'ABIERTO') RETURNING id INTO p;

    INSERT INTO requisito_periodo (periodo_id, sacramento_id, requisito_id, obligatorio, fecha_limite)
    SELECT p, s.id, r.id, r.nombre <> 'Foto', DATE '2027-03-31'
    FROM sacramento s CROSS JOIN requisito r
    WHERE s.tipo IN ('COMUNION', 'CONFIRMACION')
      AND r.nombre IN ('Partida de bautismo', 'Copia de documento de identidad', 'Foto');

    INSERT INTO concepto_pago (periodo_id, sacramento_id, nombre, monto_total, numero_cuotas)
    SELECT p, id, 'Inscripción', CASE tipo WHEN 'COMUNION' THEN 90000 ELSE 120000 END, 3
    FROM sacramento WHERE tipo IN ('COMUNION', 'CONFIRMACION');
    INSERT INTO cuota_concepto (concepto_pago_id, numero, monto, fecha_vencimiento)
    SELECT c.id, n, c.monto_total / 3, (ARRAY['2026-11-30', '2027-02-28', '2027-05-31']::date[])[n]
    FROM concepto_pago c CROSS JOIN generate_series(1, 3) n;

    INSERT INTO catequista (nombres, telefono, fecha_ingreso) VALUES
        ('Marta Ejemplo Ruiz', '3000000001', '2022-02-01'),
        ('Jorge Ejemplo Díaz', '3000000002', '2024-02-01'),
        ('Lucía Ejemplo Mora', '3000000003', '2025-02-01');

    INSERT INTO grupo (periodo_id, sacramento_id, nombre, dia_semana, hora, aula, cupo)
    SELECT p, s.id, g.nombre, 'Sábado', g.hora, g.aula, 15
    FROM (VALUES ('COMUNION', 'Grupo A', TIME '09:00', 'Salón 1'),
                 ('COMUNION', 'Grupo B', TIME '11:00', 'Salón 2'),
                 ('CONFIRMACION', 'Jóvenes', TIME '15:00', 'Salón 1')) g(tipo, nombre, hora, aula)
    JOIN sacramento s ON s.tipo = g.tipo;
    INSERT INTO grupo_catequista (grupo_id, catequista_id)
    SELECT g.id, c.id FROM grupo g JOIN catequista c ON c.nombres LIKE
        CASE g.nombre WHEN 'Grupo A' THEN 'Marta%' WHEN 'Grupo B' THEN 'Jorge%' ELSE 'Lucía%' END;

    INSERT INTO familia (nombre, direccion, telefono)
    SELECT apellido || ' Ejemplo', 'Calle ' || n || ' # 0-00', '30000001' || lpad(n::text, 2, '0')
    FROM unnest(ARRAY['Pérez', 'Gómez', 'Rojas', 'Castro', 'Vargas', 'Mejía',
                      'Suárez', 'Ortiz', 'Navarro', 'Peña', 'Cárdenas', 'León']) WITH ORDINALITY a(apellido, n);
    INSERT INTO representante (familia_id, nombres, parentesco, telefono)
    SELECT id, 'Acudiente ' || nombre, 'Madre', telefono FROM familia;

    -- Dos alumnos por familia; el orden decide el grupo: 1-9 A, 10-16 B, 17-24 Jóvenes
    INSERT INTO alumno (familia_id, nombres, apellidos, fecha_nacimiento, colegio)
    SELECT f.id, a.nombre, f.nombre,
           CASE WHEN a.n <= 16 THEN DATE '2017-01-15' ELSE DATE '2011-01-15' END + (a.n * 13)::int, 'Colegio de ejemplo'
    FROM unnest(ARRAY['Ana', 'Luis', 'Sofía', 'Mateo', 'Valentina', 'Samuel', 'Isabela', 'Tomás',
                      'Mariana', 'Daniel', 'Gabriela', 'Nicolás', 'Salomé', 'Emilio', 'Antonia', 'Martín',
                      'Camila', 'Andrés', 'Laura', 'Felipe', 'Paula', 'Simón', 'Juana', 'David'])
         WITH ORDINALITY a(nombre, n)
    JOIN (SELECT *, row_number() OVER (ORDER BY id) AS n FROM familia) f ON f.n = (a.n + 1) / 2;

    INSERT INTO inscripcion (alumno_id, periodo_id, sacramento_id, grupo_id, fecha)
    SELECT a.id, p, g.sacramento_id, g.id, '2026-10-03'
    FROM (SELECT *, row_number() OVER (ORDER BY id) AS n FROM alumno) a
    JOIN grupo g ON g.nombre = CASE WHEN a.n <= 9 THEN 'Grupo A' WHEN a.n <= 16 THEN 'Grupo B' ELSE 'Jóvenes' END
    ORDER BY a.n;
    INSERT INTO ficha_sacramento (alumno_id, sacramento_id) SELECT alumno_id, sacramento_id FROM inscripcion;

    INSERT INTO documento_entregado (inscripcion_id, requisito_periodo_id, entregado, fecha, recibido_por)
    SELECT i.id, r.id, e.si, CASE WHEN e.si THEN DATE '2026-10-10' END, CASE WHEN e.si THEN 'ejemplo' END
    FROM inscripcion i JOIN requisito_periodo r ON r.sacramento_id = i.sacramento_id
    CROSS JOIN LATERAL (SELECT i.id % 3 <> 0 OR r.id % 2 = 0 AS si) e;

    INSERT INTO cargo (inscripcion_id, cuota_concepto_id, monto)
    SELECT i.id, q.id, q.monto
    FROM inscripcion i JOIN concepto_pago c ON c.sacramento_id = i.sacramento_id
    JOIN cuota_concepto q ON q.concepto_pago_id = c.id;
    -- Unos pagaron todo, otros la primera cuota, otros abonaron la mitad y otros nada
    INSERT INTO pago (cargo_id, monto, fecha, metodo, numero_recibo, registrado_por)
    SELECT c.id, CASE WHEN c.inscripcion_id % 4 = 2 THEN c.monto / 2 ELSE c.monto END, '2026-11-07',
           CASE WHEN c.id % 2 = 0 THEN 'EFECTIVO' ELSE 'TRANSFERENCIA' END, 'EJ-' || c.id, 'ejemplo'
    FROM cargo c JOIN cuota_concepto q ON q.id = c.cuota_concepto_id
    WHERE c.inscripcion_id % 4 = 1 OR (c.inscripcion_id % 4 IN (2, 3) AND q.numero = 1);

    INSERT INTO sesion (grupo_id, fecha, tema)
    SELECT g.id, DATE '2026-11-07' + 7 * (t.n - 1)::int, t.tema
    FROM grupo g CROSS JOIN unnest(ARRAY['Bienvenida', 'La creación', 'La oración', 'El Padre Nuestro',
                                         'El Adviento', 'La Navidad']) WITH ORDINALITY t(tema, n);
    INSERT INTO asistencia (sesion_id, inscripcion_id, estado)
    SELECT s.id, i.id, CASE WHEN i.id % 8 = 0 AND s.fecha >= '2026-11-28' THEN 'FALTA'
                            WHEN (s.id + i.id) % 11 = 0 THEN 'FALTA'
                            WHEN (s.id + i.id) % 9 = 0 THEN 'TARDE'
                            WHEN (s.id + i.id) % 13 = 0 THEN 'JUSTIFICADA' ELSE 'PRESENTE' END
    FROM sesion s JOIN inscripcion i ON i.grupo_id = s.grupo_id;

    INSERT INTO trabajo (grupo_id, titulo, fecha_entrega)
    SELECT g.id, t.titulo, t.fecha FROM grupo g
    CROSS JOIN (VALUES ('Dibujo de la creación', DATE '2026-11-21'), ('Oración propia', DATE '2026-12-12')) t(titulo, fecha);
    INSERT INTO entrega_trabajo (trabajo_id, inscripcion_id, nota, fecha)
    SELECT t.id, i.id, CASE WHEN i.id % 6 = 0 THEN 2.5 ELSE 3.5 + (t.id + i.id) % 4 * 0.5 END, t.fecha_entrega
    FROM trabajo t JOIN inscripcion i ON i.grupo_id = t.grupo_id;
END $$;
