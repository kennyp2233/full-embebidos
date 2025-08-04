// Inicializar Socket.IO
const socket = io();

// Variables globales
let stats = {
    usersToday: 0,
    transactionsToday: 0,
    revenueToday: 0,
    activeAlerts: 0
};

// Configurar moment.js en español
moment.locale('es');

// Elementos del DOM
const elements = {
    systemStatus: document.getElementById('systemStatus'),
    lastActivity: document.getElementById('lastActivity'),
    usersToday: document.getElementById('usersToday'),
    transactionsToday: document.getElementById('transactionsToday'),
    revenueToday: document.getElementById('revenueToday'),
    activeAlerts: document.getElementById('activeAlerts'),
    proximityStatus: document.getElementById('proximityStatus'),
    currentDistance: document.getElementById('currentDistance'),
    userPresent: document.getElementById('userPresent'),
    paymentSystem: document.getElementById('paymentSystem'),
    recentActivity: document.getElementById('recentActivity'),
    alertBadge: document.getElementById('alertBadge'),
    systemAlert: document.getElementById('systemAlert'),
    systemAlertText: document.getElementById('systemAlertText')
};

// Función para reproducir sonidos
function playSound(type) {
    // Crear audio context si no existe
    if (!window.audioContext) {
        window.audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
    
    const ctx = window.audioContext;
    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);
    
    // Configurar sonido según el tipo
    switch(type) {
        case 'success':
            oscillator.frequency.setValueAtTime(800, ctx.currentTime);
            oscillator.frequency.setValueAtTime(600, ctx.currentTime + 0.1);
            gainNode.gain.setValueAtTime(0.3, ctx.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);
            oscillator.start(ctx.currentTime);
            oscillator.stop(ctx.currentTime + 0.2);
            break;
        case 'error':
            oscillator.frequency.setValueAtTime(400, ctx.currentTime);
            oscillator.frequency.setValueAtTime(200, ctx.currentTime + 0.1);
            gainNode.gain.setValueAtTime(0.3, ctx.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
            oscillator.start(ctx.currentTime);
            oscillator.stop(ctx.currentTime + 0.3);
            break;
        case 'panic':
            // Sonido de alerta intermitente
            for(let i = 0; i < 3; i++) {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.connect(gain);
                gain.connect(ctx.destination);
                
                osc.frequency.setValueAtTime(1000, ctx.currentTime + i * 0.3);
                gain.gain.setValueAtTime(0.5, ctx.currentTime + i * 0.3);
                gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + i * 0.3 + 0.2);
                osc.start(ctx.currentTime + i * 0.3);
                osc.stop(ctx.currentTime + i * 0.3 + 0.2);
            }
            break;
    }
}

// Función para mostrar notificaciones toast
function showToast(title, message, type = 'info') {
    const toastHtml = `
        <div class="toast" role="alert">
            <div class="toast-header">
                <i class="fas fa-${type === 'success' ? 'check-circle text-success' : 
                                 type === 'error' ? 'exclamation-circle text-danger' : 
                                 type === 'panic' ? 'exclamation-triangle text-warning' : 
                                 'info-circle text-info'} me-2"></i>
                <strong class="me-auto">${title}</strong>
                <small>${moment().format('HH:mm:ss')}</small>
                <button type="button" class="btn-close" data-bs-dismiss="toast"></button>
            </div>
            <div class="toast-body">${message}</div>
        </div>
    `;
    
    const toastContainer = document.querySelector('.toast-container');
    toastContainer.insertAdjacentHTML('beforeend', toastHtml);
    
    const newToast = toastContainer.lastElementChild;
    const toast = new bootstrap.Toast(newToast);
    toast.show();
    
    // Eliminar el toast del DOM después de que se oculte
    newToast.addEventListener('hidden.bs.toast', () => {
        newToast.remove();
    });
}

