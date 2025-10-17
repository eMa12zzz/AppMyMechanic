document.addEventListener('DOMContentLoaded', function() {
    // Configuración base
    const API_URL = 'http://localhost:8080/api/auth/login';
    
    // Elementos del DOM
    const emailInput = document.getElementById('email');
    const passwordInput = document.getElementById('password');
    const loginButton = document.getElementById('loginButton');
    const loginForm = document.getElementById('loginForm');
    const togglePassword = document.getElementById('togglePassword');
    const loginMessage = document.getElementById('loginMessage');

    // Mostrar/ocultar contraseña
    if (togglePassword) {
        togglePassword.addEventListener('click', function() {
            if (passwordInput.type === 'password') {
                passwordInput.type = 'text';
                togglePassword.textContent = '🔒';
            } else {
                passwordInput.type = 'password';
                togglePassword.textContent = '👁️';
            }
        });
    }

    // Validación simple
    function validateForm() {
        const email = emailInput.value.trim();
        const password = passwordInput.value.trim();

        if (!email) {
            showMessage('Email es requerido', 'error');
            return false;
        }

        if (!password) {
            showMessage('Contraseña es requerida', 'error');
            return false;
        }

        return true;
    }

    // Mostrar mensajes
    function showMessage(message, type) {
        if (loginMessage) {
            loginMessage.textContent = message;
            loginMessage.className = `message ${type}`;
            loginMessage.style.display = 'block';
            
            if (type === 'error') {
                setTimeout(() => {
                    loginMessage.style.display = 'none';
                }, 5000);
            }
        } else {
            alert(`${type.toUpperCase()}: ${message}`);
        }
    }

    // Estado de carga
    function setLoading(loading) {
        if (loading) {
            loginButton.disabled = true;
            loginButton.textContent = 'Cargando...';
        } else {
            loginButton.disabled = false;
            loginButton.textContent = 'Iniciar Sesión';
        }
    }

    // 🔥 FUNCIÓN LOGIN MEJORADA - EXTRACT TOKEN DE LA RESPUESTA
    async function loginUser(email, password) {
        try {
            console.log('🔵 Enviando login:', { email, password });
            
            const response = await fetch(API_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    email: email,
                    contrasenaUsuario: password
                })
            });

            console.log('🟡 Status:', response.status);
            
            // Primero obtener el texto de la respuesta
            const responseText = await response.text();
            console.log('🟢 Respuesta del servidor (texto):', responseText);

            // Intentar parsear como JSON
            let responseData;
            try {
                responseData = JSON.parse(responseText);
                console.log('🟢 Respuesta del servidor (JSON):', responseData);
            } catch (e) {
                console.log('⚠️ La respuesta no es JSON, es texto:', responseText);
                responseData = { message: responseText };
            }

            if (response.ok) {
                console.log('✅ Login exitoso - Buscando token...');
                
                let token = null;
                
                // 🔥 BUSCAR TOKEN EN DIFERENTES LUGARES
                
                // 1. Buscar en responseData.token
                if (responseData.token) {
                    token = responseData.token;
                    console.log('🔐 Token encontrado en responseData.token');
                }
                // 2. Buscar en el texto de respuesta si no es JSON
                else if (responseText.includes('token')) {
                    const tokenMatch = responseText.match(/"token":"([^"]+)"/);
                    if (tokenMatch) {
                        token = tokenMatch[1];
                        console.log('🔐 Token encontrado en texto de respuesta');
                    }
                }
                // 3. Buscar en headers
                else {
                    const authHeader = response.headers.get('Authorization');
                    if (authHeader && authHeader.startsWith('Bearer ')) {
                        token = authHeader.substring(7);
                        console.log('🔐 Token encontrado en headers Authorization');
                    }
                }

                if (token) {
                    // 🔥 GUARDAR TOKEN EN localStorage
                    localStorage.setItem('authToken', token);
                    console.log('💾 Token guardado en localStorage:', token);
                    
                    // Guardar info del usuario si está disponible
                    if (responseData.user) {
                        localStorage.setItem('user', JSON.stringify(responseData.user));
                        console.log('👤 Info usuario guardada:', responseData.user);
                    }
                    
                    return { success: true, data: responseData };
                } else {
                    console.log('⚠️ No se encontró token en la respuesta');
                    console.log('📊 Respuesta completa:', {
                        headers: Object.fromEntries(response.headers),
                        body: responseData,
                        text: responseText
                    });
                    
                    return { 
                        success: false, 
                        error: 'Login exitoso pero no se recibió token' 
                    };
                }
            } else {
                return { 
                    success: false, 
                    error: responseData.error || responseData.message || `Error ${response.status}` 
                };
            }

        } catch (error) {
            console.log('🔴 Error de conexión:', error);
            return { 
                success: false, 
                error: 'No se pudo conectar al servidor. Verifica tu conexión.' 
            };
        }
    }

    // Manejar el envío del formulario
    if (loginForm) {
        loginForm.addEventListener('submit', async function(event) {
            event.preventDefault();
            
            if (!validateForm()) {
                return;
            }

            const email = emailInput.value.trim();
            const password = passwordInput.value.trim();

            setLoading(true);
            if (loginMessage) loginMessage.style.display = 'none';

            console.log('=== INICIANDO LOGIN ===');
            console.log('Email:', email);

            // EJECUTAR EL LOGIN
            const result = await loginUser(email, password);

            setLoading(false);

            if (result.success) {
                showMessage('¡Login exitoso! Redirigiendo...', 'success');
                console.log('✅ Redirigiendo a dashboard...');
                
                // Verificar que el token se guardó
                const savedToken = localStorage.getItem('authToken');
                console.log('🔍 Token guardado en localStorage:', savedToken ? 'SÍ' : 'NO');
                
                if (savedToken) {
                    console.log('🔐 Token length:', savedToken.length);
                }
                
                // Redirigir inmediatamente
                setTimeout(() => {
                    window.location.href = '../Empleado/index.html';
                }, 1000);
                
            } else {
                showMessage(result.error, 'error');
                console.log('❌ Error en login:', result.error);
            }
        });
    }

    // Manejar tecla Enter
    [emailInput, passwordInput].forEach(input => {
        if (input) {
            input.addEventListener('keypress', function(e) {
                if (e.key === 'Enter') {
                    if (loginForm) {
                        loginForm.dispatchEvent(new Event('submit'));
                    }
                }
            });
        }
    });

    console.log('✅ Sistema de login inicializado');
    console.log('📍 Endpoint:', API_URL);
    
    // 🔥 DEBUG: Mostrar token actual en localStorage
    console.log('🔍 Token actual en localStorage:', localStorage.getItem('authToken'));
});