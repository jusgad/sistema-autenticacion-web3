# 📘 Manual de Integración Backend

**Sistema de Autenticación Descentralizada (SSI)**

---

## 🎯 Objetivo

Este manual explica cómo configurar y utilizar el servidor backend para verificar la autenticación de usuarios mediante firmas criptográficas y el contrato inteligente.

---

## 📋 Requisitos Previos

- Contrato `DecentralizedAccessControl` desplegado (ver [Manual de Despliegue](./MANUAL-DESPLIEGUE.md))
- Node.js v16 o superior instalado
- Archivo de configuración `.env.backend` generado durante el despliegue

---

## 🏗️ Arquitectura del Sistema

```
┌─────────────┐         ┌─────────────┐         ┌─────────────┐
│   Cliente   │         │   Backend   │         │  Blockchain │
│  (Navegador)│         │   Server    │         │  (Contrato) │
└──────┬──────┘         └──────┬──────┘         └──────┬──────┘
       │                       │                        │
       │ 1. Solicitar Challenge│                        │
       ├──────────────────────>│                        │
       │                       │                        │
       │ 2. Challenge + Nonce  │                        │
       │<──────────────────────┤                        │
       │                       │                        │
       │ 3. Firmar con MetaMask│                        │
       │                       │                        │
       │ 4. Enviar Firma       │                        │
       ├──────────────────────>│                        │
       │                       │                        │
       │                       │ 5. Verificar Firma     │
       │                       │ (ethers.verifyMessage) │
       │                       │                        │
       │                       │ 6. Consultar Acceso    │
       │                       ├───────────────────────>│
       │                       │                        │
       │                       │ 7. hasAccess(address)  │
       │                       │<───────────────────────┤
       │                       │                        │
       │ 8. Token JWT          │                        │
       │<──────────────────────┤                        │
       │                       │                        │
```

---

## ⚙️ Paso 1: Configuración del Backend

### 1.1 Copiar Configuración

Después de desplegar el contrato, copia el archivo de configuración:

```bash
cp .env.backend backend/.env
```

O crea manualmente `backend/.env`:

```bash
# Dirección del contrato desplegado
CONTRACT_ADDRESS=0x5FbDB2315678afecb367f032d93F642f64180aa3

# URL del proveedor RPC
RPC_URL=http://127.0.0.1:8545

# Chain ID de la red
CHAIN_ID=31337

# Secreto para firmar JWT (¡CAMBIAR EN PRODUCCIÓN!)
JWT_SECRET=tu-secreto-super-seguro-cambialo-ahora

# Duración del challenge (5 minutos en milisegundos)
CHALLENGE_EXPIRATION=300000

# Puerto del servidor (opcional)
PORT=3000
```

### 1.2 Generar Secreto JWT Seguro

**⚠️ CRÍTICO:** Nunca uses el secreto por defecto en producción.

Generar un secreto aleatorio seguro:

```bash
# Opción 1: Node.js
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"

# Opción 2: OpenSSL
openssl rand -hex 64

# Opción 3: Online (solo para desarrollo)
# https://randomkeygen.com/
```

Copia el resultado a `JWT_SECRET` en tu archivo `.env`.

### 1.3 Instalar Dependencias Adicionales

Si vas a crear un servidor HTTP completo (Express):

```bash
cd backend
npm install express cors jsonwebtoken body-parser
```

---

## 🔐 Paso 2: Entender el Flujo de Autenticación

### 2.1 Proceso Completo

1. **Cliente solicita challenge**
   - El frontend llama a `generateChallenge(userAddress)`
   - El servidor genera un mensaje único con un nonce

2. **Usuario firma el challenge**
   - MetaMask muestra el mensaje al usuario
   - Usuario firma (sin costo de gas)
   - MetaMask retorna la firma

3. **Cliente envía firma al servidor**
   - El frontend envía: challenge, firma y dirección

4. **Servidor verifica**
   - Recupera la dirección del firmante
   - Verifica que coincida con la dirección proporcionada
   - Consulta el contrato: `hasAccess(address)`

5. **Servidor genera token**
   - Si todo es válido, genera un JWT
   - El cliente almacena el token para futuras peticiones

### 2.2 Protecciones de Seguridad

