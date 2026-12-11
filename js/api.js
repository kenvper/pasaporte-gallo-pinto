// api.js: el ÚNICO archivo que usa fetch.
// Consulta JSONPlaceholder para obtener la lista de compas de viaje de Trueno.

/** Dirección de la API de usuarios de JSONPlaceholder. */
const URL_COMPAS = 'https://jsonplaceholder.typicode.com/users';

/**
 * Pide los usuarios de JSONPlaceholder.
 * Si la respuesta no es 2xx, lanza un error con el código de estado (lo atrapa app.js).
 * @returns {Promise<Array<{ id: number, name: string }>>} Los usuarios que devuelve la API.
 */
async function obtenerCompas() {
  const respuesta = await fetch(URL_COMPAS);
  if (!respuesta.ok) {
    throw new Error(`JSONPlaceholder respondió ${respuesta.status} ${respuesta.statusText}`.trim());
  }
  return respuesta.json();
}
