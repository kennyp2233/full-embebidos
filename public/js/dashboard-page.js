// dashboard-page.js - JavaScript específico para la página del dashboard
document.addEventListener('DOMContentLoaded', function() {
    console.log('Dashboard page cargada');
    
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
        refreshButton: document.getElementById('refreshActivity'),
        transactionToast: document.getElementById('transactionToast'),
        transactionToastBody: document.getElementById('transactionToastBody')
    };
    
    // Variables para estadísticas
    let dailyStats = {
        usersToday: 0,
        transactionsToday: 0,
        revenueToday: 0,
        activeAlerts: 0
    };
    
    // Obtener estadísticas iniciales de la página
    if (elements.usersToday) dailyStats.usersToday = parseInt(elements.usersToday.textContent) || 0;
    if (elements.transactionsToday) dailyStats.transactionsToday = parseInt(elements.transactionsToday.textContent) || 0;
    if (elements.revenueToday) dailyStats.revenueToday = parseFloat(elements.revenueToday.textContent.replace('$', '')) || 0;
    if (elements.activeAlerts) dailyStats.activeAlerts = parseInt(elements.activeAlerts.textContent) || 0;
    
    // Toast de Bootstrap
    const toastBootstrap = elements.transactionToast ? new bootstrap.Toast(elements.transactionToast) : null;
    
    // Función para actualizar estadísticas
    function updateStats(newStats) {
        if (newStats.usersToday !== undefined && elements.usersToday) {
            elements.usersToday.textContent = newStats.usersToday;
            dailyStats.usersToday = newStats.usersToday;
        }
        
        if (newStats.transactionsToday !== undefined && elements.transactionsToday) {
            elements.transactionsToday.textContent = newStats.transactionsToday;
            dailyStats.transactionsToday = newStats.transactionsToday;
        }
        
        if (newStats.revenueToday !== undefined && elements.revenueToday) {
            elements.revenueToday.textContent = `$${newStats.revenueToday.toFixed(2)}`;
            dailyStats.revenueToday = newStats.revenueToday;
        }
        
        if (newStats.activeAlerts !== undefined && elements.activeAlerts) {
            elements.activeAlerts.textContent = newStats.activeAlerts;
            dailyStats.activeAlerts = newStats.activeAlerts;
        }
        
        if (newStats.lastActivity && elements.lastActivity) {
            elements.lastActivity.textContent = `Última actividad: ${window.formatRelativeTime(newStats.lastActivity)}`;
        }
    }
    
    // Función para agregar una fila a la tabla de actividad reciente
    function addRecentActivity(transaction) {
        if (!elements.recentActivity) return;
        
        // Remover mensaje de "no hay actividad" si existe
        const noActivityRow = elements.recentActivity.querySelector('td[colspan="5"]');
        if (noActivityRow) {
            noActivityRow.parentElement.remove();
        }
        
        // Crear nueva fila
        const row = document.createElement('tr');
        row.className = 'fade-in';
        
        const statusClass = transaction.status === 'approved' ? 'success' : 'danger';
        const statusText = transaction.status === 'approved' ? 'Aprobada' : 'Rechazada';
        
        row.innerHTML = `
            <td>${window.formatDate(transaction.timestamp).split(' ')[1]}</td>
            <td>Transacción RFID</td>
            <td>${transaction.userName}</td>
            <td>$${transaction.amount.toFixed(2)}</td>
            <td>
                <span class="badge bg-${statusClass}">${statusText}</span>
            </td>
        `;
        
        // Insertar al principio de la tabla
        elements.recentActivity.insertBefore(row, elements.recentActivity.firstChild);
        
        // Mantener solo las últimas 10 transacciones
        const rows = elements.recentActivity.querySelectorAll('tr');
        if (rows.length > 10) {
            rows[rows.length - 1].remove();
        }
    }
    
    // Función para actualizar estado del dispositivo
    function updateDeviceStatus(data) {
        if (data.userDetected !== undefined && elements.proximityStatus && elements.userPresent) {
            if (data.userDetected) {
                elements.proximityStatus.textContent = 'Usuario Detectado';
                elements.proximityStatus.className = 'badge bg-success';
                elements.userPresent.textContent = 'Sí';
                elements.userPresent.className = 'badge bg-success';
            } else {
                elements.proximityStatus.textContent = 'Esperando';
                elements.proximityStatus.className = 'badge bg-secondary';
                elements.userPresent.textContent = 'No';
                elements.userPresent.className = 'badge bg-secondary';
            }
        }
        
        if (data.distance !== undefined && elements.currentDistance) {
            elements.currentDistance.textContent = `${data.distance} cm`;
        }
    }
    
    // Función para mostrar toast de transacción
    function showTransactionToast(transaction) {
        if (!toastBootstrap || !elements.transactionToastBody) return;
        
        const statusClass = transaction.status === 'approved' ? 'success' : 'danger';
        const statusText = transaction.status === 'approved' ? 'Aprobada' : 'Rechazada';
        
        elements.transactionToastBody.innerHTML = `
            <div class="d-flex align-items-center">
                <div class="flex-grow-1">
                    <strong>${transaction.userName}</strong><br>
                    <small class="text-muted">${transaction.cardUID}</small>
                </div>
                <div class="text-end">
                    <div class="h6 mb-0">$${transaction.amount.toFixed(2)}</div>
                    <span class="badge bg-${statusClass}">${statusText}</span>
                </div>
            </div>
        `;
        
        toastBootstrap.show();
    }
    
    // Event listeners para Socket.IO (usando el socket global)
    if (window.rfidSocket) {
        // Actualizar estadísticas cuando llegan nuevas transacciones
        window.rfidSocket.on('rfid-transaction', function(transaction) {
            console.log('Nueva transacción en dashboard:', transaction);
            
            // Actualizar estadísticas
            if (transaction.status === 'approved') {
                dailyStats.transactionsToday++;
                dailyStats.revenueToday += transaction.amount;
                
                // Si es un nuevo usuario hoy, incrementar contador
                // (esto sería más preciso con una verificación del lado del servidor)
                updateStats(dailyStats);
            }
            
            // Agregar a la actividad reciente
            addRecentActivity(transaction);
            
            // Mostrar toast
            showTransactionToast(transaction);
        });
        
        // Actualizar estado de proximidad
        window.rfidSocket.on('user-proximity', function(data) {
            console.log('Evento de proximidad en dashboard:', data);
            updateDeviceStatus(data);
        });
        
        // Actualizar alertas de pánico
        window.rfidSocket.on('panic-alert', function(data) {
            console.log('Alerta de pánico en dashboard:', data);
            dailyStats.activeAlerts++;
            updateStats(dailyStats);
        });
        
        // Actualizar estado del sistema
        window.rfidSocket.on('system-status', function(data) {
            console.log('Estado del sistema:', data);
            
            if (elements.systemStatus) {
                switch(data.status) {
                    case 'connected':
                    case 'user-present':
                        elements.systemStatus.innerHTML = '<i class="fas fa-check-circle me-1"></i>Online';
                        elements.systemStatus.className = 'badge bg-success fs-6';
                        break;
                    case 'emergency':
                        elements.systemStatus.innerHTML = '<i class="fas fa-exclamation-triangle me-1"></i>Emergencia';
                        elements.systemStatus.className = 'badge bg-danger fs-6';
                        break;
                    case 'waiting':
                        elements.systemStatus.innerHTML = '<i class="fas fa-clock me-1"></i>Esperando';
                        elements.systemStatus.className = 'badge bg-warning fs-6';
                        break;
                }
            }
        });
        
        // Manejar conexión/desconexión
        window.rfidSocket.on('connect', function() {
            if (elements.systemStatus) {
                elements.systemStatus.innerHTML = '<i class="fas fa-check-circle me-1"></i>Online';
                elements.systemStatus.className = 'badge bg-success fs-6';
            }
        });
        
        window.rfidSocket.on('disconnect', function() {
            if (elements.systemStatus) {
                elements.systemStatus.innerHTML = '<i class="fas fa-times-circle me-1"></i>Desconectado';
                elements.systemStatus.className = 'badge bg-danger fs-6';
            }
        });
    }
    
    // Botón de actualizar actividad
    if (elements.refreshButton) {
        elements.refreshButton.addEventListener('click', function() {
            // Agregar efecto de carga
            const originalHtml = elements.refreshButton.innerHTML;
            elements.refreshButton.innerHTML = '<i class="fas fa-spinner fa-spin me-1"></i>Actualizando...';
            elements.refreshButton.disabled = true;
            
            // Solicitar estadísticas actualizadas
            if (window.rfidSocket) {
                window.rfidSocket.emit('get-stats');
            }
            
            // Restaurar botón después de 2 segundos
            setTimeout(() => {
                elements.refreshButton.innerHTML = originalHtml;
                elements.refreshButton.disabled = false;
            }, 2000);
        });
    }
    
    // Actualizar la última actividad cada minuto
    setInterval(() => {
        if (elements.lastActivity && elements.lastActivity.textContent.includes('hace')) {
            // Re-solicitar estadísticas para actualizar tiempo relativo
            if (window.rfidSocket) {
                window.rfidSocket.emit('get-stats');
            }
        }
    }, 60000); // Cada minuto
    
    console.log('Dashboard page inicializada correctamente');
});
