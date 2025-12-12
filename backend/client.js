/**
 * Sistema de Autenticación Descentralizada - Cliente (Frontend)
 *
 * Este archivo simula la lógica del lado del cliente que se ejecutaría
 * en el navegador web del usuario, interactuando con MetaMask o similar.
 *
 * En producción, este código estaría en tu aplicación web (React, Vue, etc.)
 */

/**
 * ============================================
 * CONFIGURACIÓN DEL CLIENTE
 * ============================================
 */

const CLIENT_CONFIG = {
  // URL del backend (API server)
  BACKEND_URL: 'http://localhost:3000',

  // Endpoints de la API
  ENDPOINTS: {
    GET_CHALLENGE: '/api/auth/challenge',
    VERIFY_LOGIN: '/api/auth/verify',
    CHECK_SESSION: '/api/auth/session'
  }
};

/**
 * ============================================
 * DETECCIÓN DE WALLET (MetaMask)
 * ============================================
 */

/**
 * Verifica si MetaMask está instalado en el navegador
 *
 * @returns {boolean} true si MetaMask está disponible
 */
function isMetaMaskInstalled() {
  // En el navegador, MetaMask inyecta ethereum en window
  // En Node.js para testing, simulamos la detección
  if (typeof window !== 'undefined' && window.ethereum) {
    return true;
  }

  console.log('⚠️  MetaMask no detectado (modo simulación)');
  return false;
}

/**
 * Obtiene el proveedor de Ethereum (MetaMask)
 *
 * @returns {Object} Objeto ethereum de MetaMask
 * @throws {Error} Si MetaMask no está instalado
 */
function getEthereumProvider() {
  if (typeof window !== 'undefined' && window.ethereum) {
    return window.ethereum;
  }

  throw new Error(
    'MetaMask no está instalado. ' +
    'Por favor, instale MetaMask desde https://metamask.io'
  );
}

/**
 * ============================================
 * FUNCIÓN PRINCIPAL: HANDLE LOGIN
 * ============================================
 */

/**
 * Maneja el proceso completo de login descentralizado
 *
 * Flujo completo:
 * 1. Conectar con MetaMask y obtener la dirección del usuario
 * 2. Solicitar un challenge al servidor
 * 3. Pedir al usuario que firme el challenge con MetaMask
 * 4. Enviar la firma al servidor para verificación
 * 5. Recibir y almacenar el token de sesión
 *
 * @returns {Promise<Object>} Resultado del login con token de sesión
 *
 * @example
 * const loginButton = document.getElementById('login-btn');
 * loginButton.addEventListener('click', async () => {
 *   const result = await handleLogin();
 *   if (result.success) {
 *     console.log('Login exitoso!', result.token);
 *   }
 * });
 */