| Amenaza | Protección |
|---------|------------|
| **Replay Attack** | Nonce único + timestamp + eliminación del challenge después de uso |
| **Man-in-the-Middle** | Firmas criptográficas + HTTPS en producción |
| **Suplantación** | Verificación criptográfica con `ethers.verifyMessage` |
| **Acceso no autorizado** | Verificación on-chain con `hasAccess()` |
| **Expiración** | Challenges expiran después de 5 minutos |

---

## 📝 Paso 3: Funciones Principales del Backend

### 3.1 Función `generateChallenge(userAddress)`

**Propósito:** Crear un desafío único para que el usuario firme

**Parámetros:**
- `userAddress` (string): Dirección Ethereum del usuario (0x...)

**Retorna:**
```javascript
{
  challenge: "🔐 Autenticación Descentralizada\n...",
  nonce: "a1b2c3...",
  expiresAt: 1705320000000,
  timestamp: 1705319700000
}
```

**Ejemplo de uso:**

```javascript
const { generateChallenge } = require('./server.js');

// Usuario solicita login
app.post('/api/auth/challenge', (req, res) => {
  const { address } = req.body;

  try {
    const challengeData = generateChallenge(address);
    res.json(challengeData);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});
```

**Estructura del mensaje del challenge:**

```
🔐 Autenticación Descentralizada

Dominio: mi-aplicacion.com
Acción: Iniciar Sesión

Dirección: 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
Nonce: a1b2c3d4e5f6...
Timestamp: 1705319700000

⚠️  IMPORTANTE:
- Firme este mensaje solo si confía en este sitio
- Esta firma no realizará ninguna transacción
- Esta firma no costará gas

Este mensaje expira en 300 segundos
```

**⚠️ RIESGOS DE ATAQUES REPLAY:**

Un **ataque replay** ocurre cuando un atacante intercepta una firma válida y la reutiliza.

**Protecciones implementadas:**

1. **Nonce único criptográfico**
   ```javascript
   const nonce = crypto.randomBytes(32).toString('hex');
   ```

2. **Timestamp en el mensaje**
   - Incluido en el mensaje firmado
   - Verifica frescura del challenge

3. **Almacenamiento temporal**
   - Challenge guardado en memoria/Redis
   - Eliminado después de un uso exitoso

4. **Expiración automática**
   - Challenges válidos solo por 5 minutos
   - Limpieza periódica de challenges expirados

**Ejemplo de ataque replay prevenido:**

```javascript
// ❌ SIN protección (VULNERABLE)
function loginInsecure(signature, address) {
  const message = "Login to my app"; // ¡Siempre el mismo!
  const signer = ethers.verifyMessage(message, signature);
  if (signer === address) {
    return generateToken(address); // ¡VULNERABLE AL REPLAY!
  }
}

// ✅ CON protección (SEGURO)
function loginSecure(challenge, signature, address) {
  // 1. Verificar que el challenge existe
  const stored = activeChallenges.get(address);
  if (!stored || stored.challenge !== challenge) {
    throw new Error('Challenge inválido');
  }

  // 2. Verificar expiración
  if (Date.now() > stored.expiresAt) {
    throw new Error('Challenge expirado');
  }

  // 3. Verificar firma
  const signer = ethers.verifyMessage(challenge, signature);
  if (signer !== address) {
    throw new Error('Firma inválida');
  }

  // 4. ELIMINAR challenge (previene replay)
  activeChallenges.delete(address);

  // 5. Generar token
  return generateToken(address);
}
```

### 3.2 Función `verifyLogin(challenge, signature, userAddress)`

**Propósito:** Verificar la firma del usuario y su acceso en el contrato

**Parámetros:**
- `challenge` (string): Mensaje original del challenge
- `signature` (string): Firma del usuario (0x...)
- `userAddress` (string): Dirección que el usuario afirma tener

**Retorna:**
```javascript
// Éxito
{
  success: true,
  token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  user: {
    address: "0xf39Fd...",
    hasAccess: true,
    isAdmin: false,
    isSuperAdmin: false
  },
  message: "Autenticación exitosa"
}

// Fallo
{
  success: false,
  error: "Acceso denegado: Su dirección no tiene permisos...",
  message: "Autenticación fallida"
}
```

**Pasos de verificación internos:**

