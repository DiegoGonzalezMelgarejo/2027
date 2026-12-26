// Prueba de punta a punta: recorre un periodo completo en el navegador contra la API real.
// Requiere la API corriendo con una base vacía (perfil dev) y el front servido en E2E_URL.
//   npm run build && npx vite preview &   ->   npm run e2e
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const URL = process.env.E2E_URL ?? 'http://localhost:4173';
const CAPTURAS = 'e2e/capturas';
mkdirSync(CAPTURAS, { recursive: true });
let fallo = false;
(async () => {
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  const errores = [];
  page.on('pageerror', e => errores.push('pageerror: ' + e.message));
  page.on('console', m => m.type() === 'error' && errores.push('console: ' + m.text()));
  page.on('dialog', d => d.accept());
  const form = () => page.locator('form.formulario');
  const abrir = (nombre) => page.locator('main').getByRole('link', { name: nombre, exact: true }).first().click();
  const shot = (n) => page.screenshot({ path: `${CAPTURAS}/${n}.png`, fullPage: true });
  const paso = async (nombre, fn) => { try { await fn(); console.log('OK  ', nombre); } catch (e) { console.log('FALLA', nombre, e.message.split('\n')[0]); await shot('falla-' + nombre.replace(/\W+/g, '_')); throw e; } };
  const guardar = async (texto = 'Guardar') => { await form().getByRole('button', { name: texto, exact: true }).click(); await form().waitFor({ state: 'detached', timeout: 5000 }); };
  const ir = async (texto) => { await page.locator('.lateral').getByRole('link', { name: texto, exact: true }).click(); };

  try {
  await paso('login', async () => {
    await page.goto(URL);
    await page.getByLabel('Usuario').fill('coordinador');
    await page.getByLabel('Clave').fill('mala');
    await page.getByRole('button', { name: 'Ingresar' }).click();
    await page.getByText('Usuario o clave incorrectos').waitFor();
    await page.getByLabel('Clave').fill('catequesis2027');
    await page.getByRole('button', { name: 'Ingresar' }).click();
    await page.getByText('Todavía no hay periodos').waitFor();
  });
  await paso('periodo', async () => {
    await ir('Periodos');
    await abrir('Nuevo periodo');
    await form().getByLabel('Nombre').fill('2027');
    await form().getByLabel('Fecha de inicio').fill('2026-03-01');
    await form().getByLabel('Fecha de fin').fill('2027-12-15');
    await guardar();
    await page.getByRole('button', { name: 'Abrir' }).click();
    await page.getByRole('button', { name: 'Cerrar', exact: true }).waitFor();
  });
  await paso('sacramentos (ya vienen en el script SQL)', async () => {
    await ir('Sacramentos');
    await page.getByRole('cell', { name: 'Primera Comunión' }).waitFor();
    await page.getByRole('row').filter({ hasText: 'Primera Comunión' }).getByRole('link', { name: 'Editar' }).click();
    await form().getByLabel(/Edad mínima/).fill('8');
    await guardar();
  });
  await paso('requisitos', async () => {
    await ir('Documentos a pedir');
    for (const n of ['Carta del párroco']) {
      await abrir('Nuevo documento');
      await form().getByLabel('Nombre').fill(n);
      await guardar();
    }
    await page.locator('select').filter({ hasText: 'Elija un sacramento' }).selectOption({ label: 'Primera Comunión' });
    await abrir('Agregar requisito');
    await form().getByLabel('Documento').selectOption({ label: 'Partida de bautismo' });
    await guardar('Agregar');
    await abrir('Agregar requisito');
    await form().getByLabel('Documento').selectOption({ label: 'Carta del párroco' });
    await form().getByText('Obligatorio para ser apto').click();
    await guardar('Agregar');
    await page.getByRole('cell', { name: 'Carta del párroco' }).first().waitFor();
    await shot('requisitos');
  });
  await paso('concepto en cuotas', async () => {
    await ir('Cobros y cuotas');
    await abrir('Nuevo concepto');
    await form().getByLabel('Sacramento').selectOption({ label: 'Primera Comunión' });
    await form().getByLabel('Nombre').fill('Inscripción');
    await form().getByLabel('Monto total por alumno').fill('100');
    await form().getByLabel('Número de cuotas').fill('3');
    await form().getByLabel(/Primer vencimiento/).fill('2026-01-31');
    await form().getByText('$ 33,34').waitFor();
    await guardar();
    await page.getByText('en 3 cuotas').waitFor();
  });
  await paso('catequista y usuario', async () => {
    await ir('Catequistas');
    await abrir('Nuevo catequista');
    await form().getByLabel('Nombres completos').fill('Marta Ruiz');
    await guardar();
    await ir('Usuarios');
    await abrir('Nuevo usuario');
    await form().getByLabel('Rol').selectOption('CATEQUISTA');
    await form().getByLabel('Catequista', { exact: true }).selectOption({ label: 'Marta Ruiz' });
    await form().getByLabel('Usuario').fill('marta');
    await form().getByLabel(/^Clave/).fill('marta12345');
    await guardar();
    await page.getByRole('cell', { name: 'marta', exact: true }).waitFor();
  });
  await paso('grupo', async () => {
    await ir('Grupos');
    await abrir('Nuevo grupo');
    await form().getByLabel('Sacramento').selectOption({ label: 'Primera Comunión' });
    await form().getByLabel('Nombre').fill('Grupo A');
    await form().getByLabel('Día').selectOption('Sábado');
    await form().getByLabel('Hora').fill('09:00');
    await guardar();
    await abrir('Asignar catequista');
    await form().getByLabel('Catequista').selectOption({ label: 'Marta Ruiz' });
    await guardar('Asignar');
    await page.getByText('Marta Ruiz').waitFor();
  });
  await paso('familia, alumnos y precio especial', async () => {
    await ir('Familias');
    await abrir('Nueva familia');
    await form().getByLabel('Nombre de la familia').fill('Pérez Gómez');
    await guardar();
    await page.getByRole('heading', { name: 'Familia Pérez Gómez' }).waitFor();
    for (const [n, f] of [['Ana', '2017-05-10'], ['Luis', '2019-02-01']]) {
      await abrir('Agregar alumno');
      await form().getByLabel('Nombres').fill(n);
      await form().getByLabel('Fecha de nacimiento').fill(f);
      await guardar();
    }
    await page.getByRole('link', { name: 'Pérez Gómez, Luis' }).waitFor();
    await abrir('Agregar representante');
    await form().getByLabel('Nombres').fill('Carmen Gómez');
    await form().getByLabel('Parentesco').fill('Madre');
    await guardar();
    await abrir('Asignar precio especial');
    await form().getByLabel('Concepto de pago').selectOption({ index: 1 });
    await form().getByLabel(/Monto por alumno/).fill('60');
    await form().getByLabel('Motivo').fill('Dos hermanos');
    await guardar('Asignar');
    await page.getByText('$ 60,00').waitFor();
    await shot('familia');
  });
  await paso('inscripciones', async () => {
    for (const n of ['Ana', 'Luis']) {
      await ir('Inscripciones');
      await abrir('Nueva inscripción');
      await form().getByPlaceholder('Nombre, apellido o documento').fill(n);
      await form().getByRole('button', { name: 'Buscar' }).click();
      await form().getByRole('button', { name: `Pérez Gómez, ${n}` }).click();
      await form().getByLabel('Primera Comunión').check();
      await form().getByLabel(/^Grupo/).selectOption({ label: 'Primera Comunión · Grupo A' });
      await guardar('Inscribir');
      await page.getByRole('button', { name: 'Documentos' }).waitFor();
    }
    await ir('Alumnos');
    await abrir('Nuevo alumno');
    await form().getByLabel('Nombres').fill('Sofía');
    await form().getByLabel('Apellidos').fill('Mora');
    await form().getByLabel('Fecha de nacimiento').fill('2022-06-01');
    await guardar();
    await page.getByRole('link', { name: 'Inscribir' }).click();
    await form().getByLabel('Primera Comunión').check();
    await guardar('Inscribir');
    await page.getByText(/edad mínima para Primera Comunión es 8/).waitFor();
    await shot('aviso-edad');
    await abrir('Retirar');
    await form().getByLabel('Motivo').fill('No tiene la edad');
    await guardar('Retirar');
    await page.getByText('Retirado').first().waitFor();
  });
  await paso('documentos y pagos de Luis', async () => {
    await ir('Inscripciones');
    await page.getByRole('row', { name: /Luis/ }).click();
    await page.getByText('Partida de bautismo').click();
    await page.getByText(/Entregado el/).waitFor();
    await page.getByRole('button', { name: 'Estado de cuenta' }).click();
    await page.getByText('Precio especial de la familia').waitFor();
    await abrir('Registrar pago');
    await form().getByLabel('Monto').fill('10');
    await form().getByLabel('Número de recibo').fill('R-001');
    await guardar('Registrar pago');
    await page.getByText(/Pago registrado/).waitFor();
    await shot('estado-cuenta');
    await page.getByRole('button', { name: 'Estado de apto' }).click();
    await page.getByText('NO APTO para recibir').waitFor();
  });
  await paso('pagos (caja)', async () => {
    await ir('Pagos');
    await page.getByRole('button', { name: /Pérez Gómez, Ana/ }).click();
    await page.getByText('Precio especial de la familia').waitFor();
    for (let i = 0; i < 3; i++) {
      await abrir('Registrar pago');
      await guardar('Registrar pago');
      await page.getByText(/Pago registrado/).waitFor();
    }
    await page.getByText('Al día').first().waitFor();
    await shot('pagos');
  });
  await paso('trabajos y notas (coordinador)', async () => {
    await ir('Trabajos y notas');
    await abrir('Nuevo trabajo');
    await form().getByLabel('Título').fill('Oración del Padre Nuestro');
    await guardar();
    const notas = page.locator('input.nota');
    await notas.first().waitFor();
    await notas.nth(0).fill('4.5');
    await notas.nth(1).fill('7');
    await page.getByText(/nota\(s\) inválida/).waitFor();
    await notas.nth(1).fill('2,5');
    await page.getByRole('button', { name: /Guardar notas/ }).click();
    await page.getByText('Notas guardadas').waitFor();
    await shot('notas');
  });
  await paso('aptitud y forzar', async () => {
    await ir('Estado de apto');
    await page.getByRole('cell', { name: 'Pérez Gómez, Ana' }).waitFor();
    await shot('aptitud');
    const filaLuis = page.getByRole('row').filter({ hasText: 'Luis' });
    await filaLuis.getByRole('link', { name: 'Cambiar' }).click();
    await form().getByText('Declarar APTO').click();
    await form().getByLabel('Motivo').fill('Decisión del párroco');
    await guardar();
    await filaLuis.getByText('(manual)').waitFor();
  });
  await paso('varios sacramentos, fichas y descuento', async () => {
    await ir('Grupos');
    await abrir('Nuevo grupo');
    await form().getByLabel('Sacramento').selectOption({ label: 'Confirmación' });
    await form().getByLabel('Nombre').fill('Grupo C');
    await guardar();
    await ir('Alumnos');
    await abrir('Nuevo alumno');
    await form().getByLabel('Nombres').fill('Juan');
    await form().getByLabel('Apellidos').fill('Rojas');
    await form().getByLabel('Tipo de documento').selectOption('TI');
    await form().getByLabel('Documento de identidad').fill('1000123');
    await form().getByLabel('Fecha de nacimiento').fill('2010-06-01');
    await form().getByLabel('Lugar de nacimiento').fill('Tunja, Boyacá');
    await form().getByLabel(/Nombre de la madre/).fill('Elena Rojas');
    await guardar();
    await page.getByRole('heading', { name: 'Fichas por sacramento' }).waitFor();

    // Bautismo ya recibido, con su registro y su padrino.
    await page.getByRole('link', { name: /ficha de Bautismo/ }).click();
    await form().getByLabel('Ya recibió este sacramento').check();
    await form().getByLabel('Fecha en que lo recibió').fill('2011-01-15');
    await form().getByLabel('Parroquia', { exact: true }).fill('San Francisco');
    await form().getByLabel('Libro').fill('12');
    await form().getByLabel('Folio').fill('34');
    await form().getByLabel('Número').fill('56');
    await form().getByRole('group', { name: 'Padrino' }).getByLabel('Nombre completo').fill('Pedro Rojas');
    await shot('ficha-formulario');
    await guardar();
    await page.getByText('Libro 12, folio 34, n.º 56').waitFor();

    // Prepara dos sacramentos: solo se ofrecen los grupos del mayor.
    await page.getByRole('link', { name: 'Inscribir' }).click();
    await form().getByText('(ya lo recibió)').waitFor();
    await form().getByLabel('Primera Comunión').check();
    await form().getByLabel(/^Grupo/).locator('option', { hasText: 'Grupo A' }).waitFor({ state: 'attached' });
    await form().getByLabel('Confirmación').check();
    if (await form().getByLabel(/^Grupo/).locator('option', { hasText: 'Grupo A' }).count()) throw new Error('ofrece un grupo del sacramento menor');
    await form().getByLabel(/^Grupo/).selectOption({ label: 'Confirmación · Grupo C' });
    await shot('inscripcion-varios');
    await guardar('Inscribir');
    const otros = page.getByRole('navigation', { name: 'Sacramentos que prepara' });
    await otros.getByRole('link', { name: 'Primera Comunión' }).click();
    await page.getByRole('heading', { name: 'Primera Comunión' }).or(page.locator('[aria-current=page]', { hasText: 'Primera Comunión' })).first().waitFor();

    // Documentos: fecha de expedición y no aplica.
    await page.getByText('Partida de bautismo').click();
    await page.getByLabel('Expedido el').waitFor();
    await page.getByLabel('Expedido el').fill('2026-02-01');
    await page.getByLabel('Expedido el').blur();
    await page.getByRole('button', { name: 'No aplica a este alumno' }).click();
    await page.getByRole('button', { name: 'Sí se le pide' }).waitFor();
    await shot('documentos-varios');

    // Descuento con su anotación.
    await page.getByRole('button', { name: 'Estado de cuenta' }).click();
    await abrir('Dar descuento');
    await form().getByLabel(/^Descuento/).fill('20');
    await form().getByText('Paga $ 80,00').waitFor();
    await form().getByLabel(/^Anotación/).fill('Recibe dos sacramentos');
    await shot('descuento-formulario');
    await guardar();
    await page.getByText('Descuento de $ 20,00:').waitFor();
    await shot('descuento');

    await ir('Alumnos');
    await page.getByRole('link', { name: 'Rojas, Juan' }).click();
    await page.getByText('Se prepara en 2027').nth(1).waitFor();
    await shot('fichas');
    await page.setViewportSize({ width: 390, height: 844 });
    await shot('movil-fichas');
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error('la ficha se desborda en el celular');
    await page.setViewportSize({ width: 1366, height: 900 });
    await ir('Estado de apto');
    await page.getByRole('row').filter({ hasText: 'Rojas, Juan' }).first().waitFor();
    if (await page.getByRole('row').filter({ hasText: 'Rojas, Juan' }).count() !== 2) throw new Error('debe haber un resultado por sacramento');
    await shot('aptitud-varios');
  });
  await paso('detalle del grupo', async () => {
    const pestana = (nombre) => page.locator('.pestanas').getByRole('button', { name: nombre }).click();
    await ir('Grupos');
    await page.getByRole('row').filter({ hasText: 'Grupo A' }).getByRole('cell', { name: 'Sábado 09:00' }).click();
    await page.getByRole('heading', { name: 'Primera Comunión · Grupo A' }).waitFor();
    await page.getByText('Marta Ruiz').waitFor();
    await shot('grupo-resumen');
    await page.locator('.requisitos a').filter({ hasText: 'Pagos' }).click();
    await page.getByRole('row').filter({ hasText: 'Luis' }).getByText('Vencido').waitFor();
    await page.getByRole('row').filter({ hasText: 'Ana' }).getByText('Al día').waitFor();
    await shot('grupo-pagos');
    await pestana('Alumnos (2)');
    await page.getByRole('link', { name: 'Pérez Gómez, Ana' }).click();
    await page.getByRole('button', { name: 'Volver' }).click();
    await page.getByRole('link', { name: 'Pérez Gómez, Ana' }).waitFor();
    await pestana('Asistencia');
    await page.getByText('Todavía no hay sesiones').waitFor();
    await pestana('Catequistas (1)');
    await page.getByRole('cell', { name: 'Titular' }).waitFor();

    // Juan prepara dos sacramentos: es un alumno con dos cuentas.
    await ir('Grupos');
    await page.getByRole('link', { name: 'Grupo C', exact: true }).click();
    await page.getByRole('button', { name: 'Alumnos (1)' }).waitFor();
    await pestana('Pagos');
    await page.getByRole('row').filter({ hasText: 'Rojas, Juan' }).nth(1).waitFor();
  });
  await paso('pagos por grupo', async () => {
    const vista = (nombre) => page.getByRole('navigation', { name: 'Ver los pagos' }).getByRole('link', { name: nombre }).click();
    const fila = (texto) => page.getByRole('row').filter({ hasText: texto });
    await ir('Pagos');
    await vista('Por grupo');
    // Grupo A: Ana pagó 60 y Luis 10 de 60. Grupo C: Juan debe 80 después del descuento.
    await fila('Grupo A').getByText('$ 50,00', { exact: true }).waitFor();
    await fila('Grupo A').getByText('2 alumnos').waitFor();
    await fila('Grupo C').getByText('1 alumno', { exact: false }).waitFor();
    await page.locator('.principal-cifra').getByText('$ 130,00').waitFor();
    await shot('pagos-por-grupo');
    await fila('Grupo A').getByRole('cell').nth(1).click();
    await page.getByRole('heading', { name: 'Primera Comunión · Grupo A' }).waitFor();
    if (await fila('Rojas, Juan').count()) throw new Error('sale un alumno de otro grupo');
    await shot('pagos-de-un-grupo');
    await page.setViewportSize({ width: 390, height: 844 });
    await shot('movil-pagos-de-un-grupo');
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error('los pagos del grupo se salen en el celular');
    await page.setViewportSize({ width: 1366, height: 900 });

    // Ver cuotas abre la caja con la lista de ese grupo; Atrás vuelve al grupo.
    await fila('Luis').getByRole('link', { name: /Ver cuotas/ }).click();
    await page.getByText('Precio especial de la familia').waitFor();
    await page.locator('.lista-sesiones').getByText('Pérez Gómez, Ana').waitFor();
    if (await page.locator('.lista-sesiones li').count() !== 2) throw new Error('la caja no quedó filtrada por el grupo');
    await page.goBack();
    await page.getByRole('heading', { name: 'Primera Comunión · Grupo A' }).waitFor();
    await vista('Por alumno');
    await page.locator('.lista-sesiones li').nth(1).waitFor();
    await page.locator('.panel-sesiones select').nth(1).selectOption({ label: 'Confirmación · Grupo C' });
    await page.locator('.lista-sesiones').getByText('Rojas, Juan').nth(1).waitFor();
    await vista('Por grupo');
    await page.getByRole('heading', { name: 'Confirmación · Grupo C' }).waitFor();
    await page.getByRole('link', { name: 'Todos los grupos' }).click();
    await page.getByRole('heading', { name: 'Pagos por grupo' }).waitFor();
  });
  await paso('detalle del catequista', async () => {
    await ir('Catequistas');
    await page.getByRole('row').filter({ hasText: 'Marta Ruiz' }).getByText('Activo').click();
    await page.getByRole('heading', { name: 'Marta Ruiz' }).waitFor();
    await page.locator('.datos div').filter({ hasText: 'Alumnos' }).first().getByText('2', { exact: true }).waitFor();
    await page.locator('.datos div').filter({ hasText: 'Usuario del sistema' }).getByText('marta').waitFor();
    await page.getByRole('row').filter({ hasText: 'Grupo A' }).getByText('Titular').waitFor();
    await abrir('Editar datos');
    await form().getByLabel('Teléfono').fill('300 111 2233');
    await guardar();
    await page.getByRole('link', { name: '300 111 2233' }).waitFor();
    await shot('catequista-detalle');
    await page.setViewportSize({ width: 390, height: 844 });
    await shot('movil-catequista-detalle');
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error('el detalle del catequista se sale en el celular');
    await page.setViewportSize({ width: 1366, height: 900 });
    await abrir('Grupo A');
    await page.getByRole('heading', { name: 'Primera Comunión · Grupo A' }).waitFor();
    await page.getByRole('button', { name: 'Volver' }).click();
    await page.getByRole('heading', { name: 'Marta Ruiz' }).waitFor();
  });
  await paso('resumen del periodo', async () => {
    await ir('Periodos');
    await page.getByRole('row').filter({ hasText: '2027' }).getByRole('cell', { name: '3 faltas' }).click();
    await page.getByRole('heading', { name: 'Periodo 2027' }).waitFor();
    // Ana, Luis y Juan, que prepara dos sacramentos; Sofía se retiró y no cuenta.
    const dato = (nombre) => page.locator('.datos div').filter({ has: page.getByText(nombre, { exact: true }) }).locator('dd');
    if (await dato('Alumnos').innerText() !== '3') throw new Error('alumnos: ' + await dato('Alumnos').innerText());
    if (await dato('Inscripciones').innerText() !== '4') throw new Error('inscripciones: ' + await dato('Inscripciones').innerText());
    // Cobros: 60 de Ana, 60 de Luis y 80 de Juan. Pagado: los 60 de Ana y 10 de Luis.
    await page.locator('.resumen').getByText('$ 70,00').waitFor();
    await page.locator('.resumen').getByText('$ 200,00').waitFor();
    await page.locator('.resumen').getByText('$ 130,00').first().waitFor();
    await shot('periodo-resumen');
    await page.setViewportSize({ width: 390, height: 844 });
    await shot('movil-periodo-resumen');
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error('el resumen del periodo se sale en el celular');
    await page.setViewportSize({ width: 1366, height: 900 });
    await page.getByRole('link', { name: 'Grupo A', exact: true }).click();
    await page.getByRole('heading', { name: 'Primera Comunión · Grupo A' }).waitFor();
    await page.getByRole('button', { name: 'Volver' }).click();
    await page.getByRole('heading', { name: 'Periodo 2027' }).waitFor();
  });
  await paso('inicio coordinador', async () => {
    await ir('Inicio');
    await page.getByText('Inscritos vigentes').waitFor();
    await shot('inicio');
    // En el celular el coordinador usa el menú desplegable.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'Menú' }).click();
    await ir('Pagos');
    await page.getByRole('heading', { name: 'Pagos' }).waitFor();
    await page.setViewportSize({ width: 1366, height: 900 });
    await page.getByRole('button', { name: 'Salir' }).click();
  });
  await paso('secretaria', async () => {
    await page.goto(URL + '/usuarios');
    await page.getByLabel('Usuario').fill('coordinador');
    await page.getByLabel('Clave').fill('catequesis2027');
    await page.getByRole('button', { name: 'Ingresar' }).click();
    await abrir('Nuevo usuario');
    await form().getByLabel('Nombre completo').fill('Rosa Secretaria');
    await form().getByLabel('Usuario').fill('rosa');
    await form().getByLabel(/^Clave/).fill('rosa12345');
    await guardar();
    await page.getByRole('button', { name: 'Salir' }).click();
    await page.getByLabel('Usuario').fill('rosa');
    await page.getByLabel('Clave').fill('rosa12345');
    await page.getByRole('button', { name: 'Ingresar' }).click();
    await page.getByText('Inscritos vigentes').waitFor();
    const menu = await page.locator('.lateral a').allTextContents();
    if (menu.includes('Periodos') || menu.includes('Asistencia')) throw new Error('menú de secretaría incorrecto: ' + menu);
    await ir('Pagos');
    await page.getByRole('link', { name: 'Por grupo' }).click();
    await page.getByRole('row').filter({ hasText: 'Grupo A' }).waitFor();
    await ir('Familias');
    await page.getByRole('row', { name: /Pérez Gómez/ }).click();
    if (await page.getByRole('link', { name: 'Asignar precio especial' }).count()) throw new Error('secretaría puede asignar precio especial');
    await page.goto(URL + '/periodos');
    await page.getByText('Inscritos vigentes').waitFor();
    await page.getByRole('button', { name: 'Salir' }).click();
    console.log('     menú secretaría:', menu.join(', '));
  });
  await paso('catequista: asistencia con 3 faltas', async () => {
    await page.getByLabel('Usuario').fill('marta');
    await page.getByLabel('Clave').fill('marta12345');
    await page.getByRole('button', { name: 'Ingresar' }).click();
    await page.getByText('Primera Comunión · Grupo A').waitFor();
    if (await page.locator('.lateral').getByRole('link', { name: 'Alumnos' }).count()) throw new Error('catequista ve Alumnos');
    await page.getByRole('link', { name: 'Tomar asistencia' }).click();
    for (const f of ['2026-04-04', '2026-04-11', '2026-04-18']) {
      await abrir('Otra fecha');
      await form().getByLabel('Fecha').fill(f);
      await form().getByLabel('Tema').fill('Tema ' + f);
      await guardar('Crear');
      await page.getByText('Clase · Tema ' + f).waitFor();
      const filas = page.locator('.toma-lista li');
      await filas.first().waitFor();
      await filas.filter({ hasText: 'Luis' }).getByRole('button', { name: 'Falta', exact: true }).click();
      await page.getByRole('button', { name: 'Marcar el resto presentes' }).click();
      await page.getByRole('button', { name: /Guardar lista/ }).click();
      await page.getByText('Lista guardada').waitFor();
    }
    const deLuis = page.locator('.toma-lista li').filter({ hasText: 'Luis' });
    await deLuis.getByText('3 faltas').waitFor();
    await deLuis.getByText('Alerta').waitFor();
    if (await page.locator('.lista-sesiones').getByText('Completa').count() !== 3) throw new Error('las tres listas deben salir completas');
    await shot('asistencia');
  });
  await paso('catequista: lista de hoy, quitar una marca, corregir y borrar', async () => {
    const sesiones = page.locator('.lista-sesiones button');
    const deLuis = page.locator('.toma-lista li').filter({ hasText: 'Luis' });
    const falta = deLuis.getByRole('button', { name: 'Falta', exact: true });
    await page.getByRole('button', { name: 'Tomar lista de hoy' }).click();
    await sesiones.filter({ hasText: 'Hoy' }).getByText('Sin lista').waitFor();
    if (await page.getByRole('button', { name: 'Tomar lista de hoy' }).count()) throw new Error('la lista de hoy ya está abierta');

    // La cuenta de faltas cambia al marcar; tocar otra vez quita la marca, también una ya guardada.
    await falta.click();
    await deLuis.getByText('4 faltas').waitFor();
    await page.getByRole('button', { name: 'Guardar lista (1)' }).click();
    await sesiones.filter({ hasText: 'Hoy' }).getByText('Falta 1').waitFor();
    await falta.click();
    await deLuis.getByText('3 faltas').waitFor();
    await page.getByRole('button', { name: 'Guardar lista (1)' }).click();
    await sesiones.filter({ hasText: 'Hoy' }).getByText('Sin lista').waitFor();
    if (await falta.getAttribute('aria-pressed') !== 'false') throw new Error('no se quitó la marca');

    // Se creó con la fecha equivocada: se corrige y después se borra.
    await page.getByRole('link', { name: 'Editar sesión' }).click();
    await form().getByLabel('Fecha').fill('2026-04-25');
    await form().getByLabel('Tipo').selectOption('RETIRO');
    await guardar();
    await page.getByRole('heading', { name: /25 de abril/ }).waitFor();
    await page.getByRole('button', { name: 'Tomar lista de hoy' }).waitFor();
    await page.getByRole('button', { name: 'Borrar sesión' }).click();
    await page.getByText('Clase · Tema 2026-04-18').waitFor();
    if (await sesiones.count() !== 3) throw new Error('la sesión no se borró');
  });
  await paso('catequista: aptitud de su grupo', async () => {
    await page.locator('.lateral').getByRole('link', { name: 'Estado de apto' }).click();
    await page.getByRole('row').filter({ hasText: 'Luis' }).getByText('Alerta').waitFor();
    await shot('aptitud-catequista');
  });
  await paso('catequista: detalle de su grupo', async () => {
    // Con un solo grupo, el menú lo abre directamente.
    await ir('Mi grupo');
    await page.getByRole('heading', { name: 'Primera Comunión · Grupo A' }).waitFor();
    await page.locator('.lateral [aria-current=page]', { hasText: 'Mi grupo' }).waitFor();
    if (await page.title() !== 'Mi grupo · Catequesis') throw new Error('título: ' + await page.title());
    await shot('mi-grupo');
    await page.getByRole('button', { name: 'Asistencia' }).click();
    const luis = page.getByRole('row').filter({ hasText: 'Luis' });
    await luis.getByText('0 %').waitFor();
    if (await luis.getByText('F', { exact: true }).count() !== 3) throw new Error('no salen las tres faltas');
    if (await page.getByRole('button', { name: 'Pagos' }).count()) throw new Error('la catequista ve los pagos');
    await shot('grupo-asistencia');
    await page.setViewportSize({ width: 390, height: 844 });
    for (const p of ['Asistencia', /Alumnos/, 'Resumen']) {
      await page.locator('.pestanas').getByRole('button', { name: p }).click();
      await shot('movil-grupo-' + String(p).replace(/\W/g, ''));
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error('el grupo se desborda en el celular');
    }
    await page.setViewportSize({ width: 1366, height: 900 });
    // La fecha abre la lista de esa sesión, no la más reciente.
    await page.locator('.pestanas').getByRole('button', { name: 'Asistencia' }).click();
    await page.getByRole('link', { name: 'Abrir la lista del 04/04/2026' }).click();
    await page.getByText('Clase · Tema 2026-04-04').waitFor();
  });
  await paso('cambios sin guardar', async () => {
    await ir('Asistencia');
    const deLuis = page.locator('.toma-lista li').filter({ hasText: 'Luis' });
    await deLuis.getByRole('button', { name: 'Justificada', exact: true }).click();
    let preguntas = 0;
    page.removeAllListeners('dialog');
    const rechazar = (d) => { preguntas++; d.dismiss(); };
    page.on('dialog', rechazar);
    await ir('Inicio');
    await page.waitForTimeout(300);
    if (preguntas !== 1 || !page.url().includes('/asistencia')) throw new Error('salió sin confirmar: ' + preguntas + ' ' + page.url());
    await page.locator('.lista-sesiones button').nth(1).click();
    if (preguntas !== 2) throw new Error('cambió de sesión sin confirmar');
    if (await deLuis.getByRole('button', { name: 'Justificada', exact: true }).getAttribute('aria-pressed') !== 'true') throw new Error('se perdió la marca');
    page.off('dialog', rechazar);
    page.on('dialog', (d) => d.accept());
    await ir('Inicio');
    await page.getByText('Primera Comunión · Grupo A').waitFor();
  });
  await paso('formularios: volver, descartar y abrir por su dirección', async () => {
    await page.getByRole('button', { name: 'Salir' }).click();
    await page.getByLabel('Usuario').fill('coordinador');
    await page.getByLabel('Clave').fill('catequesis2027');
    await page.getByRole('button', { name: 'Ingresar' }).click();
    await page.getByText('Inscritos vigentes').waitFor();
    if (await page.getByRole('dialog').count()) throw new Error('queda un modal');

    // Cancelar conserva los filtros de la lista.
    await ir('Inscripciones');
    await page.getByPlaceholder('Buscar alumno…').pressSequentially('Pérez');
    await page.locator('main select').first().selectOption({ label: 'Primera Comunión' });
    await abrir('Nueva inscripción');
    await form().getByRole('button', { name: 'Cancelar' }).click();
    await page.getByText('2 inscripciones').waitFor();
    if (await page.getByPlaceholder('Buscar alumno…').inputValue() !== 'Pérez') throw new Error('se perdió la búsqueda');

    // Con algo escrito, pregunta antes de salir.
    page.removeAllListeners('dialog');
    let preguntas = 0;
    const rechazar = (d) => { preguntas++; d.dismiss(); };
    page.on('dialog', rechazar);
    await ir('Alumnos');
    await abrir('Nuevo alumno');
    await form().getByLabel('Nombres').fill('Prueba');
    await form().getByRole('button', { name: 'Cancelar' }).click();
    await page.waitForTimeout(300);
    await page.goBack();
    await page.waitForTimeout(300);
    if (preguntas !== 2 || await form().getByLabel('Nombres').inputValue() !== 'Prueba') throw new Error('salió sin confirmar: ' + preguntas);
    page.off('dialog', rechazar);
    page.on('dialog', (d) => d.accept());
    await form().getByRole('button', { name: 'Cancelar' }).click();
    await page.getByRole('heading', { name: 'Alumnos' }).waitFor();

    // Editar desde la ficha y volver a ella; Atrás no regresa al formulario ya guardado.
    await page.getByRole('link', { name: 'Pérez Gómez, Ana' }).click();
    await abrir('Editar datos');
    await form().getByLabel('Colegio').fill('San José');
    await guardar();
    await page.getByText('San José').waitFor();
    await page.goBack();
    await page.getByRole('heading', { name: 'Alumnos' }).waitFor();

    // La dirección del formulario se puede abrir directamente.
    await page.goto(URL + '/periodos/1/editar');
    if (await form().getByLabel('Nombre').inputValue() !== '2027') throw new Error('no cargó el periodo');
    await guardar();
    await page.getByRole('heading', { name: 'Periodos' }).waitFor();
    await page.goto(URL + '/grupos/999/editar');
    await page.getByRole('alert').waitFor();
    await page.getByRole('button', { name: 'Salir' }).click();
    await page.getByLabel('Usuario').fill('marta');
    await page.getByLabel('Clave').fill('marta12345');
    await page.getByRole('button', { name: 'Ingresar' }).click();
    await page.getByText('Primera Comunión · Grupo A').waitFor();
  });
  await paso('movil asistencia', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    // El catequista navega con la barra inferior.
    await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Asistencia' }).click();
    await page.locator('.toma-lista li').first().waitFor();
    await shot('movil-asistencia');
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error('la asistencia se desborda en el celular');
  });
  await paso('catequista con varios grupos: los elige en una lista de solo consulta', async () => {
    const api = async (ruta, token, data) => {
      const r = await page.request.post(URL + '/api' + ruta, { data, headers: token ? { Authorization: 'Bearer ' + token } : {} });
      if (!r.ok()) throw new Error(ruta + ' ' + r.status());
      return r.json();
    };
    const { token } = await api('/auth/login', null, { usuario: 'coordinador', clave: 'catequesis2027' });
    const lista = async (ruta) => (await page.request.get(URL + '/api' + ruta, { headers: { Authorization: 'Bearer ' + token } })).json();
    const grupoC = (await lista('/grupos?periodoId=1')).find((g) => g.nombre === 'Grupo C');
    const marta = (await lista('/catequistas')).find((c) => c.nombres === 'Marta Ruiz');
    await api(`/grupos/${grupoC.id}/catequistas`, token, { catequistaId: marta.id, rol: 'AUXILIAR' });
    await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Mi grupo' }).click();
    await page.getByRole('heading', { name: 'Mis grupos' }).waitFor();
    if (await page.locator('main').getByRole('link', { name: /Editar|Asignar|Nuevo/ }).count()) throw new Error('la catequista puede modificar grupos');
    await shot('movil-mis-grupos');
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error('los grupos se desbordan en el celular');
    await page.getByRole('link', { name: 'Grupo C' }).click();
    await page.getByRole('heading', { name: 'Confirmación · Grupo C' }).waitFor();
  });
  } catch (e) { fallo = true; }
  // Errores de consola esperados: el 401 de la clave incorrecta y el 404 del grupo que no existe.
  const inesperados = errores.filter((e) => !/ 40[14] /.test(e));
  console.log('ERRORES JS:', inesperados.length ? inesperados.join('\n') : 'ninguno');
  await browser.close();
  if (fallo || inesperados.length) process.exit(1);
})();
