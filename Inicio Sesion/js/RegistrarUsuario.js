document.addEventListener('DOMContentLoaded', function () {
    // --- Elementos del Formulario y Modal ---
    const nombreInput = document.getElementById('nombre');
    const correoInput = document.getElementById('correo');
    const contrasenaInput = document.getElementById('contrasena');
    const registerButton = document.getElementById('register-button');
    const openCarModalButton = document.getElementById('open-car-modal');

    if (!nombreInput || !correoInput || !contrasenaInput || !registerButton || !openCarModalButton) {
        console.error('ERROR: Uno o más elementos del formulario clave no se encontraron en el HTML. Verifica los IDs.');
        return;
    }

    // --- Modal ---
    const carModal = document.getElementById('car-modal');
    const closeModalButton = document.querySelector('.close-button');
    const saveCarSelectionButton = document.getElementById('save-car-selection');
    const marcaVehiculoSelect = document.getElementById('marca-vehiculo');
    const modeloVehiculoSelect = document.getElementById('modelo-vehiculo');
    const vehiculoSeleccionadoDisplay = document.getElementById('vehiculo-seleccionado-display');

    let selectedCar = { marca: '', modelo: '' };

    const carList = {
        "Audi": ["A3", "A4", "A6", "Q3", "Q5", "Q7"],
        "BMW": ["Serie 1", "Serie 3", "Serie 5", "X1", "X3", "X5"],
        "Mercedes-Benz": ["Clase A", "Clase C", "Clase E", "GLC", "GLE"],
        "Volkswagen": ["Gol", "Polo", "Virtus", "T-Cross", "Tiguan", "Amarok"],
        "Chevrolet": ["Onix", "Aveo", "Spark", "Tracker", "Equinox", "Silverado"],
        "Nissan": ["Versa", "Sentra", "Kicks", "Frontier", "X-Trail"],
        "Ford": ["Ka", "Fiesta", "Focus", "Ecosport", "Ranger", "F-150"],
        "Toyota": ["Corolla", "Yaris", "Hilux", "RAV4", "Fortuner"],
        "Hyundai": ["Grand i10", "Accent", "Creta", "Tucson", "Santa Fe"],
        "Kia": ["Picanto", "Rio", "Cerato", "Sportage", "Sorento"],
        "Renault": ["Kwid", "Sandero", "Logan", "Duster", "Captur"],
        "Honda": ["City", "Civic", "HR-V", "CR-V", "Pilot"],
        "Mazda": ["2", "3", "CX-30", "CX-5"],
        "Suzuki": ["Swift", "Ignis", "Vitara", "Jimny"]
    };

    function populateMarcas() {
        marcaVehiculoSelect.innerHTML = '<option value="">Seleccione una Marca</option>';
        for (const marca in carList) {
            const option = document.createElement('option');
            option.value = marca;
            option.textContent = marca;
            marcaVehiculoSelect.appendChild(option);
        }
    }

    function populateModelos() {
        modeloVehiculoSelect.innerHTML = '<option value="">Seleccione un Modelo</option>';
        const selectedMarca = marcaVehiculoSelect.value;
        if (selectedMarca && carList[selectedMarca]) {
            carList[selectedMarca].forEach(modelo => {
                const option = document.createElement('option');
                option.value = modelo;
                option.textContent = modelo;
                modeloVehiculoSelect.appendChild(option);
            });
        }
    }

    function validateForm() {
        const nombre = nombreInput.value.trim();
        const correo = correoInput.value.trim();
        const contrasena = contrasenaInput.value;
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (nombre.length < 2) {
            Swal.fire({ icon: 'error', title: 'Nombre inválido', text: 'El nombre debe tener al menos 2 caracteres.' });
            return false;
        }
        if (!emailRegex.test(correo)) {
            Swal.fire({ icon: 'error', title: 'Correo inválido', text: 'Ingrese un correo electrónico válido.' });
            return false;
        }
        if (contrasena.length < 8) {
            Swal.fire({ icon: 'error', title: 'Contraseña débil', text: 'La contraseña debe tener al menos 8 caracteres.' });
            return false;
        }
        if (!selectedCar.marca || !selectedCar.modelo) {
            Swal.fire({ icon: 'warning', title: 'Vehículo no seleccionado', text: 'Seleccione su vehículo.' });
            return false;
        }
        return true;
    }

    async function registerUser() {
        if (!validateForm()) return;

        const bodyData = {
            nombre: nombreInput.value.trim(),
            correo: correoInput.value.trim(),
            contrasena: contrasenaInput.value,
            marcaVehiculo: selectedCar.marca,
            modeloVehiculo: selectedCar.modelo,
            rol: 'usuario'
        };

        registerButton.disabled = true;
        registerButton.textContent = 'Registrando...';

        try {
            const response = await fetch('http://localhost:8080/usuarios/crear', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(bodyData)
            });

            const text = await response.text();
            let data = {};
            try {
                data = JSON.parse(text);
            } catch {
                data = { message: text };
            }

            if (response.ok) {
                Swal.fire({
                    icon: 'success',
                    title: '¡Registro Exitoso!',
                    text: 'Serás redirigido en breve.',
                    showConfirmButton: false,
                    timer: 2000
                }).then(() => window.location.href = 'registro-exitoso.html');
            } else {
                Swal.fire({
                    icon: 'error',
                    title: `Error ${response.status}`,
                    text: data.message || 'No autorizado o datos inválidos.',
                    confirmButtonText: 'Cerrar'
                });
            }
        } catch (error) {
            console.error('Error de conexión:', error);
            Swal.fire({
                icon: 'error',
                title: 'Error de conexión',
                text: 'No se pudo conectar con el servidor. Verifica que esté corriendo en http://localhost:8080.',
                confirmButtonText: 'Cerrar'
            });
        } finally {
            registerButton.disabled = false;
            registerButton.textContent = 'Registrar';
        }
    }

    // --- Eventos ---
    populateMarcas();
    marcaVehiculoSelect.addEventListener('change', populateModelos);
    openCarModalButton.addEventListener('click', () => carModal.classList.add('show'));
    closeModalButton.addEventListener('click', () => carModal.classList.remove('show'));

    saveCarSelectionButton.addEventListener('click', () => {
        const marca = marcaVehiculoSelect.value;
        const modelo = modeloVehiculoSelect.value;
        if (marca && modelo) {
            selectedCar = { marca, modelo };
            carModal.classList.remove('show');
            Swal.fire({ icon: 'success', title: '¡Vehículo seleccionado!', text: `Has seleccionado: ${marca} ${modelo}` });
            vehiculoSeleccionadoDisplay.textContent = `${marca} ${modelo}`;
        } else {
            Swal.fire({ icon: 'warning', title: 'Faltan campos', text: 'Seleccione marca y modelo.' });
        }
    });

    registerButton.addEventListener('click', (event) => {
        event.preventDefault();
        registerUser();
    });
});
