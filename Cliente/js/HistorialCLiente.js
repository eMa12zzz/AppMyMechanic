// HistorialEmpleado.js (restructurado)
// Base API (paginado)
const API_PAGINADO = 'http://localhost:8080/citas/paginado';
const CARDS_PER_PAGE = 3;

let currentPage = 0;    // 0-based (Spring style)
let totalPages = 0;
let allCitas = [];

// ---------------- Helper: headers (usa token si existe en localStorage) ----------------
function getAuthHeaders(json = false) {
    const headers = { 'Accept': 'application/json' };
    if (json) headers['Content-Type'] = 'application/json';
    const token = localStorage.getItem('authToken'); // opcional: si usás tokens
    if (token) headers['Authorization'] = `Bearer ${token}`;
    return headers;
}

// ---------------- Helper: formato fecha ----------------
function formatFecha(isoString) {
    if (!isoString) return 'Fecha no disponible';
    const fecha = new Date(isoString);
    const opciones = {
        year: 'numeric', month: 'long', day: 'numeric',
        hour: '2-digit', minute: '2-digit'
    };
    return fecha.toLocaleDateString('es-ES', opciones);
}

// ---------------- Mostrar errores / mensajes ----------------
function mostrarErrorEnContenedor(mensaje, detalle = '') {
    const cont = document.getElementById('historial-citas');
    if (!cont) return console.error('No se encontró #historial-citas para mostrar errores.');
    cont.innerHTML = `
        <div class="alerta-citas error">
            <p><strong>${mensaje}</strong></p>
            ${detalle ? `<pre style="white-space:pre-wrap">${detalle}</pre>` : ''}
        </div>
    `;
}

// ---------------- Manejar 401 ----------------
function handleUnauthorized() {
    console.warn('Respuesta 401 - no autorizado');
    mostrarErrorEnContenedor(
        'No autorizado. Inicia sesión para ver el historial de citas.',
        'HTTP 401 Unauthorized'
    );
    // Opcional: redirigir a login
    // window.location.href = '/login.html';
}

// ---------------- Parse response paginado o array ----------------
function parsePaginatedResponse(respJson, fallbackPage = 0, fallbackSize = CARDS_PER_PAGE) {
    if (Array.isArray(respJson)) {
        return {
            content: respJson,
            totalPages: Math.max(1, Math.ceil(respJson.length / fallbackSize)),
            number: fallbackPage,
            totalElements: respJson.length
        };
    }
    // Spring Page-like
    if (respJson && typeof respJson === 'object' && respJson.content) {
        return {
            content: respJson.content,
            totalPages: respJson.totalPages ?? 1,
            number: respJson.number ?? fallbackPage,
            totalElements: respJson.totalElements ?? (respJson.content.length || 0)
        };
    }
    // Otros formatos (por ejemplo {data: [...]})
    if (respJson && respJson.data && Array.isArray(respJson.data)) {
        return {
            content: respJson.data,
            totalPages: Math.max(1, Math.ceil(respJson.data.length / fallbackSize)),
            number: fallbackPage,
            totalElements: respJson.data.length
        };
    }
    // Fallback: tratar como array vacío
    return { content: [], totalPages: 1, number: fallbackPage, totalElements: 0 };
}

// ---------------- Obtener citas paginadas ----------------
async function obtenerCitasDeAPI(page = 0) {
    const contenedorHistorial = document.getElementById('historial-citas');
    if (!contenedorHistorial) {
        console.error("Error: No se encontró el elemento con el ID 'historial-citas' en el DOM.");
        return;
    }

    contenedorHistorial.innerHTML = '<p>Cargando historial de citas <span class="loader"></span></p>';

    const url = `${API_PAGINADO}?page=${page}&size=${CARDS_PER_PAGE}`;
    try {
        const resp = await fetch(url, {
            method: 'GET',
            credentials: 'include',
            headers: getAuthHeaders(false)
        });

        console.log('GET', url, '->', resp.status);

        if (resp.status === 401) {
            handleUnauthorized();
            return;
        }
        if (!resp.ok) {
            // Mostrar código y texto para depuración
            const texto = await resp.text().catch(() => '');
            throw new Error(`Error del servidor: ${resp.status} ${texto}`);
        }

        const json = await resp.json();
        const pag = parsePaginatedResponse(json, page, CARDS_PER_PAGE);
        allCitas = pag.content;
        totalPages = pag.totalPages;
        currentPage = pag.number;

        generarHistorial(allCitas);
        setupPaginationControls();

    } catch (err) {
        console.error('Error al obtener las citas:', err);
        mostrarErrorEnContenedor('No se pudo cargar el historial de citas. Intente de nuevo más tarde.', err.message || err);
    }
}

