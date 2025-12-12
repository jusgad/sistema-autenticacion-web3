/**
 * Sistema de Autenticación Descentralizada - Backend Server
 *
 * Este archivo implementa la lógica de verificación del lado del servidor
 * para un sistema de autenticación basado en firmas de Ethereum.
 *
 * Utiliza ethers.js v6 para interactuar con la blockchain y verificar firmas.
 */

const { ethers } = require('ethers');
const crypto = require('crypto');

// ============================================
// CONFIGURACIÓN
// ============================================

/**
 * Configuración del contrato y la red
 * IMPORTANTE: Reemplazar estos valores con los de tu despliegue
 */
const CONFIG = {
  // Dirección del contrato DecentralizedAccessControl desplegado
  CONTRACT_ADDRESS: process.env.CONTRACT_ADDRESS || '0x5FbDB2315678afecb367f032d93F642f64180aa3',

  // URL del proveedor RPC (puede ser Infura, Alchemy, o un nodo local)
  RPC_URL: process.env.RPC_URL || 'http://127.0.0.1:8545',

  // Chain ID de la red (1 = Mainnet, 5 = Goerli, 11155111 = Sepolia, 31337 = Hardhat)
  CHAIN_ID: parseInt(process.env.CHAIN_ID || '31337'),

  // Duración del challenge en milisegundos (5 minutos por defecto)
  CHALLENGE_EXPIRATION: parseInt(process.env.CHALLENGE_EXPIRATION || '300000'),

  // Secreto para firmar JWT (¡DEBE ser secreto en producción!)
  JWT_SECRET: process.env.JWT_SECRET || 'your-secret-key-change-in-production'
};

/**
 * ABI del contrato DecentralizedAccessControl
 * Solo incluimos las funciones que necesitamos para el backend
 */
const CONTRACT_ABI = [
  "function hasAccess(address user) public view returns (bool)",
  "function getUserInfo(address user) public view returns (bool hasApprovedAccess, bool isAdmin, bool isSuperAdmin)"
];

// ============================================
// ALMACENAMIENTO DE CHALLENGES
// ============================================

/**
 * Almacenamiento en memoria de challenges activos
 * En producción, usar Redis o una base de datos
 *
 * Estructura: Map<address, { challenge: string, timestamp: number, nonce: string }>
 */
const activeChallenges = new Map();

// ============================================
// INICIALIZACIÓN DEL PROVEEDOR Y CONTRATO
// ============================================

let provider;
let contract;

/**
 * Inicializa la conexión con la blockchain
 */
function initializeProvider() {
  try {
    provider = new ethers.JsonRpcProvider(CONFIG.RPC_URL);
    contract = new ethers.Contract(
      CONFIG.CONTRACT_ADDRESS,
      CONTRACT_ABI,
      provider
    );
    console.log('✅ Proveedor de blockchain inicializado correctamente');
    console.log(`   Red: ${CONFIG.RPC_URL}`);
    console.log(`   Contrato: ${CONFIG.CONTRACT_ADDRESS}`);
  } catch (error) {
    console.error('❌ Error inicializando proveedor:', error.message);
    throw error;
  }
}

// Inicializar al cargar el módulo
initializeProvider();

// ============================================
// FUNCIÓN 1: GENERAR CHALLENGE
// ============================================

/**
 * Genera un challenge (desafío) único para un usuario
 *
 * @param {string} userAddress - Dirección Ethereum del usuario (formato 0x...)
 * @returns {Object} Objeto con el challenge y información adicional
 *
 * Características de seguridad:
 * - Nonce único criptográficamente seguro
 * - Timestamp para prevenir ataques de replay
 * - Challenge almacenado temporalmente en el servidor
 * - Expiración automática después de CHALLENGE_EXPIRATION
 *
 * @example
 * const challengeData = generateChallenge('0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb');
 * // Retorna: { challenge: "...", nonce: "...", expiresAt: ... }
 */
