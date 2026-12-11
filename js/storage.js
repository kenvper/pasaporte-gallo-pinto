// storage.js: el ÚNICO archivo que usa localStorage.
// Guarda y lee las visitas del pasaporte. Si lo guardado no existe o está dañado, devuelve un valor por defecto.

/** Clave donde se guardan las visitas en localStorage. */
const CLAVE_VISITAS = 'pasaporte-gallo-pinto:visitas';

/**
 * Lee las visitas guardadas.
 * @returns {Array<object>} Las visitas, o un array vacío si no hay nada guardado o el contenido está dañado.
 */
function cargarVisitas() {
  try {
    const texto = localStorage.getItem(CLAVE_VISITAS);
    if (texto === null) {
      return [];
    }
    const datos = JSON.parse(texto);
    return Array.isArray(datos) ? datos : [];
  } catch (error) {
    console.warn('No se pudieron leer las visitas guardadas; empezamos con el pasaporte vacío.', error);
    return [];
  }
}

/**
 * Guarda todas las visitas.
 * @param {Array<object>} visitas El array completo de visitas.
 */
function guardarVisitas(visitas) {
  try {
    localStorage.setItem(CLAVE_VISITAS, JSON.stringify(visitas));
  } catch (error) {
    console.warn('No se pudieron guardar las visitas (¿almacenamiento lleno o bloqueado?).', error);
  }
}
