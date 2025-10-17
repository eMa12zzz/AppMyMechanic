document.addEventListener('DOMContentLoaded', () => {
    const passwordInput = document.getElementById('password');
    const loginButton = document.getElementById('loginButton');
    const emailInput = document.getElementById('email');

    if (loginButton && emailInput && passwordInput) {
        loginButton.addEventListener('click', async (event) => {
            event.preventDefault();

            const email = emailInput.value.trim();
            const contrasenaUsuario = passwordInput.value.trim();

            if (email === '') {
                alert('El correo electrónico es obligatorio.');
                emailInput.focus();
                return;
            }

            if (contrasenaUsuario === '') {
                alert('La contraseña es obligatoria.');
                passwordInput.focus();
                return;
            }

            const Api_url = 'http://localhost:8080/api/auth/login';
            try {
                console.log('🔵 ENVIANDO LOGIN:', { email, contrasenaUsuario });

                const response = await fetch(Api_url, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    credentials: 'include',
                    body: JSON.stringify({
                        email: email,
                        contrasenaUsuario: contrasenaUsuario
                    }),
                });

                console.log('🟡 STATUS:', response.status);
                console.log('🟡 HEADERS:', response.headers);

                const responseText = await response.text();
                console.log('🟢 RESPUESTA:', responseText);

                if (response.ok) {
                    alert('¡Login exitoso!');
                    window.location.href = 'MenuSeccionEmpleado.html';
                } else {
                    alert('Error: ' + responseText);
                }
            } catch (error) {
                console.error('🔴 ERROR DE RED:', error);
                alert('Error de conexión. Verifica: 1) Servidor Spring ejecutándose 2) CORS configurado');
            }
        });
    }
});