async function handleLogin() {
  console.log('\n' + '='.repeat(60));
  console.log('🔐 INICIANDO PROCESO DE LOGIN DESCENTRALIZADO');
  console.log('='.repeat(60) + '\n');

  try {
    // ==========================================
    // PASO 1: Conectar con MetaMask
    // ==========================================

    console.log('📱 PASO 1: Conectando con MetaMask...');
    console.log('-'.repeat(60));

    const userAddress = await connectWallet();
    console.log(`✅ Wallet conectada: ${userAddress}\n`);

    // ==========================================
    // PASO 2: Solicitar challenge del servidor
    // ==========================================

    console.log('📝 PASO 2: Solicitando challenge del servidor...');
    console.log('-'.repeat(60));

    const challengeData = await requestChallenge(userAddress);
    console.log('✅ Challenge recibido del servidor');
    console.log(`   Nonce: ${challengeData.nonce.substring(0, 16)}...`);
    console.log(`   Expira: ${new Date(challengeData.expiresAt).toLocaleString()}\n`);

    // ==========================================
    // PASO 3: Firmar el challenge con MetaMask
    // ==========================================

    console.log('✍️  PASO 3: Solicitando firma al usuario...');
    console.log('-'.repeat(60));

    const signature = await signChallenge(challengeData.challenge, userAddress);
    console.log('✅ Mensaje firmado por el usuario');
    console.log(`   Firma: ${signature.substring(0, 20)}...${signature.substring(signature.length - 20)}\n`);

    // ==========================================
    // PASO 4: Enviar firma al servidor
    // ==========================================

    console.log('🔍 PASO 4: Enviando firma al servidor para verificación...');
    console.log('-'.repeat(60));

    const verificationResult = await verifyWithServer(
      challengeData.challenge,
      signature,
      userAddress
    );

    // ==========================================
    // PASO 5: Procesar resultado
    // ==========================================

    if (verificationResult.success) {
      console.log('✅ VERIFICACIÓN EXITOSA!');
      console.log(`   Token de sesión recibido\n`);

      // Almacenar token en localStorage (en el navegador)
      storeSessionToken(verificationResult.token);

      // Almacenar información del usuario
      storeUserInfo(verificationResult.user);

      console.log('='.repeat(60));
      console.log('🎉 LOGIN COMPLETADO EXITOSAMENTE');
      console.log('='.repeat(60) + '\n');

      console.log('👤 Información del usuario:');
      console.log(`   Dirección: ${verificationResult.user.address}`);
      console.log(`   Tiene acceso: ${verificationResult.user.hasAccess}`);
      console.log(`   Es admin: ${verificationResult.user.isAdmin}`);
      console.log(`   Es super admin: ${verificationResult.user.isSuperAdmin}\n`);

      return {
        success: true,
        user: verificationResult.user,
        token: verificationResult.token
      };
    } else {
      console.error('❌ VERIFICACIÓN FALLIDA');
      console.error(`   Error: ${verificationResult.error}\n`);

      return {
        success: false,
        error: verificationResult.error
      };
    }

  } catch (error) {
    console.error('\n❌ ERROR EN EL PROCESO DE LOGIN:');
    console.error(`   ${error.message}\n`);

    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * ============================================
 * FUNCIONES AUXILIARES DEL FLUJO
 * ============================================
 */

/**
 * Conecta con la wallet del usuario (MetaMask)
 *
 * @returns {Promise<string>} Dirección Ethereum del usuario
 * @throws {Error} Si no se puede conectar o el usuario rechaza
 */
async function connectWallet() {
  try {
    // En el navegador con MetaMask:
    if (typeof window !== 'undefined' && window.ethereum) {
      // Solicitar acceso a la cuenta
      const accounts = await window.ethereum.request({
        method: 'eth_requestAccounts'
      });

      if (!accounts || accounts.length === 0) {
        throw new Error('No se pudo obtener ninguna cuenta de MetaMask');
      }

      return accounts[0];
    }

    // Modo simulación para testing en Node.js
    console.log('⚠️  Modo simulación: usando dirección de ejemplo');
    return '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266';

  } catch (error) {
    if (error.code === 4001) {
      throw new Error('Usuario rechazó la conexión con MetaMask');
    }
    throw new Error(`Error conectando con MetaMask: ${error.message}`);
  }
}

/**
 * Solicita un challenge al servidor backend
 *
 * @param {string} userAddress - Dirección del usuario
 * @returns {Promise<Object>} Datos del challenge
 */
async function requestChallenge(userAddress) {
  try {
    // En producción, hacer una llamada HTTP real:
    /*
    const response = await fetch(
      `${CLIENT_CONFIG.BACKEND_URL}${CLIENT_CONFIG.ENDPOINTS.GET_CHALLENGE}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ address: userAddress })
      }
    );

    if (!response.ok) {
      throw new Error('Error obteniendo challenge del servidor');
    }

    return await response.json();
    */

    // Simulación para demostración:
    console.log(`   📡 POST ${CLIENT_CONFIG.ENDPOINTS.GET_CHALLENGE}`);
    console.log(`   📤 { address: "${userAddress}" }`);

    // Importar la función del servidor (solo para demostración)
    const { generateChallenge } = require('./server.js');
    return generateChallenge(userAddress);

  } catch (error) {
    throw new Error(`Error solicitando challenge: ${error.message}`);
  }
}

/**
 * Solicita al usuario que firme el challenge con su wallet
 *
 * @param {string} challenge - Mensaje del challenge a firmar
 * @param {string} userAddress - Dirección del usuario
 * @returns {Promise<string>} Firma del usuario en formato hexadecimal
 */
async function signChallenge(challenge, userAddress) {
  try {
    // En el navegador con MetaMask:
    if (typeof window !== 'undefined' && window.ethereum) {
      const signature = await window.ethereum.request({
        method: 'personal_sign',
        params: [challenge, userAddress]
      });

      return signature;
    }

    // Modo simulación para testing
    console.log('⚠️  Modo simulación: se necesita firma real de MetaMask');
    console.log('\n📜 Mensaje a firmar:');
    console.log('┌' + '─'.repeat(58) + '┐');
    challenge.split('\n').forEach(line => {
      console.log(`│ ${line.padEnd(56)} │`);
    });
    console.log('└' + '─'.repeat(58) + '┘\n');

    throw new Error(
      'Modo simulación: se requiere una firma real de MetaMask para continuar. ' +
      'Ejecute este código en un navegador con MetaMask instalado.'
    );

  } catch (error) {
    if (error.code === 4001) {
      throw new Error('Usuario rechazó firmar el mensaje');
    }
    throw error;
  }
}

/**
 * Envía la firma al servidor para verificación
 *
 * @param {string} challenge - Challenge original
 * @param {string} signature - Firma del usuario
 * @param {string} userAddress - Dirección del usuario
 * @returns {Promise<Object>} Resultado de la verificación
 */
async function verifyWithServer(challenge, signature, userAddress) {
  try {
    // En producción, hacer una llamada HTTP real:
    /*
    const response = await fetch(
      `${CLIENT_CONFIG.BACKEND_URL}${CLIENT_CONFIG.ENDPOINTS.VERIFY_LOGIN}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challenge,
          signature,
          address: userAddress
        })
      }
    );

    if (!response.ok) {
      throw new Error('Error verificando con el servidor');
    }

    return await response.json();
    */

    // Simulación para demostración:
    console.log(`   📡 POST ${CLIENT_CONFIG.ENDPOINTS.VERIFY_LOGIN}`);
    console.log(`   📤 { challenge, signature, address }`);

    // Importar la función del servidor (solo para demostración)
    const { verifyLogin } = require('./server.js');
    return await verifyLogin(challenge, signature, userAddress);

  } catch (error) {
    throw new Error(`Error verificando con servidor: ${error.message}`);
  }
}

/**
 * ============================================
 * FUNCIONES DE ALMACENAMIENTO LOCAL
 * ============================================
 */

/**
 * Almacena el token de sesión en localStorage
 *
 * @param {string} token - Token JWT de sesión
 */
function storeSessionToken(token) {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem('auth_token', token);
    console.log('💾 Token almacenado en localStorage');
  } else {
    // En Node.js para testing
    global.sessionToken = token;
    console.log('💾 Token almacenado en memoria (modo simulación)');
  }
}

/**
 * Almacena la información del usuario en localStorage
 *
 * @param {Object} userInfo - Información del usuario
 */
function storeUserInfo(userInfo) {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem('user_info', JSON.stringify(userInfo));
    console.log('💾 Información de usuario almacenada');
  } else {
    global.userInfo = userInfo;
    console.log('💾 Información de usuario almacenada (modo simulación)');
  }
}

