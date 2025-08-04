// Usuarios con tarjetas RFID registradas
let users = [
  { 
    id: 1,
    cardUID: "637B2F2A", 
    name: "Kenny Pinchao", 
    balance: 50.00, 
    status: "active",
    createdAt: new Date('2024-01-15')
  },
  { 
    id: 2,
    cardUID: "13E9C813", 
    name: "Jabi Carpio", 
    balance: 25.50, 
    status: "active",
    createdAt: new Date('2024-02-10')
  },
  { 
    id: 3,
    cardUID: "I9J0K1L2", 
    name: "Carlos López", 
    balance: 5.00, 
    status: "blocked",
    createdAt: new Date('2024-01-20')
  },
  { 
    id: 4,
    cardUID: "M3N4O5P6", 
    name: "Ana Rodríguez", 
    balance: 0.00, 
    status: "active",
    createdAt: new Date('2024-03-01')
  }
];

// Array para almacenar transacciones
let transactions = [];

// Array para almacenar alertas de pánico
let panicAlerts = [];

// Array para almacenar eventos de proximidad
let proximityEvents = [];

// Configuración del sistema
const systemConfig = {
  farePrice: 2.50,
  minimumBalance: 2.50,
  deviceId: "ESP32_TRANSPORT_01",
  lastActivity: null
};

// Función para encontrar usuario por UID
function findUserByCard(cardUID) {
  return users.find(user => user.cardUID === cardUID);
}

// Función para procesar transacción
function processTransaction(cardUID, amount = systemConfig.farePrice) {
  const user = findUserByCard(cardUID);
  if (!user) return { success: false, reason: "Tarjeta no registrada" };
  if (user.status !== "active") return { success: false, reason: "Tarjeta bloqueada" };
  if (user.balance < amount) return { success: false, reason: "Saldo insuficiente" };
  
  // Descontar saldo
  user.balance -= amount;
  
  // Registrar transacción
  const transaction = {
    id: transactions.length + 1,
    cardUID,
    userName: user.name,
    amount,
    timestamp: new Date(),
    status: "approved",
    deviceId: systemConfig.deviceId
  };
  transactions.push(transaction);
  
  return { success: true, transaction, newBalance: user.balance };
}

module.exports = {
  users,
  transactions,
  panicAlerts,
  proximityEvents,
  systemConfig,
  findUserByCard,
  processTransaction
};
