// === CONFIGURACIÓN GLOBAL ===
// URL de la API base para citas
const API_BASE_URL = 'http://localhost:8080/citas';
// URL para la lectura paginada (GET)
const API_PAGINADO = `${API_BASE_URL}/paginado`; 
// Número de tarjetas a mostrar por página
const CARDS_PER_PAGE = 3;
// Máximo de reintentos para la llamada a la API
const MAX_RETRIES = 3;

// URL de la página de inicio de sesión para redireccionar si no hay token
const LOGIN_PAGE_URL = 'index.html'; 

let currentPage = 0; // Página actual (0-based)
let totalPages = 0;
let allCitas = [];

// ---------------- Helper: Obtener encabezados con token de autorización ----------------
function getAuthHeaders(json = false) {
    const headers = { 'Accept': 'application/json' };
    if (json) headers['Content-Type'] = 'application/json';
    
    // *** Lógica de Autenticación: Leer el token de la sesión de login ***
    const token = localStorage.getItem('authToken'); 
    
    if (token) {
        // El token se adjunta usando el esquema Bearer
        console.log(`Token encontrado en localStorage. Longitud: ${token.length}. Adjuntando como Bearer.`);
        headers['Authorization'] = `Bearer ${token}`;
    } else {
        // Esta advertencia es normal si el usuario intenta acceder a la página sin login previo
        console.warn('ADVERTENCIA: No se encontró authToken en localStorage. El API probablemente devolverá un error 401.');
    }
    
    return headers;
}

// ---------------- Formato de fecha para mejor visualización ----------------
function formatFecha(isoString) {
    if (!isoString) return 'Fecha no disponible';
    const fecha = new Date(isoString);
    const opciones = {
        year: 'numeric', month: 'long', day: 'numeric',
        hour: '2-digit', minute: '2-digit'
    };
    // Asegura formato AM/PM correcto en español (reemplazando a. m./p. m. si es necesario)
    return fecha.toLocaleDateString('es-ES', opciones)
        .replace('a. m.', 'AM')
        .replace('p. m.', 'PM');
}

// ---------------- Muestra mensajes en el contenedor de citas ----------------
function mostrarMensajeEnContenedor(mensaje, detalle = '', isError = true) {
    const cont = document.getElementById('historial-citas');
    if (!cont) return console.error('No se encontró #historial-citas para mostrar mensajes.');
    
    // Limpiar spinner o contenido previo
    cont.innerHTML = ''; 

    const baseClass = isError ? 'bg-red-100 border-red-400 text-red-700' : 'bg-green-100 border-green-400 text-green-700';
    const title = isError ? 'Error de Sesión' : 'Éxito';
    
    const div = document.createElement('div');
    div.classList.add('alerta-citas', 'p-4', 'border', 'rounded-lg', 'mt-4');
    div.className += ` ${baseClass}`;
    div.setAttribute('role', 'alert');
    
    div.innerHTML = `
        <p class="font-bold text-lg">${title}: ${mensaje}</p>
        ${detalle ? `<pre class="mt-2 text-sm whitespace-pre-wrap">Detalle: ${detalle}</pre>` : ''}
    `;

    cont.appendChild(div);
}

// ---------------- Normaliza la respuesta paginada del API ----------------
function parsePaginatedResponse(respJson, fallbackPage = 0, fallbackSize = CARDS_PER_PAGE) {
    if (respJson && respJson.content) {
        // Formato estándar de Spring Data Page (o similar)
        return {
            content: respJson.content,
            totalPages: respJson.totalPages ?? 1,
            number: respJson.number ?? fallbackPage,
            totalElements: respJson.totalElements ?? respJson.content.length
        };
    }
    // Si la respuesta no tiene paginación pero es un array de citas
    if (Array.isArray(respJson)) {
        return {
            content: respJson,
            totalPages: Math.max(1, Math.ceil(respJson.length / fallbackSize)),
            number: fallbackPage,
            totalElements: respJson.length
        };
    }
    return { content: [], totalPages: 1, number: fallbackPage, totalElements: 0 };
}

// ---------------- LÓGICA CRUD: ELIMINAR CITA ----------------
async function eliminarCita(idCita) {
    // IMPORTANTE: NO USAR window.confirm() en entornos donde esté restringido el uso de modales.
    // Usaremos console.warn() para indicar que se debe reemplazar por un modal UI personalizado.
    console.warn("REEMPLAZAR: Usar un modal personalizado en lugar de window.confirm para eliminar.");
    const shouldDelete = confirm(`¿Estás seguro de que quieres eliminar la cita #${idCita}?`); // Se usa confirm() por ser un entorno de desarrollo.
    if (!shouldDelete) {
        return;
    }
    
    const url = `${API_BASE_URL}/eliminar/${idCita}`; 
    
    try {
        const response = await fetch(url, { 
            method: 'DELETE', 
            headers: getAuthHeaders(true) 
        });

        if (response.ok) {
            mostrarMensajeEnContenedor(`Cita #${idCita} eliminada con éxito.`, '', false); 
            // Recargar la página actual para actualizar la lista
            obtenerCitasDeAPI(currentPage); 
        } else if (response.status === 401) {
             // Manejo 401 sin redirección
             mostrarMensajeEnContenedor(
                'Acceso denegado (401).', 
                'Tu token de sesión no es válido o ha expirado. Por favor, vuelve a la página de login para iniciar sesión.'
            );
             localStorage.removeItem('authToken'); // Limpiar token expirado
             return;
        } else {
             const errorText = await response.text();
             mostrarMensajeEnContenedor(
                `Fallo al eliminar la cita #${idCita}. Status: ${response.status}`,
                errorText.substring(0, 100)
            );
        }
    } catch (err) {
        console.error(`Error de red al intentar eliminar la cita #${idCita}:`, err);
        mostrarMensajeEnContenedor('Error de conexión.', 'Asegúrate de que el API esté activo.');
    }
}


