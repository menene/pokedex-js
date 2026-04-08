const POKEAPI = 'https://pokeapi.co/api/v2';
const LIMIT = 151; // Primera generación

const screenContent = document.getElementById('screen-content');
const pokemonList   = document.getElementById('pokemon-list');
const searchInput   = document.getElementById('search');
const btnA          = document.getElementById('btn-a');

let allPokemon = [];
let selectedCard = null;
let currentCryUrl = null;

// ─── Inicialización ────────────────────────────────────────
async function init() {
    await cargarLista();
    searchInput.addEventListener('input', filtrarLista);
    btnA.addEventListener('click', reproducirCry);
}

// ─── Carga la lista de pokémon ─────────────────────────────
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

// ─── Carga los datos básicos de un pokémon ─────────────────
async function cargarResumen(url) {
    const response = await fetch(url);

    if (!response.ok) throw new Error(`Error HTTP: ${response.status}`);

    const data = await response.json();

    return {
        id:     data.id,
        name:   data.name,
        types:  data.types.map(t => t.type.name),
        sprite: data.sprites.front_default,
    };
}

// ─── Renderiza la lista ────────────────────────────────────
function renderizarLista(pokemones) {
    pokemonList.innerHTML = '';

    if (pokemones.length === 0) {
        pokemonList.innerHTML = '<p class="loading">Sin resultados</p>';
        return;
    }

    pokemones.forEach(pokemon => {
        const card = crearTarjeta(pokemon);
        pokemonList.appendChild(card);
    });
}

// ─── Crea una tarjeta de la lista ──────────────────────────
function crearTarjeta(pokemon) {
    const card = document.createElement('div');
    card.classList.add('poke-card');
    card.dataset.id = pokemon.id;

    const typeBadges = pokemon.types
        .map(t => `<span class="mini-type type-${t}">${t}</span>`)
        .join('');

    card.innerHTML = `
        <img class="mini-img" src="${pokemon.sprite}" alt="${pokemon.name}" />
        <span class="mini-id">#${String(pokemon.id).padStart(3, '0')}</span>
        <span class="mini-name">${pokemon.name}</span>
        <div class="mini-types">${typeBadges}</div>
    `;

    card.addEventListener('click', () => seleccionarPokemon(card, pokemon.id));
    return card;
}

// ─── Selecciona un pokémon y carga su ficha ────────────────
async function seleccionarPokemon(card, id) {
    if (selectedCard) selectedCard.classList.remove('selected');
    selectedCard = card;
    card.classList.add('selected');

    currentCryUrl = null;
    mostrarCargando();
    await cargarFicha(id);
}

// ─── Carga la ficha completa del pokémon ──────────────────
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

// ─── Renderiza la ficha en la pantalla izquierda ───────────
function renderizarFicha(ficha) {
    const typeBadges = ficha.types
        .map(t => `<span class="type-badge type-${t}">${t}</span>`)
        .join('');

    const statRows = ficha.stats.map(stat => {
        const pct = Math.min(100, Math.round((stat.value / 255) * 100));
        return `
            <div class="stat-row">
                <span class="stat-label">${abreviarStat(stat.name)}</span>
                <div class="stat-bar-bg">
                    <div class="stat-bar" style="width: ${pct}%"></div>
                </div>
                <span class="stat-value">${stat.value}</span>
            </div>
        `;
    }).join('');

    screenContent.innerHTML = `
        <div class="detail-card">
            <img class="poke-img" src="${ficha.sprite}" alt="${ficha.name}" />
            <span class="poke-id">#${String(ficha.id).padStart(3, '0')}</span>
            <span class="poke-name">${ficha.name}</span>
            <div class="types">${typeBadges}</div>
            <div class="stats">${statRows}</div>
        </div>
    `;
}

// ─── Reproduce el cry del pokémon seleccionado ────────────
function reproducirCry() {
    if (!currentCryUrl) return;
    const audio = new Audio(currentCryUrl);
    audio.play();
}

// ─── Pantalla de cargando ──────────────────────────────────
function mostrarCargando() {
    screenContent.innerHTML = '<p class="screen-loading">Cargando...</p>';
}

// ─── Pantalla de error ─────────────────────────────────────
function mostrarError(mensaje) {
    screenContent.innerHTML = `<p class="hint">Error: ${mensaje}</p>`;
}

// ─── Filtra la lista con el buscador ──────────────────────
function filtrarLista() {
    const query = searchInput.value.trim().toLowerCase();
    const filtrados = allPokemon.filter(p =>
        p.name.includes(query) ||
        String(p.id).includes(query)
    );
    renderizarLista(filtrados);
}

// ─── Abrevia nombres de estadísticas ──────────────────────
function abreviarStat(nombre) {
    const mapa = {
        'hp':              'HP',
        'attack':          'ATK',
        'defense':         'DEF',
        'special-attack':  'S.ATK',
        'special-defense': 'S.DEF',
        'speed':           'SPD',
    };
    return mapa[nombre] || nombre;
}

// ─── Arranque ─────────────────────────────────────────────
init();