```javascript
async function verifyLogin(challenge, signature, userAddress) {
  // 1. Validar formato
  if (!ethers.isAddress(userAddress)) {
    throw new Error('Dirección inválida');
  }

  // 2. Verificar que el challenge existe
  const stored = activeChallenges.get(userAddress);
  if (!stored) {
    throw new Error('No existe un challenge activo');
  }

  // 3. Verificar expiración
  if (Date.now() > stored.expiresAt) {
    activeChallenges.delete(userAddress);
    throw new Error('Challenge expirado');
  }

  // 4. Verificar que el challenge coincide
  if (stored.challenge !== challenge) {
    throw new Error('Challenge no coincide');
  }

  // 5. Recuperar dirección del firmante
  const recoveredAddress = ethers.verifyMessage(challenge, signature);

  // 6. Verificar que las direcciones coinciden
  if (recoveredAddress.toLowerCase() !== userAddress.toLowerCase()) {
    throw new Error('La firma no coincide con la dirección');
  }

  // 7. Verificar acceso en el contrato
  const hasAccess = await contract.hasAccess(userAddress);
  if (!hasAccess) {
    throw new Error('Acceso denegado: no tiene permisos');
  }

  // 8. Eliminar challenge (prevenir replay)
  activeChallenges.delete(userAddress);

  // 9. Generar token JWT
  const token = generateSessionToken({
    address: userAddress,
    hasAccess: hasAccess,
    // ... otros datos
  });

  return { success: true, token, user: { ... } };
}
```

**Ejemplo de uso en Express:**

```javascript
app.post('/api/auth/verify', async (req, res) => {
  const { challenge, signature, address } = req.body;

  try {
    const result = await verifyLogin(challenge, signature, address);

    if (result.success) {
      res.json(result);
    } else {
      res.status(401).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});
```

---

## 🌐 Paso 4: Configurar el Proveedor de Blockchain

### 4.1 Opciones de Proveedores RPC

| Proveedor | Uso | URL | Costo |
|-----------|-----|-----|-------|
| **Localhost** | Desarrollo | `http://127.0.0.1:8545` | Gratis |
| **Infura** | Testnet/Mainnet | `https://sepolia.infura.io/v3/API_KEY` | Gratis (50k req/día) |
| **Alchemy** | Testnet/Mainnet | `https://eth-sepolia.g.alchemy.com/v2/API_KEY` | Gratis (300M req/mes) |
| **Quicknode** | Testnet/Mainnet | `https://...quicknode.pro/...` | Desde $9/mes |
| **Nodo Propio** | Producción | `http://tu-nodo:8545` | Costo de infraestructura |

### 4.2 Configuración en el Código

```javascript
const { ethers } = require('ethers');

// Leer configuración del .env
const CONFIG = {
  RPC_URL: process.env.RPC_URL,
  CONTRACT_ADDRESS: process.env.CONTRACT_ADDRESS,
  CHAIN_ID: parseInt(process.env.CHAIN_ID)
};

// Inicializar proveedor
const provider = new ethers.JsonRpcProvider(CONFIG.RPC_URL);

// Conectar al contrato
const contract = new ethers.Contract(
  CONFIG.CONTRACT_ADDRESS,
  [
    "function hasAccess(address user) public view returns (bool)",
    "function getUserInfo(address user) public view returns (bool, bool, bool)"
  ],
  provider
);

// Verificar conexión
async function checkConnection() {
  try {
    const network = await provider.getNetwork();
    console.log('✅ Conectado a:', network.name);
    console.log('   Chain ID:', network.chainId);

    const code = await provider.getCode(CONFIG.CONTRACT_ADDRESS);
    if (code === '0x') {
      throw new Error('Contrato no encontrado en esta dirección');
    }
    console.log('✅ Contrato encontrado');
  } catch (error) {
    console.error('❌ Error de conexión:', error.message);
    process.exit(1);
  }
}

checkConnection();
```

### 4.3 Manejo de Errores de Conexión

```javascript
// Retry automático en caso de fallo
async function callContractWithRetry(fn, maxRetries = 3) {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error) {
      if (i === maxRetries - 1) throw error;

      console.warn(`Intento ${i + 1} fallido, reintentando...`);
      await new Promise(resolve => setTimeout(resolve, 1000 * (i + 1)));
    }
  }
}

// Uso
const hasAccess = await callContractWithRetry(
  () => contract.hasAccess(userAddress)
);
```

---

## 🔒 Paso 5: Seguridad en Producción

### 5.1 Checklist de Seguridad