function generateChallenge(userAddress) {
  // Validar formato de dirección
  if (!ethers.isAddress(userAddress)) {
    throw new Error('Dirección de Ethereum inválida');
  }

  // Normalizar dirección a checksum format
  const normalizedAddress = ethers.getAddress(userAddress);

  // Generar nonce criptográficamente seguro (32 bytes en hexadecimal)
  const nonce = crypto.randomBytes(32).toString('hex');

  // Timestamp actual
  const timestamp = Date.now();

  // Construir el mensaje del challenge
  // Incluye: dominio, propósito, dirección, nonce y timestamp
  const challengeMessage = [
    '🔐 Autenticación Descentralizada',
    '',
    'Dominio: mi-aplicacion.com',
    'Acción: Iniciar Sesión',
    '',
    `Dirección: ${normalizedAddress}`,
    `Nonce: ${nonce}`,
    `Timestamp: ${timestamp}`,
    '',
    '⚠️  IMPORTANTE:',
    '- Firme este mensaje solo si confía en este sitio',
    '- Esta firma no realizará ninguna transacción',
    '- Esta firma no costará gas',
    '',
    `Este mensaje expira en ${CONFIG.CHALLENGE_EXPIRATION / 1000} segundos`
  ].join('\n');

  // Calcular tiempo de expiración
  const expiresAt = timestamp + CONFIG.CHALLENGE_EXPIRATION;

  // Almacenar el challenge activo
  activeChallenges.set(normalizedAddress, {
    challenge: challengeMessage,
    nonce: nonce,
    timestamp: timestamp,
    expiresAt: expiresAt
  });

  console.log(`📝 Challenge generado para ${normalizedAddress}`);
  console.log(`   Nonce: ${nonce.substring(0, 16)}...`);
  console.log(`   Expira en: ${new Date(expiresAt).toISOString()}`);

  // Limpiar challenges expirados (limpieza pasiva)
  cleanExpiredChallenges();

  return {
    challenge: challengeMessage,
    nonce: nonce,
    expiresAt: expiresAt,
    timestamp: timestamp
  };
}

/**
 * Limpia challenges expirados del almacenamiento
 */
function cleanExpiredChallenges() {
  const now = Date.now();
  let cleanedCount = 0;

  for (const [address, data] of activeChallenges.entries()) {
    if (data.expiresAt < now) {
      activeChallenges.delete(address);
      cleanedCount++;
    }
  }

  if (cleanedCount > 0) {
    console.log(`🧹 Limpiados ${cleanedCount} challenges expirados`);
  }
}

// ============================================
// FUNCIÓN 2: VERIFICAR LOGIN
// ============================================

/**
 * Verifica la firma del usuario y su acceso en el contrato
 *
 * @param {string} challenge - El mensaje del challenge original
 * @param {string} signature - La firma del usuario en formato 0x...
 * @param {string} userAddress - La dirección que el usuario afirma tener
 * @returns {Promise<Object>} Token de sesión si la verificación es exitosa
 *
 * Proceso de verificación:
 * 1. Verificar que el challenge existe y no ha expirado
 * 2. Recuperar la dirección del firmante desde la firma
 * 3. Verificar que la dirección recuperada coincida con userAddress
 * 4. Verificar en el contrato que el usuario tiene APPROVED_ACCESS_ROLE
 * 5. Generar y retornar un token de sesión JWT
 *
 * @throws {Error} Si alguna verificación falla
 *
 * @example
 * const result = await verifyLogin(challenge, signature, '0x742d35...');
 * // Retorna: { success: true, token: "eyJhbG...", user: {...} }
 */