// ---------------- Generar tarjetas (DOM) ----------------
function generarHistorial(citas) {
    const contenedorHistorial = document.getElementById('historial-citas');
    contenedorHistorial.innerHTML = '';

    if (!citas || citas.length === 0) {
        contenedorHistorial.innerHTML = '<p>No hay citas registradas en esta página.</p>';
        return;
    }

    citas.forEach(cita => {
        const divCita = document.createElement('div');
        divCita.classList.add('tarjeta-cita');

        let estadoClase = 'estado-desconocido';
        let estadoDisplay = 'Desconocido';
        switch (cita.citaEstado) {
            case 'en_proceso':
                estadoClase = 'estado-iniciado';
                estadoDisplay = 'En proceso';
                break;
            case 'completado':
                estadoClase = 'estado-completado';
                estadoDisplay = 'Completado';
                break;
        }

        // Estructura interna
        const inner = `
            <h3>Cita #${cita.idCita ?? 'N/A'} - ${cita.modelo ?? 'Modelo no especificado'}</h3>
            <p><strong>Fecha:</strong> ${formatFecha(cita.citaFecha)}</p>
            <p><strong>Estado:</strong> <span class="estado-cita ${estadoClase}">${estadoDisplay}</span></p>
            <p><strong>ID Carro:</strong> ${cita.idCarro ?? 'N/A'}</p>
        `;
        divCita.innerHTML = inner;

        // botones (con event listeners)
        const btnContenedor = document.createElement('div');
        btnContenedor.classList.add('btns-cita');

        const btnCompletar = document.createElement('button');
        btnCompletar.textContent = 'Marcar como completado';
        btnCompletar.addEventListener('click', () => actualizarCita(cita.idCita, { citaEstado: 'completado' }));

        const btnEliminar = document.createElement('button');
        btnEliminar.textContent = 'Eliminar';
        btnEliminar.addEventListener('click', () => eliminarCita(cita.idCita));

        btnContenedor.appendChild(btnCompletar);
        btnContenedor.appendChild(btnEliminar);
        divCita.appendChild(btnContenedor);

        contenedorHistorial.appendChild(divCita);
    });
}

// ---------------- Paginación (DOM) ----------------
function setupPaginationControls() {
    const prevButton = document.getElementById('prevBtn');
    const nextButton = document.getElementById('nextBtn');
    const pageButtonsContainer = document.querySelector('.pagination');

    if (!prevButton || !nextButton || !pageButtonsContainer) {
        console.error("Error: No se encontraron los elementos de paginación en el DOM.");
        return;
    }

    // limpiar botones anteriores
    pageButtonsContainer.querySelectorAll('.pageBtn').forEach(b => b.remove());

    // Si totalPages no está calculado, mínimo mostrar 1
    const pages = Math.max(1, totalPages || 1);

    for (let i = 0; i < pages; i++) {
        const pageBtn = document.createElement('button');
        pageBtn.textContent = (i + 1).toString();
        pageBtn.classList.add('pageBtn');
        if (i === currentPage) pageBtn.classList.add('active');

        pageBtn.addEventListener('click', () => {
            if (i === currentPage) return;
            obtenerCitasDeAPI(i);
        });
        // insertar antes del nextBtn para mantener orden
        pageButtonsContainer.insertBefore(pageBtn, nextButton);
    }

    prevButton.disabled = currentPage <= 0;
    nextButton.disabled = currentPage >= pages - 1;

    prevButton.onclick = () => {
        if (currentPage > 0) obtenerCitasDeAPI(currentPage - 1);
    };
    nextButton.onclick = () => {
        if (currentPage < pages - 1) obtenerCitasDeAPI(currentPage + 1);
    };
}

// ---------------- Init ----------------
document.addEventListener('DOMContentLoaded', () => {
    obtenerCitasDeAPI(0);
});

// Export por si querés llamar desde consola
window.obtenerCitasDeAPI = obtenerCitasDeAPI;
