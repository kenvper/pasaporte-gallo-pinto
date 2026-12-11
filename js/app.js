// app.js: estado, validación, eventos y arranque. Se carga de último (defer), así que ya existen
// las funciones de storage.js, api.js y ui.js.
/* global cargarVisitas, guardarVisitas, obtenerCompas, pintarVisitas, pintarResumen, mostrarErrorCampo,
   limpiarErrores, ponerCompasCargando, llenarCompas, mostrarAvisoCompas */

// ─── Estado ───

const PROVINCIAS = ['San José', 'Alajuela', 'Cartago', 'Heredia', 'Guanacaste', 'Puntarenas', 'Limón'];

/** Las visitas del pasaporte (la fuente de verdad). Se restauran desde localStorage al arrancar. */
let visitas = cargarVisitas();

/** Id de la visita que está pidiendo confirmación para borrarse, o null. @type {number | null} */
let idConfirmandoBorrado = null;

// Elementos.
const formulario = document.querySelector('#formulario-visita');
const campoSoda = document.querySelector('#soda');
const campoProvincia = document.querySelector('#provincia');
const campoPlato = document.querySelector('#plato');
const radiosCalificacion = [...document.querySelectorAll('input[name="calificacion"]')];
const campoFecha = document.querySelector('#fecha');
const campoCompa = document.querySelector('#compa');
const campoVolveria = document.querySelector('#volveria');
const filtroProvincia = document.querySelector('#filtro-provincia');
const contenedorTarjetas = document.querySelector('#visitas');

// ─── Reglas de validación: reciben el valor y devuelven el mensaje de error, o '' si está bien ───

/**
 * @param {string} soda El nombre sin espacios al inicio ni al final.
 * @returns {string} El error, o ''.
 */
function validarSoda(soda) {
  if (soda === '') {
    return 'Escriba el nombre de la soda, por ejemplo «Soda Doña Ana».';
  }
  if (soda.length < 3 || soda.length > 40) {
    return `El nombre debe tener entre 3 y 40 caracteres (tiene ${soda.length}).`;
  }
  return '';
}

/**
 * @param {string} provincia El valor del select.
 * @returns {string} El error, o ''.
 */
function validarProvincia(provincia) {
  return PROVINCIAS.includes(provincia) ? '' : 'Elija la provincia donde está la soda.';
}

/**
 * @param {string} plato El plato sin espacios al inicio ni al final.
 * @returns {string} El error, o ''.
 */
function validarPlato(plato) {
  if (plato === '') {
    return 'Escriba qué pidió, por ejemplo «Casado con pescado».';
  }
  return plato.length < 3 ? 'El plato debe tener al menos 3 caracteres.' : '';
}

/**
 * @param {number} calificacion El valor del radio marcado (NaN si no hay ninguno).
 * @returns {string} El error, o ''.
 */
function validarCalificacion(calificacion) {
  return Number.isInteger(calificacion) && calificacion >= 1 && calificacion <= 5
    ? ''
    : 'Toque de 1 a 5 estrellas para calificar la visita.';
}

/**
 * Fecha de hoy en formato «AAAA-MM-DD» según la hora local (la de Costa Rica en la computadora de Trueno).
 * @returns {string} La fecha de hoy.
 */
function obtenerHoy() {
  const hoy = new Date();
  const mes = String(hoy.getMonth() + 1).padStart(2, '0');
  const dia = String(hoy.getDate()).padStart(2, '0');
  return `${hoy.getFullYear()}-${mes}-${dia}`;
}

/**
 * @param {string} fecha El valor del input date («AAAA-MM-DD» o '').
 * @returns {string} El error, o ''.
 */
function validarFecha(fecha) {
  if (fecha === '') {
    return 'Elija la fecha de la visita.';
  }
  return fecha > obtenerHoy() ? 'La fecha no puede ser futura: Trueno es lento, pero no viaja en el tiempo.' : '';
}

// ─── Lectura del formulario y revisión de cada campo ───

/**
 * Lee el formulario: trim en los textos, Number en la calificación y checked en la casilla.
 * @returns {{ soda: string, provincia: string, plato: string, calificacion: number, fecha: string, compa: string, volveria: boolean }}
 */
function leerFormulario() {
  const marcada = radiosCalificacion.find((radio) => radio.checked);
  return {
    soda: campoSoda.value.trim(),
    provincia: campoProvincia.value,
    plato: campoPlato.value.trim(),
    calificacion: marcada ? Number(marcada.value) : NaN,
    fecha: campoFecha.value,
    compa: campoCompa.value || 'Fui solo',
    volveria: campoVolveria.checked,
  };
}

/** Cada campo validado: sus controles, su contenedor de error y cómo se valida. */
const CAMPOS = {
  soda: { controles: [campoSoda], validar: (d) => validarSoda(d.soda) },
  provincia: { controles: [campoProvincia], validar: (d) => validarProvincia(d.provincia) },
  plato: { controles: [campoPlato], validar: (d) => validarPlato(d.plato) },
  calificacion: { controles: radiosCalificacion, validar: (d) => validarCalificacion(d.calificacion) },
  fecha: { controles: [campoFecha], validar: (d) => validarFecha(d.fecha) },
};

/**
 * Valida un campo y muestra u oculta su error junto a él.
 * @param {keyof typeof CAMPOS} nombre El nombre del campo.
 * @returns {boolean} true si el campo es válido.
 */
function revisarCampo(nombre) {
  const campo = CAMPOS[nombre];
  const mensaje = campo.validar(leerFormulario());
  mostrarErrorCampo(campo.controles, document.querySelector(`#error-${nombre}`), mensaje);
  return mensaje === '';
}