- [ ] **HTTPS obligatorio** - Nunca usar HTTP en producción
- [ ] **JWT_SECRET fuerte** - Al menos 64 caracteres aleatorios
- [ ] **Rate limiting** - Limitar requests por IP
- [ ] **CORS configurado** - Solo orígenes permitidos
- [ ] **Validación de entrada** - Sanitizar todos los inputs
- [ ] **Logging** - Registrar intentos de autenticación
- [ ] **Monitoreo** - Alertas de actividad sospechosa
- [ ] **Backup del proveedor** - Failover a proveedor secundario

### 5.2 Implementar Rate Limiting

```javascript
const rateLimit = require('express-rate-limit');

// Limitar requests de challenges
const challengeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 10, // 10 challenges por IP
  message: 'Demasiados intentos, intente más tarde'
});

app.post('/api/auth/challenge', challengeLimiter, (req, res) => {
  // ... lógica del challenge
});

// Limitar intentos de login
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5, // 5 intentos por IP
  message: 'Demasiados intentos de login'
});

app.post('/api/auth/verify', loginLimiter, async (req, res) => {
  // ... lógica de verificación
});
```

### 5.3 Configurar CORS

```javascript
const cors = require('cors');

// Desarrollo (permite todo)
if (process.env.NODE_ENV === 'development') {
  app.use(cors());
}

// Producción (solo orígenes permitidos)
if (process.env.NODE_ENV === 'production') {
  app.use(cors({
    origin: ['https://mi-app.com', 'https://www.mi-app.com'],
    credentials: true
  }));
}
```

### 5.4 Almacenamiento de Challenges en Producción

En producción, usa Redis en lugar de memoria:

```javascript
const Redis = require('ioredis');
const redis = new Redis(process.env.REDIS_URL);

// Guardar challenge
async function saveChallenge(address, challengeData) {
  const key = `challenge:${address}`;
  const ttl = Math.floor(CONFIG.CHALLENGE_EXPIRATION / 1000); // segundos

  await redis.setex(
    key,
    ttl,
    JSON.stringify(challengeData)
  );
}

// Obtener challenge
async function getChallenge(address) {
  const key = `challenge:${address}`;
  const data = await redis.get(key);
  return data ? JSON.parse(data) : null;
}

// Eliminar challenge
async function deleteChallenge(address) {
  const key = `challenge:${address}`;
  await redis.del(key);
}
```

---

## 📊 Paso 6: Monitoreo y Logging

### 6.1 Logging de Eventos

```javascript
const winston = require('winston');

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.json(),
  transports: [
    new winston.transports.File({ filename: 'error.log', level: 'error' }),
    new winston.transports.File({ filename: 'combined.log' })
  ]
});

// Logging de autenticación exitosa
logger.info('Login exitoso', {
  address: userAddress,
  timestamp: new Date().toISOString(),
  ip: req.ip
});

// Logging de intento fallido
logger.warn('Login fallido', {
  address: userAddress,
  reason: 'Acceso denegado',
  ip: req.ip
});
```

### 6.2 Métricas Importantes

- Número de challenges generados
- Número de logins exitosos
- Número de logins fallidos
- Tiempo promedio de verificación
- Errores de conexión al contrato

---

## 🚀 Paso 7: Despliegue del Backend

### 7.1 Servidor Express Completo

Ver `backend/server-express.js` (incluido en el proyecto).

### 7.2 Iniciar Servidor

```bash
cd backend
node server-express.js
```

**Salida esperada:**
```
✅ Proveedor de blockchain inicializado
   Red: http://127.0.0.1:8545
   Contrato: 0x5FbDB...
🚀 Servidor escuchando en http://localhost:3000
```

### 7.3 Endpoints Disponibles

| Método | Ruta | Descripción |
|--------|------|-------------|
| POST | `/api/auth/challenge` | Generar challenge |
| POST | `/api/auth/verify` | Verificar firma y login |
| GET | `/api/auth/session` | Verificar sesión activa |
| POST | `/api/auth/logout` | Cerrar sesión |

---

## ✅ Próximos Pasos

Continúa con el [Manual del Usuario Final](./MANUAL-USUARIO.md) para entender cómo los usuarios interactúan con el sistema.

---

**📚 Recursos Adicionales:**
- [Documentación de Ethers.js](https://docs.ethers.org/)
- [Guía de Seguridad JWT](https://jwt.io/introduction)
- [Best Practices de Express](https://expressjs.com/en/advanced/best-practice-security.html)
