document.addEventListener('DOMContentLoaded', function() {
    const form = document.getElementById('registrationForm');
    const nameInput = document.getElementById('nombre');
    const emailInput = document.getElementById('correo');
    const passwordInput = document.getElementById('contrasena');
    const notificationElement = document.getElementById('notification');
    const registerButton = document.querySelector('.register-button');

    // Function to display a notification
    function showNotification(message, type = 'error') {
        notificationElement.textContent = message;
        notificationElement.className = `notification ${type}`;
        notificationElement.style.display = 'block';
    }

    // Function to hide the notification
    function hideNotification() {
        notificationElement.style.display = 'none';
    }

    // Main registration function
    async function registerUser() {
        const name = nameInput.value.trim();
        const email = emailInput.value.trim();
        const password = passwordInput.value;

        // Frontend validation
        if (name === '' || email === '' || password === '') {
            showNotification('All fields are required.');
            return;
        }

        if (!email.includes('@')) {
            showNotification('Please enter a valid email address.');
            return;
        }

        if (password.length < 6) {
            showNotification('Password must be at least 6 characters long.');
            return;
        }

        // Disable button to prevent multiple submissions
        registerButton.disabled = true;
        registerButton.textContent = 'Registering...';
        hideNotification();

        try {
            const response = await fetch('http://localhost:8080/usuarios/crear', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    nombreUsuario: name,
                    correoUsuario: email,
                    contrasenaUsuario: password,
                    rolUsuario: "cliente"
                })
            });

            if (response.ok) {
                Swal.fire({
                    icon: 'success',
                    title: 'Registration Successful!',
                    text: 'You will be redirected shortly.',
                    showConfirmButton: false,
                    timer: 2000
                }).then(() => {
                    window.location.href = '../Empleado/index.html'; // Adjust redirection as needed
                });
            } else {
                const errorData = await response.json();
                Swal.fire({
                    icon: 'error',
                    title: 'Registration Failed',
                    text: errorData.message || 'An unknown error occurred.',
                    confirmButtonText: 'OK'
                });
            }
        } catch (error) {
            console.error('Registration error:', error);
            Swal.fire({
                icon: 'error',
                title: 'Connection Error',
                text: 'Could not connect to the server. Please try again later.',
                confirmButtonText: 'OK'
            });
        } finally {
            // Re-enable button after response
            registerButton.disabled = false;
            registerButton.textContent = 'Registrar';
        }
    }

    // Attach the registration function to the form's submit event
    if (form) {
        form.addEventListener('submit', function(event) {
            event.preventDefault(); // Prevents the default form submission
            registerUser();
        });
    } else {
        // Fallback for the button outside the form
        if (registerButton) {
            registerButton.addEventListener('click', function(event) {
                event.preventDefault();
                registerUser();
            });
        }
    }
});