// Función para actualizar el estado del sistema
function updateSystemStatus(status, message) {
    if (!elements.systemStatus) return;
    
    const statusConfig = {
        'online': { class: 'bg-success', icon: 'check-circle', text: 'Online' },
        'offline': { class: 'bg-danger', icon: 'times-circle', text: 'Offline' },
        'warning': { class: 'bg-warning', icon: 'exclamation-triangle', text: 'Advertencia' },
        'emergency': { class: 'bg-danger', icon: 'exclamation-triangle', text: 'Emergencia' }
    };
    
    const config = statusConfig[status] || statusConfig.online;
    
    elements.systemStatus.className = `badge ${config.class} fs-6`;
    elements.systemStatus.innerHTML = `<i class="fas fa-${config.icon} me-1"></i>${config.text}`;
    
    if (elements.lastActivity) {
        elements.lastActivity.textContent = `Última actividad: ${moment().format('DD/MM/YYYY HH:mm:ss')}`;
    }
    
    // Mostrar alerta del sistema si hay mensaje
    if (message && elements.systemAlert) {
        elements.systemAlertText.textContent = message;
        elements.systemAlert.classList.remove('d-none');
        elements.systemAlert.classList.remove('alert-info', 'alert-warning', 'alert-danger');
        
        if (status === 'emergency') {
            elements.systemAlert.classList.add('alert-danger');
        } else if (status === 'warning') {
            elements.systemAlert.classList.add('alert-warning');
        } else {
            elements.systemAlert.classList.add('alert-info');
        }
    }
}

// Función para actualizar métricas
function updateStats(newStats) {
    if (elements.usersToday) elements.usersToday.textContent = newStats.usersToday || 0;
    if (elements.transactionsToday) elements.transactionsToday.textContent = newStats.transactionsToday || 0;
    if (elements.revenueToday) elements.revenueToday.textContent = `$${(newStats.revenueToday || 0).toFixed(2)}`;
    if (elements.activeAlerts) {
        elements.activeAlerts.textContent = newStats.activeAlerts || 0;
        // Actualizar badge de alertas en navbar
        if (elements.alertBadge) {
            if (newStats.activeAlerts > 0) {
                elements.alertBadge.textContent = newStats.activeAlerts;
                elements.alertBadge.style.display = 'inline';
            } else {
                elements.alertBadge.style.display = 'none';
            }
        }
    }
}

// Función para agregar actividad reciente
function addRecentActivity(transaction) {
    if (!elements.recentActivity) return;
    
    const statusClass = transaction.status === 'approved' ? 'success' : 'danger';
    const statusIcon = transaction.status === 'approved' ? 'check-circle' : 'times-circle';
    const statusText = transaction.status === 'approved' ? 'Aprobada' : 'Rechazada';
    
    const row = `
        <tr class="table-row-animation">
            <td>${moment(transaction.timestamp).format('HH:mm:ss')}</td>
            <td><i class="fas fa-credit-card me-1"></i>Pago RFID</td>
            <td>${transaction.userName || 'Desconocido'}</td>
            <td>$${(transaction.amount || 0).toFixed(2)}</td>
            <td>
                <span class="badge bg-${statusClass}">
                    <i class="fas fa-${statusIcon} me-1"></i>${statusText}
                </span>
            </td>
        </tr>
    `;
    
    // Si la tabla está vacía, limpiarla primero
    if (elements.recentActivity.children.length === 1 && 
        elements.recentActivity.children[0].children.length === 1) {
        elements.recentActivity.innerHTML = '';
    }
    
    elements.recentActivity.insertAdjacentHTML('afterbegin', row);
    
    // Mantener solo las últimas 10 transacciones
    while (elements.recentActivity.children.length > 10) {
        elements.recentActivity.removeChild(elements.recentActivity.lastChild);
    }
}

// Event Listeners de Socket.IO
socket.on('connect', () => {
    console.log('Conectado al servidor');
    updateSystemStatus('online', 'Conectado al servidor correctamente');
});

socket.on('disconnect', () => {
    console.log('Desconectado del servidor');
    updateSystemStatus('offline', 'Conexión perdida con el servidor');
});

// Escuchar transacciones RFID
socket.on('rfid-transaction', (transaction) => {
    console.log('Nueva transacción:', transaction);
    
    addRecentActivity(transaction);
    
    // Actualizar estadísticas
    stats.transactionsToday++;
    if (transaction.status === 'approved') {
        stats.revenueToday += transaction.amount;
        playSound('success');
        showToast('Transacción Aprobada', 
                 `${transaction.userName}: $${transaction.amount.toFixed(2)}`, 
                 'success');
    } else {
        playSound('error');
        showToast('Transacción Rechazada', 
                 `${transaction.reason || 'Error desconocido'}`, 
                 'error');
    }
    
    updateStats(stats);
});

