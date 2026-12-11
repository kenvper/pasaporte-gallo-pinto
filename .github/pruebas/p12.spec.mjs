// Pruebas del Pasaporte Gallo Pinto (Práctica 12): una o más por criterio de la rúbrica.
// JSONPlaceholder se simula con page.route (éxito, error y demora), y el reloj se fija en el
// viernes 11 de diciembre de 2026 para que la regla «la fecha no puede ser futura» sea reproducible.
import { test, expect } from '@playwright/test';
import { ANCHOS, leer, sinComentarios, sinScrollHorizontal, vigilarErrores } from './comunes.mjs';

const API = 'https://jsonplaceholder.typicode.com/users';
const USUARIOS = ['Leanne Graham', 'Ervin Howell', 'Clementine Bauch'].map((name, i) => ({ id: i + 1, name, username: `u${i}` }));
const PROVINCIAS = ['San José', 'Alajuela', 'Cartago', 'Heredia', 'Guanacaste', 'Puntarenas', 'Limón'];

/** Simula JSONPlaceholder. */
async function simularApi(page, modo = 'ok') {
  await page.route(API, (ruta) => {
    if (modo === 'offline') {
      return ruta.abort('internetdisconnected');
    }
    if (modo === '500') {
      return ruta.fulfill({ status: 500, body: 'error' });
    }
    return ruta.fulfill({ contentType: 'application/json', body: JSON.stringify(USUARIOS) });
  });
}

/** Registra una visita válida desde el formulario. */
async function registrar(page, { soda = 'Soda Doña Ana', provincia = 'Alajuela', plato = 'Casado con pescado', estrellas = 4, fecha = '2026-12-05', compa = 'Fui solo', volveria = true } = {}) {
  await page.getByLabel('Nombre de la soda').fill(soda);
  await page.getByLabel('Provincia', { exact: true }).selectOption(provincia);
  await page.getByLabel('Plato que pidió').fill(plato);
  await page.locator(`label[for="calificacion-${estrellas}"]`).click();
  await page.getByLabel('Fecha de la visita').fill(fecha);
  await page.getByLabel('Compa de viaje').selectOption(compa);
  await page.getByLabel('¿Volvería?').setChecked(volveria);
  await page.getByRole('button', { name: 'Sellar en el pasaporte' }).click();
}

const tarjetas = (page) => page.locator('#visitas > .visita');
const tarjeta = (page, soda) => tarjetas(page).filter({ has: page.getByRole('heading', { name: soda, exact: true }) });

let errores;
test.beforeEach(async ({ page }) => {
  errores = vigilarErrores(page);
  await page.clock.setFixedTime(new Date('2026-12-11T10:00:00-06:00'));
});
test.afterEach(() => {
  expect(errores.filter((e) => !e.includes('Failed to load resource')), 'sin errores en la consola').toEqual([]);
});

// ─── Organización del proyecto ───

test('estructura exacta y scripts con defer en el orden storage, api, ui, app', async () => {
  const html = await leer('index.html');
  const scripts = [...html.matchAll(/<script src="([^"]+)" defer><\/script>/g)].map((m) => m[1]);
  expect(scripts).toEqual(['js/storage.js', 'js/api.js', 'js/ui.js', 'js/app.js']);
  expect(html).not.toMatch(/\son[a-z]+="|<script>|<style|style="/i);
  for (const archivo of ['README.md', 'css/estilos.css', 'js/storage.js', 'js/api.js', 'js/ui.js', 'js/app.js']) {
    expect((await leer(archivo)).length, archivo).toBeGreaterThan(0);
  }
});