/**
 * Obtiene el token de sesión almacenado
 *
 * @returns {string|null} Token de sesión o null si no existe
 */
function getSessionToken() {
  if (typeof localStorage !== 'undefined') {
    return localStorage.getItem('auth_token');
  }
  return global.sessionToken || null;
}

/**
 * Obtiene la información del usuario almacenada
 *
 * @returns {Object|null} Información del usuario o null si no existe
 */
function getUserInfo() {
  if (typeof localStorage !== 'undefined') {
    const info = localStorage.getItem('user_info');
    return info ? JSON.parse(info) : null;
  }
  return global.userInfo || null;
}

/**
 * Cierra la sesión del usuario
 */
function logout() {
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('user_info');
  } else {
    delete global.sessionToken;
    delete global.userInfo;
  }
  console.log('👋 Sesión cerrada');
}

/**
 * ============================================
 * FUNCIONES DE UTILIDAD
 * ============================================
 */

/**
 * Verifica si el usuario tiene una sesión activa
 *
 * @returns {boolean} true si hay sesión activa
 */
function hasActiveSession() {
  const token = getSessionToken();
  return token !== null && token !== undefined;
}

/**
 * Obtiene la dirección actual conectada en MetaMask
 *
 * @returns {Promise<string|null>} Dirección o null
 */
