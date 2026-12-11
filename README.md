# Pasaporte Gallo Pinto

Trueno, el perezoso más rápido de Costa Rica, va a recorrer las siete provincias comiendo en sodas. Calcula terminar en 2031.

Esta app web es su pasaporte. En cada soda registra:
- dónde comió;
- qué pidió;
- con quién fue;
- qué nota le puso.

La app le muestra cuántas provincias lleva selladas y cuántas le faltan.

**Práctica 12, Diseño y Programación Web (UCENFOTEC)** · Kenneth Andrey Cedeño Carrillo

- **Sitio publicado:** https://kenvper.github.io/pasaporte-gallo-pinto/
- **Repositorio:** https://github.com/kenvper/pasaporte-gallo-pinto

## Cómo usar

1. **Registrar una visita.** Llene el formulario «Registrar visita» y toque «Sellar en el pasaporte»:
   - nombre de la soda;
   - provincia;
   - plato;
   - de 1 a 5 estrellas;
   - fecha;
   - compa de viaje;
   - si volvería.

   Si algún dato está mal, el mensaje aparece junto al campo y desaparece apenas se corrige.
2. **Favorita.** En cada tarjeta, «☆ Favorita» marca o desmarca la visita, y la tarjeta cambia de color.
3. **Borrar.** «Borrar» pide confirmación dentro de la misma tarjeta: «Sí, borrar» o «Cancelar».
4. **Filtrar.** «Ver visitas de» muestra solo las tarjetas de una provincia. Si no hay ninguna, aparece un mensaje.
5. **Resumen.** Arriba del pasaporte se ven:
   - el total de sodas;
   - la calificación promedio, con un decimal;
   - las provincias selladas («X de 7») y un sello por provincia.

   Con las siete selladas aparece el mensaje de **pasaporte completo**.
6. **Todo queda guardado.** Las visitas, las favoritas y el resumen se restauran al recargar la página.

Para probarlo en su computadora, abra `index.html` en el navegador o use Live Server. No hace falta instalar nada.

## Estructura

```
pasaporte-gallo-pinto/
├── index.html      Estructura semántica: header, main (registro y pasaporte) y footer
├── README.md       Este archivo
├── css/
│   └── estilos.css Paleta en :root, tarjetas en grid y 3 breakpoints (700, 1000 y 1200 px)
└── js/
    ├── storage.js  El único archivo que usa localStorage
    ├── api.js      El único archivo que usa fetch
    ├── ui.js       Funciones que crean y actualizan elementos del DOM
    └── app.js      Estado, validación, eventos y arranque (se carga de último)
```

Los cuatro scripts se cargan con `defer` en ese orden: `storage.js`, `api.js`, `ui.js` y `app.js`.

| Archivo | Responsabilidad |
|:--|:--|
| `js/storage.js` | Guarda y lee las visitas. La clave está en la constante `CLAVE_VISITAS`. La lectura usa `try...catch` y devuelve un array vacío si no hay nada guardado o el contenido está dañado. |
| `js/api.js` | `obtenerCompas()` hace `fetch` a JSONPlaceholder y lanza un error con el código de estado si la respuesta no es 2xx. |
| `js/ui.js` | Crea con `createElement` y `textContent`: las tarjetas, los sellos, el resumen, los mensajes de error y los estados del select de compas. No guarda estado. |
| `js/app.js` | Guarda el array de visitas (cada una con un `id` único) y aplica las cinco reglas de validación. Maneja Favorita y Borrar con delegación (un solo listener en el contenedor), además del filtro, el resumen y la carga de compas. |

## API usada

**JSONPlaceholder**, `GET https://jsonplaceholder.typicode.com/users`.

Al cargar la página:
- el select «Compa de viaje» muestra «Cargando compas...» y queda deshabilitado;
- después se llena con «Fui solo» más el `name` de cada usuario;
- si la petición falla, aparece el aviso «No se pudieron cargar los compas; podés registrar la visita como 'Fui solo'» y el formulario sigue funcionando con esa opción.