test('una responsabilidad por archivo: localStorage solo en storage.js y fetch solo en api.js', async () => {
  const js = {};
  for (const nombre of ['storage', 'api', 'ui', 'app']) {
    js[nombre] = sinComentarios(await leer(`js/${nombre}.js`));
  }
  for (const [nombre, codigo] of Object.entries(js)) {
    expect(/localStorage/.test(codigo), `localStorage en ${nombre}.js`).toBe(nombre === 'storage');
    expect(/\bfetch\(/.test(codigo), `fetch en ${nombre}.js`).toBe(nombre === 'api');
  }
  expect(js.ui).not.toMatch(/let visitas|visitas\.push|addEventListener/);
  expect(js.app).toMatch(/addEventListener/);
});

test('storage.js: clave en constante, try...catch y valor por defecto (también con datos dañados)', async ({ page }) => {
  const codigo = sinComentarios(await leer('js/storage.js'));
  expect(codigo).toMatch(/const CLAVE_VISITAS = '/);
  expect(codigo).toMatch(/try \{[\s\S]*JSON\.parse[\s\S]*\} catch/);
  await simularApi(page);
  await page.addInitScript(() => localStorage.setItem('pasaporte-gallo-pinto:visitas', '{esto no es json'));
  await page.goto('index.html');
  await expect(page.locator('#total-visitas')).toHaveText('0');
  await expect(page.locator('#lista-vacia')).toContainText('Todavía no hay visitas');
});

// ─── HTML ───

test('estructura semántica: header, main con dos section, footer y un solo h1', async ({ page }) => {
  await simularApi(page);
  await page.goto('index.html');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('body > header h1')).toHaveText('Pasaporte Gallo Pinto');
  await expect(page.locator('main > section')).toHaveCount(2);
  await expect(page.locator('body > footer')).toHaveCount(1);
});

test('formulario con los 7 campos, tipos correctos, label asociado y name', async ({ page }) => {
  await simularApi(page);
  await page.goto('index.html');
  const esperado = [['#soda', 'text'], ['#provincia', 'select'], ['#plato', 'text'], ['#calificacion-1', 'radio'], ['#fecha', 'date'], ['#compa', 'select'], ['#volveria', 'checkbox']];
  for (const [selector, tipo] of esperado) {
    const campo = page.locator(selector);
    const real = await campo.evaluate((e) => (e.tagName === 'SELECT' ? 'select' : e.type));
    expect(real, selector).toBe(tipo);
    expect(await campo.getAttribute('name'), selector).toBeTruthy();
    await expect(page.locator(`label[for="${selector.slice(1)}"]`), selector).toHaveCount(1);
  }
  await expect(page.locator('#provincia option')).toHaveText(['Elegí una provincia', ...PROVINCIAS]);
  await expect(page.locator('#filtro-provincia option')).toHaveText(['Todas las provincias', ...PROVINCIAS]);
  await expect(page.locator('input[name="calificacion"]')).toHaveCount(5);
});

// ─── CSS ───

test('paleta en :root (5+) sin colores literales fuera; layout con grid/flex y estados :hover y :focus', async () => {
  const css = sinComentarios(await leer('css/estilos.css'));
  const raiz = css.match(/:root\s*\{([^}]*)\}/)[1];
  expect([...raiz.matchAll(/--color-[a-z-]+:\s*#[0-9a-f]{3,6}/gi)].length).toBeGreaterThanOrEqual(5);
  expect(css.replace(/:root\s*\{[^}]*\}/, '')).not.toMatch(/#[0-9a-f]{3,8}\b|\b(rgb|rgba|hsl|hsla)\(/i);
  expect(css.trim().slice(0, css.trim().indexOf('}'))).toMatch(/box-sizing:\s*border-box/);
  expect(css).toMatch(/display:\s*grid/);
  expect(css).toMatch(/display:\s*flex/);
  expect(css).toMatch(/\.boton:hover/);
  expect(css).toMatch(/:focus-visible/);
});

test('responsive con 3 breakpoints reales: una columna en 400 y lado a lado con varias columnas en pantallas grandes', async ({ page }) => {
  await simularApi(page);
  const visitasGuardadas = PROVINCIAS.slice(0, 4).map((provincia, i) => ({ id: i + 1, soda: `Soda ${i + 1}`, provincia, plato: 'Casado', calificacion: 4, fecha: '2026-12-0' + (i + 1), compa: 'Fui solo', volveria: true, favorita: false }));
  await page.addInitScript((v) => localStorage.setItem('pasaporte-gallo-pinto:visitas', JSON.stringify(v)), visitasGuardadas);
  const esperado = { 400: [1, false], 700: [2, false], 1000: [2, true], 1440: [3, true] };
  for (const ancho of ANCHOS) {
    await page.setViewportSize({ width: ancho, height: 900 });
    await page.goto('index.html');
    await sinScrollHorizontal(page);
    const tops = await tarjetas(page).evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
    const registro = await page.locator('.registro').boundingBox();
    const pasaporte = await page.locator('.pasaporte').boundingBox();
    expect([tops.filter((t) => t === tops[0]).length, pasaporte.x > registro.x + registro.width - 1], `a ${ancho}px`).toEqual(esperado[ancho]);
  }
});

// ─── JavaScript ───

test('validación con preventDefault: las 5 reglas, mensajes junto al campo que aparecen y desaparecen', async ({ page }) => {
  await simularApi(page);
  await page.goto('index.html');
  await page.getByRole('button', { name: 'Sellar en el pasaporte' }).click();
  expect(page.url()).toMatch(/index\.html$/);
  await expect(page.locator('.mensaje-error:not(:empty)')).toHaveCount(5);
  await expect(page.getByLabel('Nombre de la soda')).toBeFocused();
  await expect(page.locator('#error-soda')).toContainText('Escriba el nombre de la soda');
  // El campo inválido también cambia de aspecto (borde de --color-error), no solo muestra el texto.
  for (const id of ['plato', 'fecha', 'provincia']) {
    await expect(page.locator(`#${id}`)).toHaveCSS('border-top-color', 'rgb(179, 38, 30)');
  }
  // Nombre: entre 3 y 40 sin contar espacios de los extremos.
  await page.getByLabel('Nombre de la soda').fill('   Ab   ');
  await expect(page.locator('#error-soda')).toContainText('entre 3 y 40');
  await page.getByLabel('Nombre de la soda').fill('x'.repeat(41));
  await expect(page.locator('#error-soda')).toContainText('tiene 41');
  await page.getByLabel('Nombre de la soda').fill('  Soda La Amistad  ');
  await expect(page.locator('#error-soda')).toHaveText('');
  // Provincia, plato, calificación y fecha.
  await page.getByLabel('Provincia', { exact: true }).selectOption('Limón');
  await expect(page.locator('#error-provincia')).toHaveText('');
  await page.getByLabel('Plato que pidió').fill('Ar');
  await expect(page.locator('#error-plato')).toContainText('al menos 3');
  await page.getByLabel('Plato que pidió').fill('Rice and beans');
  await expect(page.locator('#error-plato')).toHaveText('');
  await page.locator('label[for="calificacion-5"]').click();
  await expect(page.locator('#error-calificacion')).toHaveText('');
  await page.getByLabel('Fecha de la visita').fill('2026-12-12');
  await page.getByRole('button', { name: 'Sellar en el pasaporte' }).click();
  await expect(page.locator('#error-fecha')).toContainText('no puede ser futura');
  await expect(page.getByLabel('Fecha de la visita')).toBeFocused();
  await page.getByLabel('Fecha de la visita').fill('2026-12-11');
  await expect(page.locator('#error-fecha')).toHaveText('');
  await page.getByRole('button', { name: 'Sellar en el pasaporte' }).click();
  await expect(tarjeta(page, 'Soda La Amistad')).toHaveCount(1);
  // Reglas puras, incluidos los límites.
  const r = await page.evaluate(() => [validarSoda('abc'), validarSoda('x'.repeat(40)), validarCalificacion(0), validarCalificacion(5), validarCalificacion(3.5), validarFecha('2026-12-11'), validarFecha('2026-12-12')]);
  expect(r.map((m) => m === '')).toEqual([true, true, false, true, false, true, false]);
  expect(sinComentarios(await leer('js/app.js'))).toMatch(/evento\.preventDefault\(\)/);
});

test('tarjetas desde el array con createElement/textContent; favorita y borrar con confirmación por delegación', async ({ page }) => {
  await simularApi(page);
  await page.goto('index.html');
  await registrar(page, { soda: '<b>Soda Tica</b>', provincia: 'Cartago', plato: 'Olla de carne', estrellas: 5, compa: 'Ervin Howell', volveria: false });
  const t = tarjeta(page, '<b>Soda Tica</b>');
  await expect(t).toHaveCount(1);
  await expect(t.locator('b')).toHaveCount(0); // se mostró como texto, no como HTML
  await expect(t).toContainText('Cartago');
  await expect(t).toContainText('Olla de carne');
  await expect(t).toContainText('5 de diciembre de 2026');
  await expect(t).toContainText('Ervin Howell');
  await expect(t.locator('.visita__datos')).toContainText('¿Volvería?:No');
  await expect(t.locator('.visita__estrellas')).toContainText('★★★★★');
  // Favorita.
  await t.getByRole('button', { name: /Favorita/ }).click();
  await expect(t).toHaveClass(/visita--favorita/);
  await expect(t.getByRole('button', { name: /Favorita/ })).toHaveAttribute('aria-pressed', 'true');
  await t.getByRole('button', { name: /Favorita/ }).click();
  await expect(t).not.toHaveClass(/visita--favorita/);
  // Borrar pide confirmación; cancelar no borra.
  await t.getByRole('button', { name: 'Borrar' }).click();
  await expect(t).toContainText('¿Borrar la visita a «<b>Soda Tica</b>»?');
  await t.getByRole('button', { name: 'Cancelar' }).click();
  await expect(t).toHaveCount(1);
  await t.getByRole('button', { name: 'Borrar' }).click();
  await t.getByRole('button', { name: 'Sí, borrar' }).click();
  await expect(t).toHaveCount(0);
  expect(await page.evaluate(() => visitas.length)).toBe(0);
  const app = sinComentarios(await leer('js/app.js'));
  expect(app).toContain("contenedorTarjetas.addEventListener('click', manejarClicEnTarjetas);");
  expect(app).toMatch(/evento\.target\.closest\(/);
  const ui = sinComentarios(await leer('js/ui.js'));
  expect(ui).toMatch(/document\.createElement\('li'\)/);
  expect(ui + app).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML|\.style\b|confirm\(|alert\(/);
});

test('filtro por provincia, lista vacía y resumen (total, promedio con un decimal, X de 7, pasaporte completo)', async ({ page }) => {
  await simularApi(page);
  await page.goto('index.html');
  await expect(page.locator('#provincias-selladas')).toHaveText('0 de 7');
  await expect(page.locator('#promedio')).toHaveText('—');
  await registrar(page, { soda: 'Soda El Guanacaste', provincia: 'Guanacaste', estrellas: 5 });
  await registrar(page, { soda: 'Soda Doña Lela', provincia: 'Guanacaste', estrellas: 4 });
  await registrar(page, { soda: 'Soda Los Pinos', provincia: 'Heredia', estrellas: 4 });
  await expect(page.locator('#total-visitas')).toHaveText('3');
  await expect(page.locator('#promedio')).toHaveText('4.3');
  await expect(page.locator('#provincias-selladas')).toHaveText('2 de 7');
  await expect(page.locator('.sello--sellado')).toHaveText(['✔ Heredia', '✔ Guanacaste']);
  await page.getByLabel('Ver visitas de').selectOption('Guanacaste');
  await expect(tarjetas(page)).toHaveCount(2);
  await page.getByLabel('Ver visitas de').selectOption('Limón');
  await expect(tarjetas(page)).toHaveCount(0);
  await expect(page.locator('#lista-vacia')).toHaveText('No hay visitas en Limón todavía.');
  await expect(page.locator('#total-visitas')).toHaveText('3'); // el resumen no depende del filtro
  await page.getByLabel('Ver visitas de').selectOption('Todas');
  await expect(page.locator('#pasaporte-completo')).toBeHidden();
  for (const provincia of ['San José', 'Alajuela', 'Cartago', 'Puntarenas', 'Limón']) {
    await registrar(page, { soda: `Soda de ${provincia}`, provincia, estrellas: 3 });
  }
  await expect(page.locator('#provincias-selladas')).toHaveText('7 de 7');
  await expect(page.locator('#pasaporte-completo')).toBeVisible();
  await expect(page.locator('#pasaporte-completo')).toContainText('Pasaporte completo');
});

test('fetch a JSONPlaceholder: «Cargando compas...» deshabilitado, select lleno con «Fui solo» + nombres', async ({ page }) => {
  let soltar;
  const espera = new Promise((r) => { soltar = r; });
  await page.route(API, async (ruta) => {
    await espera;
    await ruta.fulfill({ contentType: 'application/json', body: JSON.stringify(USUARIOS) });
  });
  await page.goto('index.html');
  const compa = page.getByLabel('Compa de viaje');
  await expect(compa).toBeDisabled();
  await expect(compa.locator('option')).toHaveText(['Cargando compas...']);
  soltar();
  await expect(compa).toBeEnabled();
  await expect(compa.locator('option')).toHaveText(['Fui solo', ...USUARIOS.map((u) => u.name)]);
  await expect(page.locator('#aviso-compas')).toBeHidden();
});

test('si la API falla (500 o sin conexión) se avisa y se puede registrar con «Fui solo»', async ({ page }) => {
  for (const modo of ['500', 'offline']) {
    await page.unrouteAll();
    await simularApi(page, modo);
    await page.goto('index.html');
    await expect(page.locator('#aviso-compas')).toHaveText("No se pudieron cargar los compas; podés registrar la visita como 'Fui solo'.");
    await expect(page.getByLabel('Compa de viaje').locator('option')).toHaveText(['Fui solo']);
    await registrar(page, { soda: `Soda sin internet ${modo}` });
    await expect(tarjeta(page, `Soda sin internet ${modo}`)).toContainText('Fui solo');
  }
});

test('persistencia: al recargar se restauran visitas, favoritas y resumen', async ({ page }) => {
  await simularApi(page);
  await page.goto('index.html');
  await registrar(page, { soda: 'Soda Uno', provincia: 'San José', estrellas: 5 });
  await registrar(page, { soda: 'Soda Dos', provincia: 'Cartago', estrellas: 2 });
  await registrar(page, { soda: 'Soda Tres', provincia: 'Limón', estrellas: 4 });
  await tarjeta(page, 'Soda Dos').getByRole('button', { name: /Favorita/ }).click();
  await page.getByLabel('Ver visitas de').selectOption('Cartago');
  await page.reload();
  await expect(tarjetas(page)).toHaveCount(3);
  await expect(tarjeta(page, 'Soda Dos')).toHaveClass(/visita--favorita/);
  await expect(page.locator('#total-visitas')).toHaveText('3');
  await expect(page.locator('#promedio')).toHaveText('3.7');
  await expect(page.locator('#provincias-selladas')).toHaveText('3 de 7');
});

// ─── Documentación ───

test('README completo: descripción, enlaces, uso, estructura, API y declaración de IA', async () => {
  const readme = await leer('README.md');
  expect(readme).toMatch(/https:\/\/kenvper\.github\.io\/pasaporte-gallo-pinto\//);
  expect(readme).toMatch(/https:\/\/github\.com\/kenvper\/pasaporte-gallo-pinto/);
  for (const seccion of ['## Cómo usar', '## Estructura', 'storage.js', 'api.js', 'ui.js', 'app.js', 'jsonplaceholder.typicode.com/users', '## Declaración de uso de IA']) {
    expect(readme, seccion).toContain(seccion);
  }
});