// ---------------- LÓGICA PRINCIPAL: Obtener citas del API con reintentos ----------------
async function obtenerCitasDeAPI(page = 0) {
    const contenedorHistorial = document.getElementById('historial-citas');
    if (!contenedorHistorial) {
        console.error("Error: No se encontró el elemento con el ID 'historial-citas' en el DOM.");
        return;
    }

    // Mostrar indicador de carga
    contenedorHistorial.innerHTML = `
        <div class="flex justify-center py-12">
            <svg class="animate-spin -ml-1 mr-3 h-8 w-8 text-blue-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <p class="text-center text-blue-600 font-semibold">Cargando historial de citas...</p>
        </div>
    `;

    const url = `${API_PAGINADO}?page=${page}&size=${CARDS_PER_PAGE}`;
    const headers = getAuthHeaders(); // Incluye el token
    let attempt = 0;

    while (attempt < MAX_RETRIES) {
        try {
            console.log(`GET ${url} - Intento ${attempt + 1}/${MAX_RETRIES}`);
            const response = await fetch(url, { headers: headers });

            if (!response.ok) {
                // Manejo específico del 401: Muestra error y detiene la ejecución (sin redirección)
                if (response.status === 401) {
                    mostrarMensajeEnContenedor(
                        'Acceso denegado (401).', 
                        'Tu token de sesión no es válido o ha expirado. Por favor, vuelve a la página de login para iniciar sesión.'
                    );
                    localStorage.removeItem('authToken');
                    return; // Detiene la ejecución aquí
                }
                
                const errorText = await response.text();
                throw new Error(`Respuesta HTTP no exitosa! Status: ${response.status}, Detalles: ${errorText.substring(0, 100)}...`);
            }

            const json = await response.json();
            const pag = parsePaginatedResponse(json, page, CARDS_PER_PAGE);
            
            allCitas = pag.content;
            totalPages = pag.totalPages;
            currentPage = pag.number;

            generarHistorial(allCitas);
            setupPaginationControls();
            return; 
        } catch (err) {
            console.error(`Intento ${attempt + 1} fallido:`, err.message);
            attempt++;
            
            if (attempt < MAX_RETRIES) {
                const delay = Math.pow(2, attempt) * 1000;
                await new Promise(resolve => setTimeout(resolve, delay));
            } else {
                mostrarMensajeEnContenedor(
                    'Error de conexión o de API.',
                    `Fallo después de ${MAX_RETRIES} intentos. Asegúrate de que el API (${API_PAGINADO}) esté activo. Detalle: ${err.message}`
                );
            }
        }
    }
}

// ---------------- VERIFICACIÓN DE AUTENTICACIÓN Y REDIRECCIÓN ----------------
function checkAuthAndRedirect() {
    const token = localStorage.getItem('authToken');
    if (!token) {
        mostrarMensajeEnContenedor(
            'Sesión Requerida.',
            'No se encontró un token de autenticación. Redirigiendo a la página de login...',
            true
        );
        // Redirigir después de un breve retraso para que el usuario vea el mensaje
        setTimeout(() => {
            window.location.href = LOGIN_PAGE_URL;
        }, 1500); 
        return false; // Indica que la autenticación falló
    }
    return true; // Indica que la autenticación es correcta
}


