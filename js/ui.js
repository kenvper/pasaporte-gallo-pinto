// ui.js: funciones que crean y actualizan elementos del DOM.
// No guarda estado ni decide reglas: recibe los datos ya calculados por app.js y los pinta.
// Todo se crea con createElement y textContent (nunca innerHTML con lo que escribió el usuario).

const contenedorVisitas = document.querySelector('#visitas');
const mensajeListaVacia = document.querySelector('#lista-vacia');
const totalVisitas = document.querySelector('#total-visitas');
const promedioVisitas = document.querySelector('#promedio');
const provinciasSelladas = document.querySelector('#provincias-selladas');
const listaSellos = document.querySelector('#sellos');
const avisoPasaporteCompleto = document.querySelector('#pasaporte-completo');
const avisoCompas = document.querySelector('#aviso-compas');

/**
 * Convierte «AAAA-MM-DD» en una fecha legible, por ejemplo «12 de marzo de 2026».
 * @param {string} texto La fecha del input date.
 * @returns {string} La fecha en español de Costa Rica.
 */
function formatearFecha(texto) {
  const [anio, mes, dia] = texto.split('-').map(Number);
  return new Date(anio, mes - 1, dia).toLocaleDateString('es-CR', { day: 'numeric', month: 'long', year: 'numeric' });
}

/**
 * Crea un botón de acción de tarjeta (lo maneja la delegación de app.js por su data-accion).
 * @param {string} texto El texto visible.
 * @param {string} accion El valor de data-accion.
 * @param {string[]} clases Clases extra del botón.
 * @returns {HTMLButtonElement} El botón.
 */
function crearBotonAccion(texto, accion, clases = []) {
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.classList.add('boton', ...clases);
  boton.dataset.accion = accion;
  boton.textContent = texto;
  return boton;
}

/**
 * Crea la tarjeta de una visita con todos sus datos y sus botones.
 * @param {{ id: number, soda: string, provincia: string, plato: string, calificacion: number,
 *   fecha: string, compa: string, volveria: boolean, favorita: boolean }} visita La visita.
 * @param {boolean} confirmandoBorrado true si esta tarjeta está pidiendo confirmación para borrar.
 * @returns {HTMLLIElement} La tarjeta.
 */
function crearTarjetaVisita(visita, confirmandoBorrado) {
  const tarjeta = document.createElement('li');
  tarjeta.classList.add('visita');
  tarjeta.classList.toggle('visita--favorita', visita.favorita);
  tarjeta.dataset.id = visita.id;

  const provincia = document.createElement('p');
  provincia.classList.add('visita__provincia');
  provincia.textContent = visita.provincia;

  const soda = document.createElement('h3');
  soda.classList.add('visita__soda');
  soda.textContent = visita.soda;

  const estrellas = document.createElement('p');
  estrellas.classList.add('visita__estrellas');
  estrellas.textContent = '★'.repeat(visita.calificacion) + '☆'.repeat(5 - visita.calificacion);
  const textoEstrellas = document.createElement('span');
  textoEstrellas.classList.add('visualmente-oculto');
  textoEstrellas.textContent = `Calificación: ${visita.calificacion} de 5`;
  estrellas.append(textoEstrellas);

  const datos = document.createElement('dl');
  datos.classList.add('visita__datos');
  const filas = [
    ['Plato', visita.plato],
    ['Fecha', formatearFecha(visita.fecha)],
    ['Compa', visita.compa],
    ['¿Volvería?', visita.volveria ? 'Sí' : 'No'],
  ];
  filas.forEach(([etiqueta, valor]) => {
    const fila = document.createElement('div');
    const termino = document.createElement('dt');
    termino.textContent = `${etiqueta}:`;
    const definicion = document.createElement('dd');
    definicion.textContent = valor;
    fila.append(termino, definicion);
    datos.append(fila);
  });

  const acciones = document.createElement('div');
  acciones.classList.add('visita__acciones');
  if (confirmandoBorrado) {
    const pregunta = document.createElement('p');
    pregunta.classList.add('visita__confirmacion');
    pregunta.textContent = `¿Borrar la visita a «${visita.soda}»? No se puede deshacer.`;
    acciones.append(
      pregunta,
      crearBotonAccion('Sí, borrar', 'confirmar-borrado', ['boton--peligro']),
      crearBotonAccion('Cancelar', 'cancelar-borrado', ['boton--claro']),
    );
  } else {
    const favorita = crearBotonAccion(visita.favorita ? '★ Favorita' : '☆ Favorita', 'favorita', ['boton--claro']);
    favorita.setAttribute('aria-pressed', `${visita.favorita}`);
    acciones.append(favorita, crearBotonAccion('Borrar', 'borrar', ['boton--claro']));
  }

  tarjeta.append(provincia, soda, estrellas, datos, acciones);
  return tarjeta;
}

