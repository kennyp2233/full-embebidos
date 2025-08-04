const express = require('express');
const router = express.Router();
const moment = require('moment');
const { v4: uuidv4 } = require('uuid');
const { 
  users, 
  transactions, 
  panicAlerts, 
  proximityEvents, 
  processTransaction,
  systemConfig 
} = require('../data/mockData');

// Variable global para Socket.IO (se asignará desde server.js)
let io;

function setSocketIO(socketInstance) {
  io = socketInstance;
}

// POST /api/rfid-scan
router.post('/rfid-scan', (req, res) => {
  try {
    const { cardUID, timestamp, deviceId, userPresent } = req.body;
    
    console.log(`[RFID] Tarjeta detectada: ${cardUID} en dispositivo ${deviceId}`);
    
    // Actualizar última actividad del sistema
    systemConfig.lastActivity = new Date();
    
    // Simular 10% de probabilidad de rechazo aleatorio para testing
    const randomReject = Math.random() < 0.1;
    
    if (randomReject) {
      const rejectedTransaction = {
        id: transactions.length + 1,
        cardUID,
        userName: "Desconocido",
        amount: 0,
        timestamp: new Date(),
        status: "rejected",
        reason: "Error del sistema",
        deviceId
      };
      transactions.push(rejectedTransaction);
      
      // Emitir evento Socket.IO
      if (io) {
        io.emit('rfid-transaction', rejectedTransaction);
      }
      
      return res.status(400).json({ 
        success: false, 
        message: "Transacción rechazada - Error del sistema" 
      });
    }
    
    // Procesar transacción normal
    const result = processTransaction(cardUID);
    
    if (result.success) {
      console.log(`[RFID] Transacción aprobada para ${result.transaction.userName}: $${result.transaction.amount}`);
      
      // Emitir evento Socket.IO
      if (io) {
        io.emit('rfid-transaction', result.transaction);
        io.emit('system-update', {
          type: 'transaction',
          data: result.transaction,
          userBalance: result.newBalance
        });
      }
      
      res.status(200).json({
        success: true,
        message: "Transacción aprobada",
        transaction: result.transaction,
        newBalance: result.newBalance
      });
    } else {
      console.log(`[RFID] Transacción rechazada: ${result.reason}`);
      
      const rejectedTransaction = {
        id: transactions.length + 1,
        cardUID,
        userName: "Desconocido",
        amount: 0,
        timestamp: new Date(),
        status: "rejected",
        reason: result.reason,
        deviceId
      };
      transactions.push(rejectedTransaction);
      
      // Emitir evento Socket.IO
      if (io) {
        io.emit('rfid-transaction', rejectedTransaction);
      }
      
      res.status(400).json({
        success: false,
        message: result.reason
      });
    }
  } catch (error) {
    console.error('[RFID] Error procesando transacción:', error);
    res.status(500).json({ success: false, message: "Error interno del servidor" });
  }
});

// POST /api/proximity-sensor
router.post('/proximity-sensor', (req, res) => {
  try {
    const { distance, userDetected, timestamp, deviceId, detectionThreshold } = req.body;
    
    console.log(`[PROXIMIDAD] Usuario ${userDetected ? 'detectado' : 'se retiró'} - Distancia: ${distance}cm`);
    
    // Registrar evento de proximidad
    const proximityEvent = {
      id: proximityEvents.length + 1,
      distance,
      userDetected,
      timestamp: new Date(),
      deviceId,
      detectionThreshold
    };
    proximityEvents.push(proximityEvent);
    
    // Mantener solo los últimos 100 eventos
    if (proximityEvents.length > 100) {
      proximityEvents.shift();
    }
    
    // Emitir evento Socket.IO
    if (io) {
      io.emit('user-proximity', {
        userDetected,
        distance,
        timestamp: proximityEvent.timestamp,
        deviceId
      });
      
      if (userDetected) {
        io.emit('system-status', { 
          status: 'user-present', 
          message: 'Usuario detectado - Sistema listo para cobro' 
        });
      } else {
        io.emit('system-status', { 
          status: 'waiting', 
          message: 'Sistema en espera de usuarios' 
        });
      }
    }
    
    res.status(200).json({
      success: true,
      message: "Evento de proximidad registrado"
    });
  } catch (error) {
    console.error('[PROXIMIDAD] Error:', error);
    res.status(500).json({ success: false, message: "Error interno del servidor" });
  }
});

// POST /api/panic-alert
router.post('/panic-alert', (req, res) => {
  try {
    const { alert, timestamp, deviceId, severity, userPresent } = req.body;
    
    console.log(`[PÁNICO] ¡ALERTA DE EMERGENCIA! Dispositivo: ${deviceId}`);
    
    // Registrar alerta de pánico
    const panicAlert = {
      id: panicAlerts.length + 1,
      alert,
      timestamp: new Date(),
      deviceId,
      severity,
      userPresent,
      status: 'pending',
      location: 'Unidad de Transporte #1', // Simulado
      attendedBy: null,
      attendedAt: null
    };
    panicAlerts.push(panicAlert);
    
    // Emitir alerta inmediata por Socket.IO
    if (io) {
      io.emit('panic-alert', {
        alert: panicAlert,
        urgent: true,
        sound: true // Para activar sonido de alerta en frontend
      });
      
      io.emit('system-status', {
        status: 'emergency',
        message: '¡ALERTA DE PÁNICO ACTIVADA!',
        alertId: panicAlert.id
      });
    }
    
    // Simular notificación a autoridades (log)
    console.log(`[PÁNICO] Notificación enviada a autoridades - ID Alerta: ${panicAlert.id}`);
    
    res.status(200).json({
      success: true,
      message: "Alerta de pánico registrada y autoridades notificadas",
      alertId: panicAlert.id
    });
  } catch (error) {
    console.error('[PÁNICO] Error:', error);
    res.status(500).json({ success: false, message: "Error interno del servidor" });
  }
});

// GET /api/recent-activity - Obtener actividad reciente
router.get('/recent-activity', (req, res) => {
  try {
    const recentTransactions = transactions.slice(-10).reverse();
    
    res.status(200).json({
      success: true,
      transactions: recentTransactions,
      total: transactions.length
    });
  } catch (error) {
    console.error('[API] Error obteniendo actividad reciente:', error);
    res.status(500).json({ success: false, message: "Error interno del servidor" });
  }
});

module.exports = { router, setSocketIO };
