const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const path = require('path');
const expressLayouts = require('express-ejs-layouts');

// Importar datos simulados
const { users, transactions, panicAlerts, proximityEvents, systemConfig, findUserByCard, processTransaction } = require('./data/mockData');

// Importar rutas API
const { router: apiRoutes, setSocketIO } = require('./routes/api');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

// Configuración de middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Configurar EJS y Layouts
app.use(expressLayouts);
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('layout', 'layout');

const PORT = process.env.PORT || 3000;

// Configurar Socket.IO para las rutas API
setSocketIO(io);

// Usar rutas API
app.use('/api', apiRoutes);

// Ruta principal - Dashboard
app.get('/', (req, res) => {
  const { transactions, users, panicAlerts } = require('./data/mockData');
  
  // Calcular estadísticas del día
  const today = new Date();
  const todayTransactions = transactions.filter(t => {
    const transDate = new Date(t.timestamp);
    return transDate.toDateString() === today.toDateString();
  });
  
  const stats = {
    usersToday: new Set(todayTransactions.map(t => t.cardUID)).size,
    transactionsToday: todayTransactions.length,
    revenueToday: todayTransactions.reduce((sum, t) => sum + (t.amount || 0), 0),
    activeAlerts: panicAlerts.filter(a => a.status === 'pending').length,
    recentTransactions: transactions.slice(-10).reverse()
  };
  
  res.render('dashboard', {
    title: 'Dashboard - Sistema RFID',
    page: 'dashboard',
    stats
  });
});

// Rutas de prueba para verificar datos simulados
app.get('/users', (req, res) => {
  res.json(users);
});

app.get('/transactions', (req, res) => {
  res.json(transactions);
});

app.get('/config', (req, res) => {
  res.json(systemConfig);
});

// Ruta de prueba para simular transacción
app.post('/test-transaction', (req, res) => {
  const { cardUID } = req.body;
  if (!cardUID) {
    return res.status(400).json({ error: 'CardUID es requerido' });
  }
  
  const result = processTransaction(cardUID);
  res.json(result);
});

// Configuración de Socket.IO
io.on('connection', (socket) => {
  console.log('Cliente conectado:', socket.id);
  
  // Enviar estado inicial al cliente
  socket.emit('system-status', {
    status: 'connected',
    message: 'Conectado al servidor RFID',
    systemConfig,
    totalUsers: users.length,
    totalTransactions: transactions.length
  });
  
  socket.on('disconnect', () => {
    console.log('Cliente desconectado:', socket.id);
  });
  
  // Evento para obtener estadísticas en tiempo real
  socket.on('get-stats', () => {
    socket.emit('stats-update', {
      totalUsers: users.length,
      totalTransactions: transactions.length,
      totalAlerts: panicAlerts.length,
      lastActivity: systemConfig.lastActivity,
      recentTransactions: transactions.slice(-5)
    });
  });
});

// Configurar inicio del servidor
server.listen(PORT, () => {
  const os = require('os');
  const networkInterfaces = os.networkInterfaces();
  
  console.log('\n🚀 ====================================');
  console.log('   SERVIDOR RFID TRANSPORTE INICIADO');
  console.log('====================================\n');
  
  console.log(`📍 Puerto: ${PORT}`);
  console.log(`🌐 Entorno: ${process.env.NODE_ENV || 'development'}`);
  console.log(`⏰ Fecha/Hora: ${new Date().toLocaleString('es-ES')}`);
  
  console.log('\n🔗 URLs de acceso:');
  console.log(`   • Local:      http://localhost:${PORT}`);
  console.log(`   • Local IP:   http://127.0.0.1:${PORT}`);
  
  // Mostrar todas las IPs de red disponibles
  Object.keys(networkInterfaces).forEach(interfaceName => {
    const interfaces = networkInterfaces[interfaceName];
    interfaces.forEach(interface => {
      if (interface.family === 'IPv4' && !interface.internal) {
        console.log(`   • Red (${interfaceName}): http://${interface.address}:${PORT}`);
      }
    });
  });
  
  console.log('\n📱 Endpoints API disponibles:');
  console.log('   • POST /api/rfid-scan        - Procesar pagos RFID');
  console.log('   • POST /api/proximity-sensor - Eventos de proximidad');
  console.log('   • POST /api/panic-alert      - Alertas de pánico');
  console.log('   • GET  /api/recent-activity  - Actividad reciente');
  
  console.log('\n🔧 Configuración del sistema:');
  console.log(`   • Precio del pasaje: $${systemConfig.farePrice}`);
  console.log(`   • Saldo mínimo: $${systemConfig.minimumBalance}`);
  console.log(`   • Device ID: ${systemConfig.deviceId}`);
  console.log(`   • Usuarios registrados: ${users.length}`);
  
  console.log('\n✅ Servidor listo para recibir conexiones');
  console.log('====================================\n');
});