// ─── Cálculos del pasaporte ───

/**
 * Calcula el resumen del pasaporte sobre TODAS las visitas.
 * @param {Array<{ provincia: string, calificacion: number }>} lista Las visitas.
 * @returns {{ total: number, promedio: string, selladas: string[], provincias: string[] }} El resumen.
 */
function calcularResumen(lista) {
  const suma = lista.reduce((total, visita) => total + visita.calificacion, 0);
  const selladas = PROVINCIAS.filter((provincia) => lista.some((visita) => visita.provincia === provincia));
  return {
    total: lista.length,
    promedio: lista.length === 0 ? '—' : (suma / lista.length).toFixed(1),
    selladas,
    provincias: PROVINCIAS,
  };
}

/**
 * Devuelve las visitas de una provincia (o todas), de la más reciente a la más antigua.
 * @param {Array<{ id: number, provincia: string, fecha: string }>} lista Las visitas.
 * @param {string} provincia «Todas» o el nombre de una provincia.
 * @returns {Array<object>} Un array nuevo, filtrado y ordenado.
 */
function filtrarVisitas(lista, provincia) {
  return lista
    .filter((visita) => provincia === 'Todas' || visita.provincia === provincia)
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id);
}

/** Vuelve a pintar tarjetas y resumen desde el array. */
function renderizar() {
  const provincia = filtroProvincia.value;
  const mensajeVacio = visitas.length === 0
    ? 'Todavía no hay visitas. ¡Registre la primera soda de Trueno!'
    : `No hay visitas en ${provincia} todavía.`;
  pintarVisitas(filtrarVisitas(visitas, provincia), idConfirmandoBorrado, mensajeVacio);
  pintarResumen(calcularResumen(visitas));
}

/** Guarda en localStorage y vuelve a pintar (después de cada cambio en el array). */
function guardarYRenderizar() {
  guardarVisitas(visitas);
  renderizar();
}

// ─── Eventos ───

/**
 * Registro: valida todos los campos (sin cortar en el primero) y, si están bien, agrega la visita.
 * @param {SubmitEvent} evento El envío del formulario.
 */
function registrarVisita(evento) {
  evento.preventDefault();
  const resultados = Object.keys(CAMPOS).map(revisarCampo);
  if (resultados.includes(false)) {
    formulario.querySelector('[aria-invalid="true"]').focus();
    return;
  }
  const siguienteId = visitas.reduce((mayor, visita) => Math.max(mayor, visita.id), 0) + 1;
  visitas.push({ id: siguienteId, ...leerFormulario(), favorita: false });
  formulario.reset();
  campoCompa.value = 'Fui solo';
  limpiarErrores(formulario);
  guardarYRenderizar();
  campoSoda.focus();
}

/**
 * Delegación: un solo listener en el contenedor para Favorita, Borrar y su confirmación.
 * @param {MouseEvent} evento El clic dentro de las tarjetas.
 */
function manejarClicEnTarjetas(evento) {
  const boton = evento.target.closest('button[data-accion]');
  if (!boton) {
    return;
  }
  const id = Number(boton.closest('.visita').dataset.id);
  const accion = boton.dataset.accion;

  if (accion === 'favorita') {
    const visita = visitas.find((v) => v.id === id);
    visita.favorita = !visita.favorita;
  } else if (accion === 'borrar') {
    idConfirmandoBorrado = id;
  } else if (accion === 'confirmar-borrado') {
    visitas = visitas.filter((v) => v.id !== id);
    idConfirmandoBorrado = null;
  } else if (accion === 'cancelar-borrado') {
    idConfirmandoBorrado = null;
  }
  guardarYRenderizar();

  // Mantenemos el foco en la misma tarjeta para quien usa teclado.
  const tarjeta = contenedorTarjetas.querySelector(`.visita[data-id="${id}"] button`);
  if (tarjeta) {
    tarjeta.focus();
  }
}

/**
 * Si un campo ya muestra un error, lo revisa de nuevo para quitarlo apenas se corrija.
 * @param {keyof typeof CAMPOS} nombre El nombre del campo.
 */
function revisarSiTieneError(nombre) {
  if (CAMPOS[nombre].controles[0].getAttribute('aria-invalid') === 'true') {
    revisarCampo(nombre);
  }
}

/** Carga los compas desde la API y llena el select; si falla, deja solo «Fui solo» y avisa. */
async function cargarCompas() {
  ponerCompasCargando(campoCompa);
  mostrarAvisoCompas('');
  try {
    const usuarios = await obtenerCompas();
    llenarCompas(campoCompa, usuarios.map((usuario) => usuario.name));
  } catch (error) {
    console.warn('No se pudieron cargar los compas:', error.message);
    llenarCompas(campoCompa, []);
    mostrarAvisoCompas("No se pudieron cargar los compas; podés registrar la visita como 'Fui solo'.");
  }
}

formulario.addEventListener('submit', registrarVisita);
contenedorTarjetas.addEventListener('click', manejarClicEnTarjetas);
filtroProvincia.addEventListener('change', renderizar);
Object.keys(CAMPOS).forEach((nombre) => {
  CAMPOS[nombre].controles.forEach((control) => {
    control.addEventListener('input', () => revisarSiTieneError(nombre));
    control.addEventListener('change', () => revisarSiTieneError(nombre));
  });
});

// ─── Arranque ───

campoFecha.max = obtenerHoy();
renderizar();
cargarCompas();
