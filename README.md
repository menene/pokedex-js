# Pokédex — Ejemplo práctico de Promesas y Fetch

Aplicación web que simula una Pokédex física. Construida con HTML, CSS y JavaScript vanilla para demostrar el uso de **Promesas**, **async/await**, **fetch** y **Promise.all** consumiendo una API pública real.

---

## Tabla de contenidos

- [Archivos](#archivos)
- [Cómo usar](#cómo-usar)
- [La API: PokéAPI](#la-api-pokéapi)
- [Flujo general](#flujo-general)
- [Explicación del código](#explicación-del-código)
  - [Inicialización](#1-inicialización)
  - [Carga de la lista](#2-carga-de-la-lista)
  - [Promise.all en paralelo](#3-promiseall-en-paralelo)
  - [Selección y ficha completa](#4-selección-y-ficha-completa)
  - [Reproducir el cry](#5-reproducir-el-cry)
  - [Buscador](#6-buscador)
- [Estructura del DOM](#estructura-del-dom)
- [Conceptos demostrados](#conceptos-demostrados)

---

## Archivos

```
pokedex/
├── index.html   — estructura de la pokédex
├── style.css    — estilos del diseño y los tipos de pokémon
├── app.js       — toda la lógica de datos e interacción
└── README.md    — este archivo
```

---

## Cómo usar

Abrir `index.html` directamente en el navegador o servirlo con cualquier servidor local:

```bash
# Con Python
python3 -m http.server 8080

# Con Node.js (npx)
npx serve .
```

> No requiere instalación de dependencias. No usa ningún framework.

---

## La API: PokéAPI

Toda la información proviene de [**PokéAPI**](https://pokeapi.co/), una API REST pública, gratuita y sin autenticación.

### Endpoints utilizados

| Endpoint | Descripción |
|----------|-------------|
| [`GET /pokemon?limit=151`](https://pokeapi.co/docs/v2#pokemon) | Lista de los primeros 151 pokémon con nombre y URL individual |
| [`GET /pokemon/{id}`](https://pokeapi.co/docs/v2#pokemon) | Ficha completa: tipos, estadísticas, sprites y cries |

### Documentación oficial

- Referencia completa: https://pokeapi.co/docs/v2
- Explorador interactivo: https://pokeapi.co/

### Ejemplo de respuesta — lista

```json
{
  "count": 1302,
  "results": [
    { "name": "bulbasaur", "url": "https://pokeapi.co/api/v2/pokemon/1/" },
    { "name": "ivysaur",   "url": "https://pokeapi.co/api/v2/pokemon/2/" }
  ]
}
```

### Ejemplo de respuesta — ficha individual (campos usados)

```json
{
  "id": 6,
  "name": "charizard",
  "types": [
    { "type": { "name": "fire" } },
    { "type": { "name": "flying" } }
  ],
  "stats": [
    { "base_stat": 78, "stat": { "name": "hp" } },
    { "base_stat": 84, "stat": { "name": "attack" } }
  ],
  "sprites": {
    "front_default": "https://raw.githubusercontent.com/.../charizard.png",
    "other": {
      "official-artwork": {
        "front_default": "https://raw.githubusercontent.com/.../charizard.png"
      }
    }
  },
  "cries": {
    "latest": "https://raw.githubusercontent.com/.../charizard.ogg"
  }
}
```

---

## Flujo general

```
Página cargada
      │
      ▼
  init()
      │
      ▼
cargarLista()  ──► fetch /pokemon?limit=151
      │                    │
      │              data.results (array de 151 URLs)
      │                    │
      ▼                    ▼
Promise.all( cargarResumen(url) × 151 )
      │
      │   Todas las peticiones corren en PARALELO
      │   Se espera hasta que la última termine
      │
      ▼
allPokemon[]  ◄── array con { id, name, types, sprite }
      │
      ▼
renderizarLista()  ──► tarjetas en el panel derecho
      │
      ▼
   [usuario hace clic en una tarjeta]
      │
      ▼
seleccionarPokemon(card, id)
      │
      ▼
cargarFicha(id)  ──► fetch /pokemon/{id}
      │
      ▼
renderizarFicha()  ──► pantalla izquierda
      │
      ▼
   [usuario presiona el botón A]
      │
      ▼
reproducirCry()  ──► new Audio(url).play()
```

---

## Explicación del código

### 1. Inicialización

```js
async function init() {
    await cargarLista();
    searchInput.addEventListener('input', filtrarLista);
    btnA.addEventListener('click', reproducirCry);
}

init();
```

`init` es la función de entrada. Al declararla `async` podemos usar `await` dentro. Espera a que la lista cargue antes de registrar los eventos. Se llama al final del archivo para arrancar todo.

---

### 2. Carga de la lista

```js
async function cargarLista() {
    try {
        const response = await fetch(`${POKEAPI}/pokemon?limit=${LIMIT}`);

        if (!response.ok) throw new Error(`Error HTTP: ${response.status}`);

        const data = await response.json();

        const promesasDetalle = data.results.map(p => cargarResumen(p.url));
        allPokemon = await Promise.all(promesasDetalle);

        renderizarLista(allPokemon);
    } catch (error) {
        pokemonList.innerHTML = `<p class="loading">Error al cargar: ${error.message}</p>`;
    }
}
```

**Puntos clave:**

- `fetch` devuelve una Promesa que resuelve con un objeto `Response`.
- `response.ok` es `true` si el código HTTP es 2xx. `fetch` **no** lanza error automáticamente con 404 o 500, hay que verificarlo manualmente.
- `response.json()` también es asíncrono y devuelve otra Promesa — por eso necesita `await`.
- El `try/catch` captura cualquier error de red o de la API y lo muestra en pantalla.

---

### 3. Promise.all en paralelo

```js
const promesasDetalle = data.results.map(p => cargarResumen(p.url));
allPokemon = await Promise.all(promesasDetalle);
```

Este es el fragmento más importante del proyecto.

`data.results` contiene 151 pokémon, cada uno con su URL individual. Si se hicieran las peticiones **una por una** con un `for` y `await`, habría que esperar que cada una terminara antes de empezar la siguiente — potencialmente decenas de segundos.

```
❌ Secuencial (lento)
petición 1 ──► esperar ──► petición 2 ──► esperar ──► petición 3 ...
```

```
✅ Paralelo con Promise.all (rápido)
petición 1 ──┐
petición 2 ──┤──► esperar a que TODAS terminen ──► continuar
petición 3 ──┘
```

`data.results.map(p => cargarResumen(p.url))` crea un array de 151 Promesas **sin esperar ninguna**. `Promise.all` recibe ese array, las lanza todas en paralelo y devuelve una nueva Promesa que resuelve con un array de resultados en el mismo orden.

> Si cualquiera de las 151 promesas falla, `Promise.all` rechaza inmediatamente.

---

### 4. Selección y ficha completa

```js
async function seleccionarPokemon(card, id) {
    if (selectedCard) selectedCard.classList.remove('selected');
    selectedCard = card;
    card.classList.add('selected');

    currentCryUrl = null;
    mostrarCargando();
    await cargarFicha(id);
}
```

```js
async function cargarFicha(id) {
    try {
        const response = await fetch(`${POKEAPI}/pokemon/${id}`);

        if (!response.ok) throw new Error(`Error HTTP: ${response.status}`);

        const data = await response.json();

        const ficha = {
            id:     data.id,
            name:   data.name,
            types:  data.types.map(t => t.type.name),
            sprite: data.sprites.other['official-artwork'].front_default
                 || data.sprites.front_default,
            stats:  data.stats.map(s => ({
                name:  s.stat.name,
                value: s.base_stat,
            })),
            cry: data.cries?.latest || null,
        };

        currentCryUrl = ficha.cry;
        renderizarFicha(ficha);
    } catch (error) {
        mostrarError(error.message);
    }
}
```

Al hacer clic en una tarjeta se hace una segunda petición para obtener los datos completos: artwork de alta resolución, estadísticas base y la URL del sonido (`cries.latest`). Esa URL se guarda en `currentCryUrl` para usarla después.

El operador `?.` (`data.cries?.latest`) es optional chaining: si `cries` no existe no lanza error, simplemente devuelve `undefined`.

El `||` en el sprite elige el artwork oficial si está disponible, y cae al sprite básico si no.

---

### 5. Reproducir el cry

```js
function reproducirCry() {
    if (!currentCryUrl) return;
    const audio = new Audio(currentCryUrl);
    audio.play();
}
```

`new Audio(url)` crea un elemento de audio HTML en memoria sin añadirlo al DOM. `.play()` lo reproduce directamente. La URL del archivo OGG viene del campo `cries.latest` de la PokéAPI y apunta a archivos alojados en GitHub.

---

### 6. Buscador

```js
function filtrarLista() {
    const query = searchInput.value.trim().toLowerCase();
    const filtrados = allPokemon.filter(p =>
        p.name.includes(query) ||
        String(p.id).includes(query)
    );
    renderizarLista(filtrados);
}
```

El buscador **no hace peticiones a la API**. Filtra sobre el array `allPokemon` que ya está en memoria, por nombre o por número. Cada vez que el usuario escribe se vuelve a renderizar la lista con los resultados filtrados.

---

## Estructura del DOM

```
.pokedex
├── .pokedex-left
│   ├── .top-bar          (cámara + luces decorativas)
│   ├── .screen-container
│   │   ├── .screen-frame
│   │   │   └── .screen
│   │   │       └── #screen-content   ◄── ficha del pokémon seleccionado
│   │   └── .screen-lights
│   └── .dpad-area
│       ├── .dpad
│       └── .buttons-ab
│           ├── #btn-a    ◄── reproducir cry
│           └── .btn-b
│
├── .hinge
│
└── .pokedex-right
    ├── .list-screen-frame
    │   └── .list-screen
    │       ├── .search-bar
    │       │   └── #search           ◄── input de búsqueda
    │       └── #pokemon-list         ◄── grid de tarjetas
    │           └── .poke-card × 151
    └── .right-bottom
        └── .speaker
```

---

## Conceptos demostrados

| Concepto | Dónde se usa |
|----------|--------------|
| `fetch` + Promesas | `cargarLista`, `cargarResumen`, `cargarFicha` |
| `async / await` | Todas las funciones que hacen peticiones |
| `Promise.all` | Carga paralela de los 151 pokémon |
| `try / catch` | Manejo de errores en `cargarLista` y `cargarFicha` |
| `response.ok` | Verificación manual del código HTTP |
| Desestructuración | Extracción de campos del JSON de la API |
| Web Audio API | `new Audio(url).play()` para el cry |
| Manipulación del DOM | `createElement`, `innerHTML`, `classList` |
| Event listeners | `input` para el buscador, `click` para tarjetas y botón A |