// Escuchar eventos de proximidad
socket.on('user-proximity', (data) => {
    console.log('Evento de proximidad:', data);
    
    if (elements.currentDistance) {
        elements.currentDistance.textContent = `${data.distance.toFixed(1)} cm`;
    }
    
    if (elements.proximityStatus && elements.userPresent) {
        if (data.userDetected) {
            elements.proximityStatus.className = 'badge bg-success';
            elements.proximityStatus.textContent = 'Usuario detectado';
            elements.userPresent.className = 'badge bg-success';
            elements.userPresent.textContent = 'Sí';
        } else {
            elements.proximityStatus.className = 'badge bg-secondary';
            elements.proximityStatus.textContent = 'Esperando';
            elements.userPresent.className = 'badge bg-secondary';
            elements.userPresent.textContent = 'No';
        }
    }
});

// Escuchar alertas de pánico
socket.on('panic-alert', (data) => {
    console.log('¡ALERTA DE PÁNICO!', data);
    
    stats.activeAlerts++;
    updateStats(stats);
    
    if (data.sound) {
        playSound('panic');
    }
    
    updateSystemStatus('emergency', '¡ALERTA DE PÁNICO ACTIVADA!');
    
    showToast('¡EMERGENCIA!', 
             `Alerta de pánico desde ${data.alert.deviceId}`, 
             'panic');
    
    // Hacer que la página parpadee brevemente para llamar la atención
    document.body.style.backgroundColor = '#ffe6e6';
    setTimeout(() => {
        document.body.style.backgroundColor = '';
    }, 1000);
});

// Escuchar actualizaciones del sistema
socket.on('system-status', (data) => {
    console.log('Estado del sistema:', data);
    updateSystemStatus(data.status, data.message);
});

// Event Listeners del DOM
document.addEventListener('DOMContentLoaded', () => {
    // Obtener estadísticas iniciales
    if (elements.usersToday) stats.usersToday = parseInt(elements.usersToday.textContent) || 0;
    if (elements.transactionsToday) stats.transactionsToday = parseInt(elements.transactionsToday.textContent) || 0;
    if (elements.revenueToday) stats.revenueToday = parseFloat(elements.revenueToday.textContent.replace('$', '')) || 0;
    if (elements.activeAlerts) stats.activeAlerts = parseInt(elements.activeAlerts.textContent) || 0;
    
    // Botón de actualizar actividad
    const refreshButton = document.getElementById('refreshActivity');
    if (refreshButton) {
        refreshButton.addEventListener('click', () => {
            fetch('/api/recent-activity')
                .then(response => response.json())
                .then(data => {
                    if (data.success && elements.recentActivity) {
                        elements.recentActivity.innerHTML = '';
                        data.transactions.forEach(transaction => {
                            addRecentActivity(transaction);
                        });
                    }
                })
                .catch(error => {
                    console.error('Error al actualizar actividad:', error);
                    showToast('Error', 'No se pudo actualizar la actividad', 'error');
                });
        });
    }
    
    // Inicializar tooltips de Bootstrap
    const tooltips = document.querySelectorAll('[data-bs-toggle="tooltip"]');
    tooltips.forEach(tooltip => {
        new bootstrap.Tooltip(tooltip);
    });
    
    // Cerrar alertas del sistema automáticamente después de 10 segundos
    setTimeout(() => {
        if (elements.systemAlert && !elements.systemAlert.classList.contains('d-none')) {
            const alert = new bootstrap.Alert(elements.systemAlert);
            alert.close();
        }
    }, 10000);
});

// Función para formatear números
function formatNumber(num) {
    return new Intl.NumberFormat('es-ES').format(num);
}

// Función para formatear moneda
function formatCurrency(amount) {
    return new Intl.NumberFormat('es-ES', {
        style: 'currency',
        currency: 'USD'
    }).format(amount);
}

// Exportar funciones para uso en otras páginas
window.RFIDSystem = {
    showToast,
    playSound,
    updateSystemStatus,
    formatNumber,
    formatCurrency
};

// Exportar socket para uso en otras páginas
window.rfidSocket = socket;