// ---------------- Generar tarjetas de citas (Vista de solo lectura + CRUD) ----------------
function generarHistorial(citas) {
    const contenedorHistorial = document.getElementById('historial-citas');
    contenedorHistorial.innerHTML = ''; // Limpiar el indicador de carga

    if (!citas || citas.length === 0) {
        contenedorHistorial.innerHTML = '<p class="text-center text-gray-500 py-8">No hay citas registradas en esta página.</p>';
        return;
    }

    citas.forEach(cita => {
        const idCita = cita.idCita ?? 'N/A';
        const divCita = document.createElement('div');
        divCita.classList.add('tarjeta-cita', 'p-6', 'bg-white', 'rounded-xl', 'shadow-md', 'border', 'border-gray-100', 'flex', 'flex-col', 'justify-between');

        let estadoClase = 'estado-desconocido';
        let estadoDisplay = 'Desconocido';
        
        // Define las clases de estado para el estilo visual
        switch (cita.citaEstado) {
            case 'en_proceso':
                estadoClase = 'bg-yellow-100 text-yellow-700';
                estadoDisplay = 'En proceso';
                break;
            case 'completado':
                estadoClase = 'bg-green-100 text-green-700';
                estadoDisplay = 'Completado';
                break;
            case 'cancelado':
                estadoClase = 'bg-red-100 text-red-700'; 
                estadoDisplay = 'Cancelado';
                break;
            default:
                estadoClase = 'bg-gray-100 text-gray-500';
                estadoDisplay = cita.citaEstado || 'Desconocido';
                break;
        }

        divCita.innerHTML = `
            <div>
                <div class="flex justify-between items-start mb-3">
                    <h3 class="text-xl font-semibold text-blue-700">Cita #${idCita}</h3>
                    <span class="px-2 py-1 ${estadoClase} rounded-full text-xs font-bold uppercase">${estadoDisplay}</span>
                </div>
                <p class="text-gray-700 font-medium mb-1">${cita.modelo ?? 'Modelo no especificado'}</p>
                <p class="text-sm text-gray-500 mb-4"><strong>Fecha:</strong> ${formatFecha(cita.citaFecha)}</p>
                <p class="text-xs text-gray-400">ID Carro: ${cita.idCarro ?? 'N/A'}</p>
            </div>
            <div class="mt-4 flex space-x-2">
                <button class="btn-crud bg-indigo-500 hover:bg-indigo-600 text-white font-semibold py-2 px-4 rounded-lg transition-colors duration-150 flex-1">
                    Editar
                </button>
                <button id="delete-btn-${idCita}" class="btn-crud bg-red-500 hover:bg-red-600 text-white font-semibold py-2 px-4 rounded-lg transition-colors duration-150 flex-1">
                    Eliminar
                </button>
            </div>
        `;

        contenedorHistorial.appendChild(divCita);

        // Adjuntar event listener al botón de eliminar
        if (idCita !== 'N/A') {
            document.getElementById(`delete-btn-${idCita}`).addEventListener('click', (e) => {
                e.preventDefault();
                eliminarCita(idCita);
            });
        }
    });
}

// ---------------- Configuración de los controles de paginación ----------------
function setupPaginationControls() {
    const prevButton = document.getElementById('prevBtn');
    const nextButton = document.getElementById('nextBtn');
    const paginationContainer = document.querySelector('.pagination'); 

    if (!prevButton || !nextButton || !paginationContainer) return;

    // 1. Localizar o crear el contenedor para los números de página (1, 2, 3...)
    let pageButtonsWrapper = document.getElementById('page-number-wrapper');
    if (!pageButtonsWrapper) {
        pageButtonsWrapper = document.createElement('div');
        pageButtonsWrapper.id = 'page-number-wrapper';
        pageButtonsWrapper.classList.add('flex', 'space-x-2', 'mx-2', 'items-center', 'justify-center'); 

        // Insertar el wrapper en el contenedor de paginación
        paginationContainer.insertBefore(pageButtonsWrapper, nextButton);
    }

    // 2. Limpiar botones dinámicos anteriores
    pageButtonsWrapper.innerHTML = '';
    const pages = Math.max(1, totalPages || 1);

    // 3. Generar nuevos botones
    for (let i = 0; i < pages; i++) {
        const pageBtn = document.createElement('button');
        pageBtn.textContent = (i + 1).toString();
        
        pageBtn.classList.add('pageBtn', 'w-10', 'h-10', 'rounded-lg', 'font-semibold', 'transition-colors', 'duration-200');
        
        if (i === currentPage) {
            pageBtn.classList.add('bg-blue-600', 'text-white', 'shadow-md'); 
        } else {
            pageBtn.classList.add('bg-gray-100', 'text-gray-700', 'hover:bg-gray-200');
        }

        pageBtn.addEventListener('click', () => {
            if (i !== currentPage) obtenerCitasDeAPI(i);
        });
        pageButtonsWrapper.appendChild(pageBtn);
    }

    // 4. Configurar botones Anterior/Siguiente
    prevButton.disabled = currentPage <= 0;
    nextButton.disabled = currentPage >= pages - 1;

    prevButton.onclick = () => {
        if (currentPage > 0) obtenerCitasDeAPI(currentPage - 1);
    };
    nextButton.onclick = () => {
        if (currentPage < pages - 1) obtenerCitasDeAPI(currentPage + 1);
    };
}

// ---------------- Inicialización al cargar la página ----------------
document.addEventListener('DOMContentLoaded', () => {
    // 1. Verificar si existe un token de sesión antes de intentar cargar datos
    if (checkAuthAndRedirect()) {
        // 2. Iniciar la carga de citas SÓLO si la autenticación inicial es exitosa
        obtenerCitasDeAPI(0);
    }
});

// Exportar a window para fácil acceso desde otros scripts (si es necesario)
window.obtenerCitasDeAPI = obtenerCitasDeAPI;
window.eliminarCita = eliminarCita; 