/**
 * Pinta las tarjetas de las visitas, o el mensaje de lista vacía si no hay ninguna.
 * @param {Array<object>} visitas Las visitas que se deben mostrar (ya filtradas).
 * @param {number | null} idConfirmando El id de la visita que está pidiendo confirmación, o null.
 * @param {string} mensajeVacio El texto para cuando no hay visitas que mostrar.
 */
function pintarVisitas(visitas, idConfirmando, mensajeVacio) {
  contenedorVisitas.replaceChildren(...visitas.map((v) => crearTarjetaVisita(v, v.id === idConfirmando)));
  mensajeListaVacia.textContent = visitas.length === 0 ? mensajeVacio : '';
}

/**
 * Actualiza el resumen del pasaporte y los sellos de cada provincia.
 * @param {{ total: number, promedio: string, selladas: string[], provincias: string[] }} resumen Los datos calculados.
 */
function pintarResumen(resumen) {
  totalVisitas.textContent = `${resumen.total}`;
  promedioVisitas.textContent = resumen.promedio;
  provinciasSelladas.textContent = `${resumen.selladas.length} de ${resumen.provincias.length}`;
  listaSellos.replaceChildren(...resumen.provincias.map((provincia) => {
    const sello = document.createElement('li');
    const sellada = resumen.selladas.includes(provincia);
    sello.classList.add('sello');
    sello.classList.toggle('sello--sellado', sellada);
    sello.textContent = sellada ? `✔ ${provincia}` : provincia;
    return sello;
  }));
  avisoPasaporteCompleto.classList.toggle('pasaporte-completo--visible', resumen.selladas.length === resumen.provincias.length);
}

/**
 * Muestra u oculta el error de un campo junto a él.
 * @param {HTMLElement[]} controles Los controles del campo (uno, o los cinco radios de la calificación).
 * @param {HTMLElement} contenedor El elemento donde va el mensaje.
 * @param {string} mensaje El error, o '' si el campo está bien.
 */
function mostrarErrorCampo(controles, contenedor, mensaje) {
  contenedor.textContent = mensaje;
  controles.forEach((control) => {
    control.classList.toggle('campo-invalido', mensaje !== '');
    control.setAttribute('aria-invalid', `${mensaje !== ''}`);
  });
}

/**
 * Quita todos los errores del formulario (después de registrar una visita).
 * @param {HTMLFormElement} formulario El formulario.
 */
function limpiarErrores(formulario) {
  formulario.querySelectorAll('.mensaje-error').forEach((p) => {
    p.textContent = '';
  });
  formulario.querySelectorAll('[aria-invalid]').forEach((control) => {
    control.classList.remove('campo-invalido');
    control.removeAttribute('aria-invalid');
  });
}

/**
 * Pone el select de compas en estado de carga: una sola opción «Cargando compas...» y deshabilitado.
 * @param {HTMLSelectElement} select El select «Compa de viaje».
 */
function ponerCompasCargando(select) {
  const opcion = document.createElement('option');
  opcion.value = '';
  opcion.textContent = 'Cargando compas...';
  select.replaceChildren(opcion);
  select.disabled = true;
}

/**
 * Llena el select de compas: primero la opción fija «Fui solo» y después los nombres recibidos.
 * @param {HTMLSelectElement} select El select «Compa de viaje».
 * @param {string[]} nombres Los nombres de los compas (puede venir vacío si la API falló).
 */
function llenarCompas(select, nombres) {
  const opciones = ['Fui solo', ...nombres].map((nombre) => {
    const opcion = document.createElement('option');
    opcion.value = nombre;
    opcion.textContent = nombre;
    return opcion;
  });
  select.replaceChildren(...opciones);
  select.disabled = false;
}

/**
 * Muestra (o borra) el aviso del select de compas.
 * @param {string} texto El aviso, o '' para borrarlo.
 */
function mostrarAvisoCompas(texto) {
  avisoCompas.textContent = texto;
}
