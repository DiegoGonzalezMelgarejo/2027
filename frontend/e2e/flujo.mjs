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
  const dlg = () => page.getByRole('dialog');
  const shot = (n) => page.screenshot({ path: `${CAPTURAS}/${n}.png`, fullPage: true });
  const paso = async (nombre, fn) => { try { await fn(); console.log('OK  ', nombre); } catch (e) { console.log('FALLA', nombre, e.message.split('\n')[0]); await shot('falla-' + nombre.replace(/\W+/g, '_')); throw e; } };
  const guardar = async (texto = 'Guardar') => { await dlg().getByRole('button', { name: texto, exact: true }).click(); await dlg().waitFor({ state: 'detached', timeout: 5000 }); };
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
    await page.getByRole('button', { name: 'Nuevo periodo' }).click();
    await dlg().getByLabel('Nombre').fill('2027');
    await dlg().getByLabel('Fecha de inicio').fill('2026-03-01');
    await dlg().getByLabel('Fecha de fin').fill('2027-12-15');
    await guardar();
    await page.getByRole('button', { name: 'Abrir' }).click();
    await page.getByRole('button', { name: 'Cerrar', exact: true }).waitFor();
  });
  await paso('sacramentos (ya vienen en el script SQL)', async () => {
    await ir('Sacramentos');
    await page.getByRole('cell', { name: 'Primera Comunión' }).waitFor();
    await page.getByRole('row').filter({ hasText: 'Primera Comunión' }).getByRole('button', { name: 'Editar' }).click();
    await dlg().getByLabel(/Edad mínima/).fill('8');
    await guardar();
  });
  await paso('requisitos', async () => {
    await ir('Requisitos');
    for (const n of ['Carta del párroco']) {
      await page.getByRole('button', { name: 'Nuevo documento' }).click();
      await dlg().getByLabel('Nombre').fill(n);
      await guardar();
    }
    await page.locator('select').filter({ hasText: 'Elija un sacramento' }).selectOption({ label: 'Primera Comunión' });
    await page.getByRole('button', { name: 'Agregar requisito' }).click();
    await dlg().getByLabel('Documento').selectOption({ label: 'Partida de bautismo' });
    await guardar('Agregar');
    await page.getByRole('button', { name: 'Agregar requisito' }).click();
    await dlg().getByLabel('Documento').selectOption({ label: 'Carta del párroco' });
    await dlg().getByText('Obligatorio para ser apto').click();
    await guardar('Agregar');
    await page.getByRole('cell', { name: 'Carta del párroco' }).first().waitFor();
    await shot('requisitos');
  });
  await paso('concepto en cuotas', async () => {
    await ir('Conceptos de pago');
    await page.getByRole('button', { name: 'Nuevo concepto' }).click();
    await dlg().getByLabel('Sacramento').selectOption({ label: 'Primera Comunión' });
    await dlg().getByLabel('Nombre').fill('Inscripción');
    await dlg().getByLabel('Monto total por alumno').fill('100');
    await dlg().getByLabel('Número de cuotas').fill('3');
    await dlg().getByLabel(/Primer vencimiento/).fill('2026-01-31');
    await dlg().getByText('$ 33,34').waitFor();
    await guardar();
    await page.getByText('en 3 cuotas').waitFor();
  });
  await paso('catequista y usuario', async () => {
    await ir('Catequistas');
    await page.getByRole('button', { name: 'Nuevo catequista' }).click();
    await dlg().getByLabel('Nombres completos').fill('Marta Ruiz');
    await guardar();
    await ir('Usuarios');
    await page.getByRole('button', { name: 'Nuevo usuario' }).click();
    await dlg().getByLabel('Rol').selectOption('CATEQUISTA');
    await dlg().getByLabel('Catequista', { exact: true }).selectOption({ label: 'Marta Ruiz' });
    await dlg().getByLabel('Usuario').fill('marta');
    await dlg().getByLabel(/^Clave/).fill('marta12345');
    await guardar();
    await page.getByRole('cell', { name: 'marta', exact: true }).waitFor();
  });
  await paso('grupo', async () => {
    await ir('Grupos');
    await page.getByRole('button', { name: 'Nuevo grupo' }).click();
    await dlg().getByLabel('Sacramento').selectOption({ label: 'Primera Comunión' });
    await dlg().getByLabel('Nombre').fill('Grupo A');
    await dlg().getByLabel('Día').selectOption('Sábado');
    await dlg().getByLabel('Hora').fill('09:00');
    await guardar();
    await page.getByRole('button', { name: 'Asignar catequista' }).click();
    await dlg().getByLabel('Catequista').selectOption({ label: 'Marta Ruiz' });
    await guardar('Asignar');
    await page.getByText('Marta Ruiz').waitFor();
  });
  await paso('familia, alumnos y precio especial', async () => {
    await ir('Familias');
    await page.getByRole('button', { name: 'Nueva familia' }).click();
    await dlg().getByLabel('Nombre de la familia').fill('Pérez Gómez');
    await guardar();
    await page.getByRole('heading', { name: 'Familia Pérez Gómez' }).waitFor();
    for (const [n, f] of [['Ana', '2017-05-10'], ['Luis', '2019-02-01']]) {
      await page.getByRole('button', { name: 'Agregar alumno' }).click();
      await dlg().getByLabel('Nombres').fill(n);
      await dlg().getByLabel('Fecha de nacimiento').fill(f);
      await guardar();
    }
    await page.getByRole('link', { name: 'Pérez Gómez, Luis' }).waitFor();
    await page.getByRole('button', { name: 'Agregar', exact: true }).click();
    await dlg().getByLabel('Nombres').fill('Carmen Gómez');
    await dlg().getByLabel('Parentesco').fill('Madre');
    await guardar();
    await page.getByRole('button', { name: 'Asignar precio especial' }).click();
    await dlg().getByLabel('Concepto de pago').selectOption({ index: 1 });
    await dlg().getByLabel(/Monto por alumno/).fill('60');
    await dlg().getByLabel('Motivo').fill('Dos hermanos');
    await guardar('Asignar');
    await page.getByText('$ 60,00').waitFor();
    await shot('familia');
  });
  await paso('inscripciones', async () => {
    for (const n of ['Ana', 'Luis']) {
      await ir('Inscripciones');
      await page.getByRole('button', { name: 'Nueva inscripción' }).click();
      await dlg().getByPlaceholder('Nombre, apellido o documento').fill(n);
      await dlg().getByRole('button', { name: 'Buscar' }).click();
      await dlg().getByRole('button', { name: `Pérez Gómez, ${n}` }).click();
      await dlg().getByLabel('Sacramento').selectOption({ label: 'Primera Comunión' });
      await dlg().getByLabel(/^Grupo/).selectOption({ label: 'Primera Comunión · Grupo A' });
      await guardar('Inscribir');
      await page.getByRole('button', { name: 'Documentos' }).waitFor();
    }
    await ir('Alumnos');
    await page.getByRole('button', { name: 'Nuevo alumno' }).click();
    await dlg().getByLabel('Nombres').fill('Sofía');
    await dlg().getByLabel('Apellidos').fill('Mora');
    await dlg().getByLabel('Fecha de nacimiento').fill('2022-06-01');
    await guardar();
    await page.getByRole('link', { name: 'Inscribir' }).click();
    await dlg().getByLabel('Sacramento').selectOption({ label: 'Primera Comunión' });
    await guardar('Inscribir');
    await page.getByText(/edad mínima para Primera Comunión es 8/).waitFor();
    await shot('aviso-edad');
    await page.getByRole('button', { name: 'Retirar' }).click();
    await dlg().getByLabel('Motivo').fill('No tiene la edad');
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
    await page.getByRole('button', { name: 'Registrar pago' }).first().click();
    await dlg().getByLabel('Monto').fill('10');
    await dlg().getByLabel('Número de recibo').fill('R-001');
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
      await page.getByRole('button', { name: 'Registrar pago' }).first().click();
      await guardar('Registrar pago');
      await page.getByText(/Pago registrado/).waitFor();
    }
    await page.getByText('Al día').first().waitFor();
    await shot('pagos');
  });
  await paso('trabajos y notas (coordinador)', async () => {
    await ir('Trabajos y notas');
    await page.getByRole('button', { name: 'Nuevo trabajo' }).click();
    await dlg().getByLabel('Título').fill('Oración del Padre Nuestro');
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
    await filaLuis.getByRole('button', { name: 'Cambiar' }).click();
    await dlg().getByText('Declarar APTO').click();
    await dlg().getByLabel('Motivo').fill('Decisión del párroco');
    await guardar();
    await filaLuis.getByText('(manual)').waitFor();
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
    await page.getByRole('button', { name: 'Nuevo usuario' }).click();
    await dlg().getByLabel('Nombre completo').fill('Rosa Secretaria');
    await dlg().getByLabel('Usuario').fill('rosa');
    await dlg().getByLabel(/^Clave/).fill('rosa12345');
    await guardar();
    await page.getByRole('button', { name: 'Salir' }).click();
    await page.getByLabel('Usuario').fill('rosa');
    await page.getByLabel('Clave').fill('rosa12345');
    await page.getByRole('button', { name: 'Ingresar' }).click();
    await page.getByText('Inscritos vigentes').waitFor();
    const menu = await page.locator('.lateral a').allTextContents();
    if (menu.includes('Periodos') || menu.includes('Asistencia')) throw new Error('menú de secretaría incorrecto: ' + menu);
    await ir('Familias');
    await page.getByRole('row', { name: /Pérez Gómez/ }).click();
    if (await page.getByRole('button', { name: 'Asignar precio especial' }).count()) throw new Error('secretaría puede asignar precio especial');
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
      await page.getByRole('button', { name: 'Nueva', exact: true }).click();
      await dlg().getByLabel('Fecha').fill(f);
      await dlg().getByLabel('Tema').fill('Tema ' + f);
      await guardar('Crear');
      await page.getByRole('heading', { name: new RegExp('Tema ' + f) }).waitFor();
      const filas = page.locator('.toma-lista li');
      await filas.first().waitFor();
      await filas.filter({ hasText: 'Luis' }).getByRole('button', { name: 'F', exact: true }).click();
      await page.getByRole('button', { name: 'Marcar el resto presentes' }).click();
      await page.getByRole('button', { name: /Guardar lista/ }).click();
      await page.getByText('Lista guardada').waitFor();
    }
    await page.getByText(/Alerta de faltas/).first().waitFor();
    await shot('asistencia');
  });
  await paso('catequista: aptitud de su grupo', async () => {
    await page.locator('.lateral').getByRole('link', { name: 'Estado de apto' }).click();
    await page.getByRole('row').filter({ hasText: 'Luis' }).getByText('Alerta').waitFor();
    await shot('aptitud-catequista');
  });
  await paso('cambios sin guardar', async () => {
    await ir('Asistencia');
    const deLuis = page.locator('.toma-lista li').filter({ hasText: 'Luis' });
    await deLuis.getByRole('button', { name: 'J', exact: true }).click();
    let preguntas = 0;
    page.removeAllListeners('dialog');
    const rechazar = (d) => { preguntas++; d.dismiss(); };
    page.on('dialog', rechazar);
    await ir('Inicio');
    await page.waitForTimeout(300);
    if (preguntas !== 1 || !page.url().includes('/asistencia')) throw new Error('salió sin confirmar: ' + preguntas + ' ' + page.url());
    await page.locator('.lista-sesiones button').nth(1).click();
    if (preguntas !== 2) throw new Error('cambió de sesión sin confirmar');
    if (await deLuis.getByRole('button', { name: 'J', exact: true }).getAttribute('aria-pressed') !== 'true') throw new Error('se perdió la marca');
    page.off('dialog', rechazar);
    page.on('dialog', (d) => d.accept());
    await ir('Inicio');
    await page.getByText('Primera Comunión · Grupo A').waitFor();
  });
  await paso('movil asistencia', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    // El catequista navega con la barra inferior.
    await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Asistencia' }).click();
    await page.locator('.toma-lista li').first().waitFor();
    await shot('movil-asistencia');
  });
  } catch (e) { fallo = true; }
  // El único error de consola esperado es el 401 del intento con clave incorrecta.
  const inesperados = errores.filter((e) => !e.includes('401'));
  console.log('ERRORES JS:', inesperados.length ? inesperados.join('\n') : 'ninguno');
  await browser.close();
  if (fallo || inesperados.length) process.exit(1);
})();