async function verifyLogin(challenge, signature, userAddress) {
  console.log('\n🔍 Iniciando verificación de login...');
  console.log(`   Usuario: ${userAddress}`);

  try {
    // ==========================================
    // PASO 1: Validar formato de entrada
    // ==========================================

    if (!ethers.isAddress(userAddress)) {
      throw new Error('Dirección de Ethereum inválida');
    }

    const normalizedAddress = ethers.getAddress(userAddress);

    if (!signature || !signature.startsWith('0x')) {
      throw new Error('Formato de firma inválido');
    }

    // ==========================================
    // PASO 2: Verificar que el challenge existe
    // ==========================================

    const storedChallenge = activeChallenges.get(normalizedAddress);

    if (!storedChallenge) {
      throw new Error('No existe un challenge activo para esta dirección. Solicite uno nuevo.');
    }

    // ==========================================
    // PASO 3: Verificar que el challenge no ha expirado
    // ==========================================

    const now = Date.now();
    if (storedChallenge.expiresAt < now) {
      // Eliminar challenge expirado
      activeChallenges.delete(normalizedAddress);
      throw new Error('El challenge ha expirado. Solicite uno nuevo.');
    }

    // ==========================================
    // PASO 4: Verificar que el challenge coincide
    // ==========================================

    if (storedChallenge.challenge !== challenge) {
      throw new Error('El challenge no coincide con el esperado');
    }

    console.log('   ✓ Challenge válido y no expirado');

    // ==========================================
    // PASO 5: Recuperar dirección del firmante
    // ==========================================

    let recoveredAddress;
    try {
      recoveredAddress = ethers.verifyMessage(challenge, signature);
      console.log(`   ✓ Firma verificada criptográficamente`);
      console.log(`     Firmante: ${recoveredAddress}`);
    } catch (error) {
      throw new Error('Firma inválida: no se pudo recuperar la dirección del firmante');
    }

    // ==========================================
    // PASO 6: Verificar que las direcciones coinciden
    // ==========================================

    if (recoveredAddress.toLowerCase() !== normalizedAddress.toLowerCase()) {
      throw new Error(
        `La firma no coincide con la dirección proporcionada. ` +
        `Esperado: ${normalizedAddress}, Recuperado: ${recoveredAddress}`
      );
    }

    console.log('   ✓ Dirección del firmante verificada');

    // ==========================================
    // PASO 7: Verificar acceso en el contrato
    // ==========================================

    console.log('   🔗 Consultando contrato en blockchain...');

    let hasAccess;
    let userInfo;

    try {
      // Llamar a la función hasAccess del contrato
      hasAccess = await contract.hasAccess(normalizedAddress);

      // Obtener información adicional del usuario
      userInfo = await contract.getUserInfo(normalizedAddress);

      console.log(`   ✓ Contrato consultado exitosamente`);
      console.log(`     Tiene acceso: ${hasAccess}`);
      console.log(`     Es admin: ${userInfo.isAdmin}`);
      console.log(`     Es super admin: ${userInfo.isSuperAdmin}`);
    } catch (error) {
      console.error('   ❌ Error consultando contrato:', error.message);
      throw new Error('Error verificando acceso en el contrato: ' + error.message);
    }

    // ==========================================
    // PASO 8: Verificar que el usuario tiene acceso
    // ==========================================

    if (!hasAccess) {
      throw new Error(
        'Acceso denegado: Su dirección no tiene permisos aprobados en el sistema. ' +
        'Contacte al administrador para obtener acceso.'
      );
    }

    console.log('   ✅ Usuario autorizado en el contrato');

    // ==========================================
    // PASO 9: Eliminar el challenge usado (prevenir replay)
    // ==========================================

    activeChallenges.delete(normalizedAddress);
    console.log('   ✓ Challenge eliminado (protección anti-replay)');

    // ==========================================
    // PASO 10: Generar token de sesión JWT
    // ==========================================

    const sessionToken = generateSessionToken({
      address: normalizedAddress,
      hasAccess: hasAccess,
      isAdmin: userInfo.isAdmin,
      isSuperAdmin: userInfo.isSuperAdmin,
      loginTimestamp: now
    });

    console.log('   ✅ Token de sesión generado');
    console.log('   🎉 Login exitoso!\n');

    // ==========================================
    // RETORNAR RESULTADO EXITOSO
    // ==========================================

    return {
      success: true,
      token: sessionToken,
      user: {
        address: normalizedAddress,
        hasAccess: hasAccess,
        isAdmin: userInfo.isAdmin,
        isSuperAdmin: userInfo.isSuperAdmin
      },
      message: 'Autenticación exitosa'
    };

  } catch (error) {
    console.error('   ❌ Verificación fallida:', error.message);

    return {
      success: false,
      error: error.message,
      message: 'Autenticación fallida'
    };
  }
}