## Validación

| Campo | Regla |
|:--|:--|
| Nombre de la soda | Obligatorio, de 3 a 40 caracteres sin contar espacios al inicio o al final |
| Provincia | Obligatoria: una de las 7 |
| Plato | Obligatorio, mínimo 3 caracteres |
| Calificación | Entero de 1 a 5 (estrellas) |
| Fecha | Obligatoria y no futura |

## Calidad: pruebas y GitHub Actions

En cada push corre el workflow **CI** (`.github/workflows/ci.yml`), que ejecuta:
- el validador del W3C (vnu) sobre el HTML y el CSS;
- html-validate;
- ESLint;
- Stylelint;
- las pruebas de Playwright de `.github/pruebas/`, una o más por cada criterio de la rúbrica. Simulan la API para probar la carga, el error y la falta de conexión.

El sitio se publica con GitHub Pages directamente desde la rama `main`. El workflow **Pages** (`.github/workflows/pages.yml`) queda preparado para publicar solo cuando el CI termina bien.

Todo lo de verificación vive en `.github/`, así que la estructura del proyecto queda exactamente como la pide la consigna.

Para correr las pruebas en local:

```bash
cd .github
npm ci
npx playwright install chromium
npm run verificar
```

## Ficha técnica: qué quisimos construir

Antes de escribir código fijamos qué tenía que hacer la app y cuándo la íbamos a dar por terminada.

| Definición | Lo que fijamos |
|:--|:--|
| Problema | Trueno quiere llevar la cuenta de las sodas que visita en cada provincia y saber cuánto le falta para sellar las siete. |
| Quién la usa | Trueno, desde el celular o la computadora, sin crear cuenta. |
| Alcance | Registrar visitas con 7 datos, marcar favoritas, borrar con confirmación, filtrar por provincia y ver el resumen con los sellos. |
| Reglas | Las 5 validaciones de la tabla «Validación», con el mensaje junto al campo; los compas vienen de JSONPlaceholder y, si falla, queda «Fui solo». |
| Datos | Todo se guarda en `localStorage` y se restaura al recargar. |
| Organización | Un archivo por responsabilidad: `storage.js`, `api.js`, `ui.js` y `app.js`. |
| Terminado cuando | Cada criterio de la rúbrica tiene una prueba automática que pasa, el repositorio es público y el sitio abre en incógnito. |

### Cómo iteramos

1. Primera versión completa a partir de la ficha, en commits por etapas.
2. Al revisarla, el borde rojo de error no se veía en los campos de texto: otra regla tenía más especificidad. Lo corregimos sin usar `!important`.
3. GitHub Actions no pudo correr en la cuenta, así que publicamos Pages directamente desde la rama `main` y comprobamos el sitio sin sesión.
4. Una revisión de seguridad marcó que el servidor local de las pruebas podía salirse de su carpeta. Lo corregimos.
5. Volvimos a revisar todo contra la rúbrica.

## Declaración de uso de IA

Usamos **Claude (Anthropic)** como asistente.

**Qué decidimos:** lo que contiene la ficha técnica de arriba y el nivel de calidad: validadores sin errores, pruebas automáticas y repositorio público con Pages.

**Qué le pedimos a Claude:** que generara el código y las pruebas a partir de esa ficha, y que nos explicara:
- cómo repartir el código en `storage.js`, `api.js`, `ui.js` y `app.js` para que cada archivo tenga una sola responsabilidad;
- cómo leer `localStorage` con `try...catch` y un valor por defecto;
- cómo manejar Favorita y Borrar con un solo listener (delegación con `closest` y `data-id`);
- cómo comparar fechas para que la visita no pueda ser futura;
- cómo calcular las provincias selladas sin repetir;
- cómo configurar GitHub Actions y GitHub Pages.

**Cómo iteramos:** revisamos cada versión contra la rúbrica y pedimos correcciones hasta cumplirla (ver «Cómo iteramos»). Probamos tres visitas en provincias distintas, una favorita, el filtro, la recarga y el modo sin conexión.
