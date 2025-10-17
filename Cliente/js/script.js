/* Script para Slider */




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

/* Alertas de la barra de navegación */

const button = document.querySelector('.Restriccion'),
      alertaBarraNavegacionContainer = document.querySelector('.alertaBarraNavegacionContainer'),
      alertaBarraNavegacionCerrar = document.getElementById('alertaBarraNavegacionCerrar'),
      progreso = document.querySelector('.progreso');

      button.addEventListener('click', () => {
          alertaBarraNavegacionContainer.classList.add('activa');
          progreso.classList.add('activa');

          setTimeout(() => {
              alertaBarraNavegacionContainer.classList.remove('activa');
          }, 5000);

          setTimeout(() => {
              progreso.classList.remove('activa');
          }, 5300);
      });

      alertaBarraNavegacionCerrar.addEventListener('click', () => {
          alertaBarraNavegacionContainer.classList.remove('activa');

          setTimeout(() => {
              progreso.classList.remove('activa');
          }, 5300);
      });
