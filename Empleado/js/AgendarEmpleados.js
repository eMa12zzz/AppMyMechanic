document.addEventListener("DOMContentLoaded", () => {
    // CONFIGURACIÓN DE APIS
    const API_CONFIG = {
        baseURL: 'http://localhost:8080',
        endpoints: {
            citasPaginado: '/citas/paginado',
            citas: '/citas/obtener',
            carrosPaginado: '/carros/paginado',
            carros: '/carros/obtener',
            actualizarCita: '/citas/actualizar_parcial',
            authMe: '/api/auth/me'
        }
    };

    let allAppointments = [];
    let useMockData = false;
    let currentUser = null;

    // Elementos del DOM
    const appointmentContainer = document.getElementById('citas-container');
    const searchInput = document.querySelector('.Busqueda');
    const loaderContainer = document.getElementById('loader-container');

    // --- HEADERS MEJORADOS - USA localStorage ---
    const getHeaders = () => {
        const headers = {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        };
        
        // 🔥 OBTENER TOKEN DE localStorage
        const token = localStorage.getItem('authToken');
        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
            console.log('🔐 Token encontrado en localStorage');
        } else {
            console.log('⚠️ No hay token en localStorage');
        }
        
        return headers;
    };

    // --- SISTEMA DE DATOS INTEGRADO ---
    const DataService = {
        async fetchIntegratedData() {
            console.log('🔄 Obteniendo datos de la API...');
            
            try {
                const headers = getHeaders();
                
                // 🔥 SIN credentials - usa Authorization header
                const citasResponse = await fetch(`${API_CONFIG.baseURL}${API_CONFIG.endpoints.citasPaginado}?page=0&size=100`, {
                    method: 'GET',
                    headers: headers
                });

                console.log('📋 Status citas:', citasResponse.status);

                if (citasResponse.status === 401) {
                    // Token expirado/inválido
                    localStorage.removeItem('authToken');
                    throw new Error('401: Token expirado o inválido');
                }

                if (!citasResponse.ok) {
                    throw new Error(`Error citas: ${citasResponse.status} - ${citasResponse.statusText}`);
                }

                const citasData = await citasResponse.json();
                console.log('📋 Citas obtenidas:', citasData);

                // Hacer lo mismo para carros
                const carrosResponse = await fetch(`${API_CONFIG.baseURL}${API_CONFIG.endpoints.carros}`, {
                    method: 'GET',
                    headers: headers
                });

                if (carrosResponse.status === 401) {
                    localStorage.removeItem('authToken');
                    throw new Error('401: Token expirado o inválido');
                }

                if (!carrosResponse.ok) {
                    throw new Error(`Error carros: ${carrosResponse.status} - ${carrosResponse.statusText}`);
                }

                const carrosData = await carrosResponse.json();
                console.log('🚗 Carros obtenidos:', carrosData);

                return this.integrateData(citasData, carrosData);

            } catch (error) {
                console.error('❌ Error obteniendo datos:', error);
                throw error;
            }
        },

        integrateData(citasPaginadoData, carrosData) {
            console.log('🔗 Integrando datos...');
            
            const carrosMap = new Map();
            if (carrosData && Array.isArray(carrosData)) {
                carrosData.forEach(carro => {
                    if (carro && carro.idCarro) {
                        carrosMap.set(carro.idCarro, carro);
                    }
                });
            }

            const citasArray = citasPaginadoData.content || citasPaginadoData || [];
            
            console.log(`📊 ${citasArray.length} citas a integrar`);
            
            const integratedData = citasArray.map(cita => this.createAppointmentObject(cita, carrosMap));
            return integratedData.filter(app => app !== null);
        },

        createAppointmentObject(cita, carrosMap) {
            if (!cita || !cita.idCita) {
                console.warn('⚠️ Cita inválida:', cita);
                return null;
            }

            const carroInfo = carrosMap.get(cita.idCarro) || {};
            const personaInfo = carroInfo.persona || {};
            
            return {
                idCita: cita.idCita,
                fechaCita: cita.citaFecha || cita.fechaCita,
                citaEstado: cita.citaEstado || cita.estado || 'pendiente',
                idCarro: cita.idCarro,
                carroMarca: carroInfo.marca || 'Marca no disponible',
                carroModelo: carroInfo.modelo || 'Modelo no disponible',
                carroColor: carroInfo.color || '',
                carroMatricula: carroInfo.matricula || '',
                carroKilometraje: carroInfo.kilometraje,
                clienteNombre: personaInfo.nombrePersona || personaInfo.nombre || 'Cliente',
                clienteApellido: personaInfo.apellido || '',
                idCliente: personaInfo.idPersona
            };
        },

        async updateAppointmentStatus(idCita, nuevoEstado) {
            console.log(`🔄 Actualizando cita ${idCita} a: ${nuevoEstado}`);
            
            try {
                const response = await fetch(`${API_CONFIG.baseURL}${API_CONFIG.endpoints.actualizarCita}/${idCita}`, {
                    method: 'PATCH',
                    headers: getHeaders(),
                    body: JSON.stringify({
                        citaEstado: nuevoEstado
                    })
                });

                if (response.status === 401) {
                    localStorage.removeItem('authToken');
                    throw new Error('401: Token expirado o inválido');
                }

                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
                }

                const updatedCita = await response.json();
                console.log('✅ Cita actualizada en servidor:', updatedCita);
                return updatedCita;

            } catch (error) {
                console.error('❌ Error actualizando cita:', error);
                
                if (useMockData) {
                    console.log('🎮 Simulando actualización en modo demo');
                    return { idCita, citaEstado: nuevoEstado };
                }
                
                throw error;
            }
        }
    };

    // --- MANEJO DE ERRORES ---
    const ErrorHandler = {
        handleFetchError(error, container) {
            console.error('Error:', error);
            if (!container) return;
            
            this.hideLoader();
            
            if (error.message.includes('401') || error.message.includes('No autorizado')) {
                this.showAuthError(container);
            } else if (error.message.includes('Failed to fetch') || error.message.includes('ERR_CONNECTION_REFUSED')) {
                this.showConnectionError(container);
            } else if (error.message.includes('404')) {
                this.showNotFoundError(container);
            } else {
                this.showGenericError(container, error.message);
            }
        },

        showAuthError(container) {
            container.innerHTML = `
                <div class="alerta-citas warning">
                    <div class="error-icon">
                        <ion-icon name="lock-closed-outline"></ion-icon>
                    </div>
                    <p class="sin-citas">Autenticación Requerida</p>
                    <p class="error-detail">El servidor requiere autenticación para acceder a los datos.</p>
                    <div class="error-actions">
                        <button type="button" class="btn btn-primary" onclick="window.fetchAppointments()">
                            <ion-icon name="refresh-outline"></ion-icon>
                            Reintentar Conexión
                        </button>
                        <button type="button" class="btn btn-success" onclick="window.switchToDemoMode()">
                            <ion-icon name="play-circle-outline"></ion-icon>
                            Usar Datos de Ejemplo
                        </button>
                    </div>
                </div>
            `;
        },

        showConnectionError(container) {
            container.innerHTML = `
                <div class="alerta-citas error">
                    <div class="error-icon">
                        <ion-icon name="server-outline"></ion-icon>
                    </div>
                    <p class="sin-citas">Servidor No Disponible</p>
                    <p class="error-detail">No se puede conectar al servidor backend.</p>
                    <div class="error-actions">
                        <button type="button" class="btn btn-primary" onclick="window.fetchAppointments()">
                            <ion-icon name="refresh-outline"></ion-icon>
                            Reintentar
                        </button>
                        <button type="button" class="btn btn-success" onclick="window.switchToDemoMode()">
                            <ion-icon name="play-circle-outline"></ion-icon>
                            Usar Datos de Ejemplo
                        </button>
                    </div>
                </div>
            `;
        },

        showNotFoundError(container) {
            container.innerHTML = `
                <div class="alerta-citas warning">
                    <div class="error-icon">
                        <ion-icon name="search-outline"></ion-icon>
                    </div>
                    <p class="sin-citas">Recurso No Encontrado</p>
                    <p class="error-detail">Los endpoints de la API no están disponibles.</p>
                    <div class="error-actions">
                        <button type="button" class="btn btn-success" onclick="window.switchToDemoMode()">
                            <ion-icon name="play-circle-outline"></ion-icon>
                            Usar Datos de Ejemplo
                        </button>
                    </div>
                </div>
            `;
        },

        showGenericError(container, message) {
            container.innerHTML = `
                <div class="alerta-citas error">
                    <div class="error-icon">
                        <ion-icon name="alert-circle-outline"></ion-icon>
                    </div>
                    <p class="sin-citas">Error Inesperado</p>
                    <p class="error-detail">${message}</p>
                    <div class="error-actions">
                        <button type="button" class="btn btn-primary" onclick="window.fetchAppointments()">
                            <ion-icon name="refresh-outline"></ion-icon>
                            Reintentar
                        </button>
                        <button type="button" class="btn btn-success" onclick="window.switchToDemoMode()">
                            <ion-icon name="play-circle-outline"></ion-icon>
                            Usar Datos de Ejemplo
                        </button>
                    </div>
                </div>
            `;
        },

        showLoader() {
            if (loaderContainer) loaderContainer.style.display = 'flex';
        },

        hideLoader() {
            if (loaderContainer) loaderContainer.style.display = 'none';
        }
    };

    // --- DATOS DE DEMOSTRACIÓN ---
    function getDemoAppointments() {
        const today = new Date();
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);
        
        const nextWeek = new Date(today);
        nextWeek.setDate(nextWeek.getDate() + 7);
        
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);

        return [
            {
                idCita: 1,
                clienteNombre: "Juan Carlos",
                clienteApellido: "Pérez Rodríguez",
                carroMarca: "Toyota",
                carroModelo: "Corolla 2023",
                carroColor: "Rojo",
                carroMatricula: "ABC-123",
                carroKilometraje: 15000,
                fechaCita: new Date(today.setHours(10, 0, 0, 0)).toISOString(),
                citaEstado: "pendiente",
                telefono: "555-0101",
                servicios: ["Cambio de aceite", "Rotación de llantas"]
            },
            {
                idCita: 2,
                clienteNombre: "María Elena",
                clienteApellido: "González López",
                carroMarca: "Honda",
                carroModelo: "Civic 2022",
                carroColor: "Azul Marino",
                carroMatricula: "XYZ-789",
                carroKilometraje: 22000,
                fechaCita: new Date(today.setHours(14, 30, 0, 0)).toISOString(),
                citaEstado: "en_progreso",
                telefono: "555-0102",
                servicios: ["Frenos", "Alineación"]
            },
            {
                idCita: 3,
                clienteNombre: "Carlos Alberto",
                clienteApellido: "Martínez Sánchez",
                carroMarca: "Nissan",
                carroModelo: "Sentra 2021",
                carroColor: "Blanco",
                carroMatricula: "DEF-456",
                carroKilometraje: 18500,
                fechaCita: new Date(tomorrow.setHours(9, 0, 0, 0)).toISOString(),
                citaEstado: "pendiente",
                telefono: "555-0103",
                servicios: ["Revisión general"]
            },
            {
                idCita: 4,
                clienteNombre: "Ana Patricia",
                clienteApellido: "Ramírez Cruz",
                carroMarca: "Ford",
                carroModelo: "Focus 2020",
                carroColor: "Negro",
                carroMatricula: "GHI-789",
                carroKilometraje: 32000,
                fechaCita: new Date(tomorrow.setHours(11, 30, 0, 0)).toISOString(),
                citaEstado: "pendiente",
                telefono: "555-0104",
                servicios: ["Cambio de bujías", "Filtro de aire"]
            },
            {
                idCita: 5,
                clienteNombre: "Roberto Antonio",
                clienteApellido: "Silva Mendoza",
                carroMarca: "Chevrolet",
                carroModelo: "Spark 2021",
                carroColor: "Gris",
                carroMatricula: "JKL-012",
                carroKilometraje: 28000,
                fechaCita: new Date(nextWeek.setHours(15, 0, 0, 0)).toISOString(),
                citaEstado: "pendiente",
                telefono: "555-0105",
                servicios: ["Cambio de correa", "Líquido de frenos"]
            }
        ];
    }

    // --- FUNCIÓN SWITCH TO DEMO MODE ---
    function switchToDemoMode() {
        console.log('🎮 Activando modo demo...');
        useMockData = true;
        allAppointments = getDemoAppointments();
        renderAppointments(allAppointments);
        
        if (appointmentContainer) {
            const indicator = document.createElement('div');
            indicator.className = 'demo-indicator';
            indicator.innerHTML = `
                <div class="mode-indicator">
                    <ion-icon name="code-slash-outline"></ion-icon>
                    Modo Demo - Datos de Ejemplo
                </div>
            `;
            appointmentContainer.prepend(indicator);
        }
        
        showNotification('Modo demo activado. Usando datos de ejemplo.', 'success');
    }

    function showNotification(message, type = 'info') {
        const existingNotification = document.querySelector('.notification');
        if (existingNotification) {
            existingNotification.remove();
        }

        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.innerHTML = `
            <ion-icon name="${type === 'success' ? 'checkmark-circle' : 
                              type === 'error' ? 'alert-circle' : 
                              'information-circle'}"></ion-icon>
            ${message}
        `;
        
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.remove();
        }, 4000);
    }

    // --- RENDERIZADO DE CITAS ---
    function renderAppointments(appointments) {
        if (!appointmentContainer) return;

        appointmentContainer.innerHTML = '';

        if (!appointments || appointments.length === 0) {
            appointmentContainer.innerHTML = `
                <div class="alerta-citas info">
                    <div class="info-icon">
                        <ion-icon name="calendar-outline"></ion-icon>
                    </div>
                    <p class="sin-citas">No hay citas programadas</p>
                    <p class="info-detail">No se encontraron citas para mostrar.</p>
                    <div class="error-actions">
                        <button type="button" class="btn btn-success" onclick="window.switchToDemoMode()">
                            <ion-icon name="play-circle-outline"></ion-icon>
                            Usar Datos de Ejemplo
                        </button>
                    </div>
                </div>
            `;
            return;
        }

        appointments.forEach(appointment => {
            const card = createAppointmentCard(appointment);
            appointmentContainer.appendChild(card);
        });

        setupStatusButtons();
    }

    function createAppointmentCard(appointment) {
        const card = document.createElement('div');
        card.className = 'CitasTarjeta';
        card.setAttribute('data-id', appointment.idCita);
        card.setAttribute('data-status', appointment.citaEstado);

        card.innerHTML = `
            <div class="DetallesCitas">
                <div class="cliente-info">
                    <p class="cliente-nombre">
                        <strong>Cliente:</strong> 
                        ${appointment.clienteNombre} ${appointment.clienteApellido}
                    </p>
                    <p class="vehiculo-info">
                        <strong>Vehículo:</strong> 
                        ${appointment.carroMarca} ${appointment.carroModelo}
                    </p>
                    <div class="vehiculo-detalles">
                        <span class="detalle-item color">${appointment.carroColor || 'Sin color'}</span>
                        <span class="detalle-item matricula">${appointment.carroMatricula || 'Sin matrícula'}</span>
                        <span class="detalle-item kilometraje">${appointment.carroKilometraje ? appointment.carroKilometraje + ' km' : 'Sin km'}</span>
                    </div>
                    <p class="fecha-info">
                        <strong>Fecha:</strong> 
                        ${formatDate(appointment.fechaCita)}
                    </p>
                </div>
                <div class="progress-container">
                    <div class="progress-bar-container">
                        <div class="progress-bar-fill" data-id="${appointment.idCita}"></div>
                    </div>
                    <span class="progress-text" data-id="${appointment.idCita}">
                        ${getStatusText(appointment.citaEstado)}
                    </span>
                </div>
            </div>
            <div class="acciones-cita">
                <div class="BotonProgreso">
                    <button type="button" class="status-btn btn-progress" data-status="en_progreso" data-id="${appointment.idCita}">
                        <ion-icon name="time-outline"></ion-icon>
                        En progreso
                    </button>
                </div>
                <div class="BotonTerminado">
                    <button type="button" class="status-btn btn-complete" data-status="finalizado" data-id="${appointment.idCita}">
                        <ion-icon name="checkmark-circle-outline"></ion-icon>
                        Terminado
                    </button>
                </div>
            </div>
        `;

        updateProgressBar(appointment.idCita, appointment.citaEstado);
        return card;
    }

    function updateProgressBar(id, status) {
        const progressBar = document.querySelector(`.progress-bar-fill[data-id="${id}"]`);
        const progressText = document.querySelector(`.progress-text[data-id="${id}"]`);
        
        if (!progressBar || !progressText) return;

        const statusConfig = {
            'pendiente': { width: '0%', color: '#6c757d' },
            'en_progreso': { width: '50%', color: '#007bff' },
            'finalizado': { width: '100%', color: '#28a745' },
            'cancelado': { width: '100%', color: '#dc3545' }
        };

        const config = statusConfig[status] || statusConfig.pendiente;
        progressBar.style.width = config.width;
        progressBar.style.backgroundColor = config.color;
    }

    function formatDate(dateString) {
        if (!dateString) return 'No especificada';
        try {
            const date = new Date(dateString);
            return date.toLocaleDateString('es-ES', {
                year: 'numeric',
                month: 'long', 
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
        } catch (error) {
            return dateString;
        }
    }

    function getStatusText(status) {
        const statusMap = {
            'pendiente': 'Pendiente',
            'en_progreso': 'En Progreso',
            'finalizado': 'Finalizado',
            'cancelado': 'Cancelado'
        };
        return statusMap[status] || status;
    }

    // --- MANEJO DE ESTADOS ---
    function setupStatusButtons() {
        document.querySelectorAll('.status-btn').forEach(button => {
            button.addEventListener('click', handleStatusUpdate);
        });
    }

    async function handleStatusUpdate(event) {
        const button = event.currentTarget;
        const idCita = button.getAttribute('data-id');
        const newStatus = button.getAttribute('data-status');
        
        if (!idCita) return;

        const originalHTML = button.innerHTML;
        button.disabled = true;
        button.innerHTML = `<ion-icon name="sync-outline"></ion-icon> Actualizando...`;
        
        try {
            await DataService.updateAppointmentStatus(idCita, newStatus);
            
            const index = allAppointments.findIndex(app => app.idCita == idCita);
            if (index !== -1) {
                allAppointments[index].citaEstado = newStatus;
                updateProgressBar(idCita, newStatus);
                button.closest('.CitasTarjeta')?.setAttribute('data-status', newStatus);
            }
            
            button.innerHTML = `<ion-icon name="checkmark-outline"></ion-icon> Actualizado!`;
            showNotification(`Cita actualizada a: ${getStatusText(newStatus)}`, 'success');
            
            setTimeout(() => {
                button.innerHTML = originalHTML;
                button.disabled = false;
            }, 1500);
            
        } catch (error) {
            console.error('Error actualizando estado:', error);
            button.innerHTML = `<ion-icon name="alert-circle-outline"></ion-icon> Error`;
            
            if (error.message.includes('401')) {
                showNotification('No se pudo actualizar: Se requiere autenticación', 'error');
            } else {
                showNotification('Error al actualizar la cita', 'error');
            }
            
            setTimeout(() => {
                button.innerHTML = originalHTML;
                button.disabled = false;
            }, 2000);
        }
    }

    // --- BÚSQUEDA ---
    function setupSearch() {
        if (!searchInput) return;
        
        let searchTimeout;
        searchInput.addEventListener('input', (event) => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                const query = event.target.value.toLowerCase().trim();
                filterAppointments(query);
            }, 300);
        });
    }

    function filterAppointments(query) {
        if (!query) {
            renderAppointments(allAppointments);
            return;
        }
        
        const filtered = allAppointments.filter(app => 
            app.clienteNombre?.toLowerCase().includes(query) ||
            app.clienteApellido?.toLowerCase().includes(query) ||
            app.carroMarca?.toLowerCase().includes(query) ||
            app.carroModelo?.toLowerCase().includes(query) ||
            app.carroMatricula?.toLowerCase().includes(query) ||
            app.citaEstado?.toLowerCase().includes(query)
        );
        
        renderAppointments(filtered);
    }

    // --- FUNCIÓN PRINCIPAL ---
    async function fetchAppointments() {
        ErrorHandler.showLoader();
        
        try {
            // Verificar si hay token primero
            const token = localStorage.getItem('authToken');
            if (!token) {
                throw new Error('401: No autenticado - Token no encontrado');
            }
            
            // INTENTAR CARGAR DATOS REALES
            allAppointments = await DataService.fetchIntegratedData();
            console.log('✅ Datos obtenidos de la API:', allAppointments);
            useMockData = false;
            renderAppointments(allAppointments);
            
            showNotification(`Cargadas ${allAppointments.length} citas desde el servidor`, 'success');
            
        } catch (error) {
            console.error('❌ Error obteniendo citas:', error);
            
            if (error.message.includes('401')) {
                console.log('🔐 Mostrando opciones por falta de autenticación...');
                if (appointmentContainer) {
                    appointmentContainer.innerHTML = `
                        <div class="alerta-citas warning">
                            <div class="error-icon">
                                <ion-icon name="lock-closed-outline"></ion-icon>
                            </div>
                            <p class="sin-citas">Autenticación Requerida</p>
                            <p class="error-detail">Las citas reales requieren autenticación.</p>
                            <p class="error-detail">Puedes usar datos de ejemplo para continuar.</p>
                            <div class="error-actions">
                                <button type="button" class="btn btn-success" onclick="window.switchToDemoMode()">
                                    <ion-icon name="play-circle-outline"></ion-icon>
                                    Usar Datos de Ejemplo
                                </button>
                            </div>
                        </div>
                    `;
                }
            } else {
                ErrorHandler.handleFetchError(error, appointmentContainer);
            }
        } finally {
            ErrorHandler.hideLoader();
        }
    }

    // --- INICIALIZACIÓN ---
    async function init() {
        console.log('🚀 Iniciando sistema de gestión de citas...');
        console.log('📡 Conectando a:', API_CONFIG.baseURL);
        
        setupSearch();
        
        console.log('📋 Intentando cargar datos reales...');
        await fetchAppointments();
        
        // Si no hay citas después de 3 segundos, activar demo automáticamente
        setTimeout(() => {
            if ((!allAppointments || allAppointments.length === 0) && !useMockData) {
                console.log('🕒 No se cargaron citas, activando demo automáticamente...');
                switchToDemoMode();
            }
        }, 3000);
    }

    // --- ESTILOS ADICIONALES ---
    const additionalStyles = `
        .alerta-citas {
            padding: 30px 20px;
            border-radius: 15px;
            margin: 20px auto;
            max-width: 500px;
            text-align: center;
            box-shadow: 0 4px 15px rgba(0,0,0,0.1);
        }
        
        .alerta-citas.error {
            background: #f8d7da;
            color: #721c24;
            border: 1px solid #f5c6cb;
        }
        
        .alerta-citas.info {
            background: #d1ecf1;
            color: #0c5460;
            border: 1px solid #bee5eb;
        }
        
        .alerta-citas.warning {
            background: #fff3cd;
            color: #856404;
            border: 1px solid #ffeeba;
        }
        
        .error-icon, .info-icon {
            font-size: 3em;
            margin-bottom: 15px;
        }
        
        .sin-citas {
            font-size: 1.2em;
            font-weight: bold;
            margin-bottom: 10px;
        }
        
        .error-detail, .info-detail {
            margin-bottom: 10px;
            opacity: 0.8;
            line-height: 1.4;
        }
        
        .error-actions {
            display: flex;
            gap: 10px;
            justify-content: center;
            margin-top: 20px;
            flex-wrap: wrap;
        }
        
        .btn {
            padding: 10px 20px;
            border: none;
            border-radius: 8px;
            cursor: pointer;
            display: inline-flex;
            align-items: center;
            gap: 8px;
            transition: all 0.2s;
            font-weight: 500;
            text-decoration: none;
        }
        
        .btn-primary {
            background: #007bff;
            color: white;
        }
        
        .btn-success {
            background: #28a745;
            color: white;
        }
        
        .btn:hover {
            opacity: 0.9;
            transform: translateY(-2px);
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        }
        
        .demo-indicator {
            margin-bottom: 20px;
        }
        
        .mode-indicator {
            padding: 12px 20px;
            background: #ffc107;
            color: #856404;
            border-radius: 25px;
            font-size: 14px;
            font-weight: bold;
            display: inline-flex;
            align-items: center;
            gap: 8px;
            box-shadow: 0 2px 10px rgba(255,193,7,0.3);
        }
        
        .vehiculo-detalles {
            display: flex;
            gap: 10px;
            margin: 10px 0;
            flex-wrap: wrap;
        }
        
        .detalle-item {
            padding: 5px 10px;
            background: #f8f9fa;
            border-radius: 15px;
            font-size: 0.8em;
            color: #495057;
            border: 1px solid #dee2e6;
            font-weight: 500;
        }
        
        .notification {
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 15px 20px;
            border-radius: 10px;
            color: white;
            display: flex;
            align-items: center;
            gap: 10px;
            z-index: 1000;
            animation: slideIn 0.3s ease;
            box-shadow: 0 4px 15px rgba(0,0,0,0.2);
            max-width: 400px;
        }
        
        .notification.success {
            background: #28a745;
        }
        
        .notification.error {
            background: #dc3545;
        }
        
        .notification.info {
            background: #17a2b8;
        }
        
        @keyframes slideIn {
            from { transform: translateX(100%); opacity: 0; }
            to { transform: translateX(0); opacity: 1; }
        }
        
        .progress-bar-container {
            background: #e9ecef;
            border-radius: 10px;
            height: 8px;
            overflow: hidden;
            margin: 10px 0;
        }
        
        .progress-bar-fill {
            height: 100%;
            border-radius: 10px;
            transition: all 0.3s ease;
        }
        
        .progress-text {
            font-size: 0.9em;
            font-weight: 500;
            display: block;
            text-align: center;
        }
    `;
    
    const styleSheet = document.createElement('style');
    styleSheet.textContent = additionalStyles;
    document.head.appendChild(styleSheet);

    // --- HACER FUNCIONES GLOBALES ---
    window.fetchAppointments = fetchAppointments;
    window.switchToDemoMode = switchToDemoMode;

    // --- INICIAR APLICACIÓN ---
    init();

    console.log('🔍 DEBUG - Token en localStorage:', localStorage.getItem('authToken'));
console.log('🔍 DEBUG - ¿Token existe?:', localStorage.getItem('authToken') ? 'SÍ' : 'NO');
});