async function getCurrentAddress() {
  try {
    if (typeof window !== 'undefined' && window.ethereum) {
      const accounts = await window.ethereum.request({
        method: 'eth_accounts'
      });
      return accounts[0] || null;
    }
    return null;
  } catch (error) {
    console.error('Error obteniendo dirección actual:', error);
    return null;
  }
}

/**
 * Escucha cambios de cuenta en MetaMask
 *
 * @param {Function} callback - Función a ejecutar cuando cambia la cuenta
 */
function onAccountChanged(callback) {
  if (typeof window !== 'undefined' && window.ethereum) {
    window.ethereum.on('accountsChanged', (accounts) => {
      if (accounts.length === 0) {
        // Usuario desconectó MetaMask
        logout();
        callback(null);
      } else {
        // Usuario cambió de cuenta
        callback(accounts[0]);
      }
    });
  }
}

/**
 * Escucha cambios de red en MetaMask
 *
 * @param {Function} callback - Función a ejecutar cuando cambia la red
 */
function onNetworkChanged(callback) {
  if (typeof window !== 'undefined' && window.ethereum) {
    window.ethereum.on('chainChanged', (chainId) => {
      callback(chainId);
      // Recomendar recargar la página
      window.location.reload();
    });
  }
}

/**
 * ============================================
 * EJEMPLO DE INTEGRACIÓN EN HTML
 * ============================================
 */

/**
 * Código de ejemplo para integrar en tu aplicación web
 */
const INTEGRATION_EXAMPLE = `
<!-- Botón de Login -->
<button id="login-btn">🔐 Conectar con MetaMask</button>

<!-- Información del usuario (oculto inicialmente) -->
<div id="user-info" style="display: none;">
  <p>Conectado como: <span id="user-address"></span></p>
  <button id="logout-btn">Cerrar Sesión</button>
</div>

<script>
// Importar las funciones del cliente
// import { handleLogin, logout, getUserInfo } from './client.js';

document.getElementById('login-btn').addEventListener('click', async () => {
  const result = await handleLogin();

  if (result.success) {
    // Mostrar información del usuario
    document.getElementById('user-address').textContent = result.user.address;
    document.getElementById('login-btn').style.display = 'none';
    document.getElementById('user-info').style.display = 'block';

    // Redirigir a dashboard o página protegida
    window.location.href = '/dashboard';
  } else {
    alert('Error en el login: ' + result.error);
  }
});

document.getElementById('logout-btn').addEventListener('click', () => {
  logout();
  document.getElementById('login-btn').style.display = 'block';
  document.getElementById('user-info').style.display = 'none';
});
</script>
`;

/**
 * ============================================
 * EXPORTACIONES
 * ============================================
 */

module.exports = {
  handleLogin,
  connectWallet,
  logout,
  hasActiveSession,
  getSessionToken,
  getUserInfo,
  getCurrentAddress,
  onAccountChanged,
  onNetworkChanged,
  isMetaMaskInstalled,
  INTEGRATION_EXAMPLE
};

/**
 * ============================================
 * EJECUCIÓN DIRECTA (para testing)
 * ============================================
 */

if (require.main === module) {
  console.log('📚 Cliente de Autenticación Descentralizada');
  console.log('='.repeat(60));
  console.log('\n⚠️  Este módulo está diseñado para ejecutarse en un navegador');
  console.log('   con MetaMask instalado.');
  console.log('\nPara testing, las funciones están en modo simulación.');
  console.log('\nEjemplo de integración:');
  console.log(INTEGRATION_EXAMPLE);
}
