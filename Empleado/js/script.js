/* Script para el modal de notificaciones */

const abrirModal = document.getElementById('abrir');
const cerrarModal = document.getElementById('cerrar');
const modalContainer = document.querySelector('.modalNotificacionesContainer');

abrirModal.addEventListener('click', () => {
    modalContainer.classList.add('mostrar');
    document.body.classList.add('modal-abierto'); 
});

cerrarModal.addEventListener('click', () => {
    modalContainer.classList.remove('mostrar');
    document.body.classList.remove('modal-abierto'); 
});