// ============================================
// FUNCIÓN AUXILIAR: GENERAR JWT
// ============================================

/**
 * Genera un token JWT simulado (en producción usar jsonwebtoken library)
 *
 * @param {Object} payload - Datos a incluir en el token
 * @returns {string} Token JWT
 */
function generateSessionToken(payload) {
  // En producción, usar la librería 'jsonwebtoken':
  // const jwt = require('jsonwebtoken');
  // return jwt.sign(payload, CONFIG.JWT_SECRET, { expiresIn: '24h' });

  // Versión simulada para demostración
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64');
  const signature = crypto
    .createHmac('sha256', CONFIG.JWT_SECRET)
    .update(`${header}.${body}`)
    .digest('base64');

  return `${header}.${body}.${signature}`;
}

/**
 * Verifica un token JWT simulado
 *
 * @param {string} token - Token a verificar
 * @returns {Object|null} Payload del token si es válido, null si no
 */
function verifySessionToken(token) {
  try {
    const [header, body, signature] = token.split('.');

    // Verificar firma
    const expectedSignature = crypto
      .createHmac('sha256', CONFIG.JWT_SECRET)
      .update(`${header}.${body}`)
      .digest('base64');

    if (signature !== expectedSignature) {
      return null;
    }

    // Decodificar payload
    const payload = JSON.parse(Buffer.from(body, 'base64').toString());

    return payload;
  } catch (error) {
    return null;
  }
}

// ============================================
// EJEMPLO DE USO / DEMOSTRACIÓN
// ============================================

/**
 * Función de demostración del flujo completo
 */
async function demonstrateAuthFlow() {
  console.log('\n' + '='.repeat(60));
  console.log('🚀 DEMOSTRACIÓN DEL FLUJO DE AUTENTICACIÓN');
  console.log('='.repeat(60) + '\n');

  // Dirección de ejemplo (reemplazar con una dirección real que tenga acceso)
  const exampleAddress = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266';

  console.log('📋 PASO 1: Generar Challenge');
  console.log('-'.repeat(60));
  const challengeData = generateChallenge(exampleAddress);
  console.log('\nChallenge generado:');
  console.log(challengeData.challenge);

  console.log('\n📋 PASO 2: Usuario firma el challenge con su wallet');
  console.log('-'.repeat(60));
  console.log('(En la práctica, esto se hace en el navegador con MetaMask)');
  console.log('Esperando firma del usuario...\n');

  // En un servidor real, aquí esperarías a que el cliente envíe la firma
  // Para demostración, mostramos el flujo

  console.log('📋 PASO 3: Verificar firma y acceso');
  console.log('-'.repeat(60));
  console.log('(Se necesita una firma real para completar esta demostración)');
  console.log('El servidor verificaría: firma → contrato → generar token\n');

  console.log('='.repeat(60));
  console.log('✅ FIN DE LA DEMOSTRACIÓN');
  console.log('='.repeat(60) + '\n');
}

// ============================================
// EXPORTACIONES
// ============================================

module.exports = {
  generateChallenge,
  verifyLogin,
  verifySessionToken,
  demonstrateAuthFlow,
  CONFIG
};

// ============================================
// EJECUCIÓN DIRECTA (para testing)
// ============================================

if (require.main === module) {
  demonstrateAuthFlow().catch(console.error);
}
