# 📘 Manual de Despliegue del Contrato

**Sistema de Autenticación Descentralizada (SSI)**

---

## 🎯 Objetivo

Este manual proporciona instrucciones paso a paso para que los desarrolladores compilen y desplieguen el contrato inteligente `DecentralizedAccessControl` en una red EVM (Ethereum Virtual Machine).

---

## 📋 Requisitos Previos

Antes de comenzar, asegúrate de tener instalado:

- **Node.js** v16 o superior ([Descargar Node.js](https://nodejs.org/))
- **npm** o **yarn** (viene con Node.js)
- **Git** ([Descargar Git](https://git-scm.com/))
- **MetaMask** u otra wallet compatible ([Instalar MetaMask](https://metamask.io/))

---

## 🚀 Paso 1: Instalación del Proyecto

### 1.1 Clonar o Navegar al Proyecto

```bash
cd ssi-authentication-system
```

### 1.2 Instalar Dependencias

```bash
npm install
```

Esto instalará:
- Hardhat (framework de desarrollo)
- OpenZeppelin Contracts (bibliotecas de seguridad)
- Ethers.js (biblioteca para interactuar con Ethereum)
- Otras dependencias necesarias

---

## ⚙️ Paso 2: Configuración

### 2.1 Crear Archivo de Variables de Entorno

Copia el archivo de ejemplo:

```bash
cp .env.example .env
```

### 2.2 Editar el Archivo `.env`

Abre el archivo `.env` con tu editor de texto favorito y configura las siguientes variables:

```bash
# Para Red Local (Desarrollo)
RPC_URL=http://127.0.0.1:8545
CHAIN_ID=31337

# Para Testnet Sepolia
PRIVATE_KEY=tu_clave_privada_sin_0x
SEPOLIA_RPC_URL=https://sepolia.infura.io/v3/TU_API_KEY_DE_INFURA
ETHERSCAN_API_KEY=tu_api_key_de_etherscan

# Para Mainnet (Producción)
MAINNET_RPC_URL=https://mainnet.infura.io/v3/TU_API_KEY_DE_INFURA
```

**⚠️ IMPORTANTE:**
- **NUNCA** compartas tu `PRIVATE_KEY`
- **NUNCA** subas el archivo `.env` a repositorios públicos
- La `PRIVATE_KEY` es tu clave privada **sin el prefijo 0x**

### 2.3 Obtener Claves de API

#### Infura (Proveedor RPC)

1. Visita [Infura.io](https://infura.io/)
2. Crea una cuenta gratuita
3. Crea un nuevo proyecto
4. Copia el Project ID y úsalo en la URL:
   ```
   https://sepolia.infura.io/v3/TU_PROJECT_ID
   ```

#### Etherscan (Para Verificación)

1. Visita [Etherscan.io](https://etherscan.io/)
2. Crea una cuenta
3. Ve a "API Keys" y genera una nueva clave
4. Copia la API Key a tu archivo `.env`

### 2.4 Obtener ETH de Prueba (Para Testnet)

Para Sepolia:
1. Visita [Sepolia Faucet](https://sepoliafaucet.com/)
2. Ingresa tu dirección de wallet
3. Solicita ETH de prueba (puede tomar unos minutos)

---

## 🔨 Paso 3: Compilación del Contrato

Compila los contratos inteligentes:

```bash
npm run compile
```

**Salida esperada:**
```
Compiled 10 Solidity files successfully
```

**Archivos generados:**
- `artifacts/` - Contiene los ABIs y bytecode compilados
- `cache/` - Caché de compilación (ignorado por Git)

---

## 🌐 Paso 4: Despliegue del Contrato

### 4.1 Despliegue en Red Local (Desarrollo)

#### Opción A: Red Hardhat (Recomendado para Desarrollo)

**Terminal 1** - Iniciar nodo local:
```bash
npm run node
```

Esto iniciará una blockchain local en `http://127.0.0.1:8545` con 20 cuentas de prueba.

**Terminal 2** - Desplegar contrato:
```bash
npm run deploy:localhost
```

#### Opción B: Red Hardhat Temporal

```bash
npx hardhat run scripts/deploy.js
```

Esto usa una red temporal que se destruye después del script.

### 4.2 Despliegue en Testnet (Sepolia)

**Requisitos previos:**
- Tener ETH de prueba en tu wallet
- Haber configurado `PRIVATE_KEY` y `SEPOLIA_RPC_URL` en `.env`

**Comando de despliegue:**
```bash
npm run deploy:sepolia
```

**Tiempo estimado:** 15-30 segundos

### 4.3 Despliegue en Mainnet (Producción)

**⚠️ ADVERTENCIA:** El despliegue en Mainnet cuesta ETH real. Asegúrate de:
- Haber probado exhaustivamente en testnet
- Tener ETH suficiente para el gas
- Haber realizado una auditoría de seguridad

**Comando de despliegue:**
```bash
npm run deploy:mainnet
```

---

## 📄 Paso 5: Información del Despliegue

Después del despliegue exitoso, el script generará dos archivos:

### 5.1 `deployment-{network}.json`

Contiene toda la información del despliegue:

```json
{
  "network": "sepolia",
  "chainId": 11155111,
  "contractAddress": "0x5FbDB2315678afecb367f032d93F642f64180aa3",
  "deployer": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
  "deploymentTime": "2024-01-15T10:30:00.000Z",
  "blockNumber": 12345678,
  "roles": {
    "DEFAULT_ADMIN_ROLE": "0x0000000000000000000000000000000000000000000000000000000000000000",
    "SITE_ADMIN_ROLE": "0x00746c65....",
    "APPROVED_ACCESS_ROLE": "0x9f2df0fe..."
  }
}
```

### 5.2 `.env.backend`

Configuración lista para el backend:

```bash
CONTRACT_ADDRESS=0x5FbDB2315678afecb367f032d93F642f64180aa3
RPC_URL=http://127.0.0.1:8545
CHAIN_ID=31337
JWT_SECRET=your-secret-key-change-in-production
CHALLENGE_EXPIRATION=300000
```

**Copia este archivo al backend:**
```bash
cp .env.backend backend/.env
```

---

## 🔑 Paso 6: Obtener los Hashes de los Roles

Los hashes de los roles se calculan con `keccak256` de los nombres de los roles.

### Roles Disponibles

| Rol | Nombre | Hash | Permisos |
|-----|--------|------|----------|
| **DEFAULT_ADMIN_ROLE** | (vacío) | `0x0000...0000` | Control total del contrato |
| **SITE_ADMIN_ROLE** | `"SITE_ADMIN_ROLE"` | `0x...` (ver deployment.json) | Aprobar/revocar usuarios |
| **APPROVED_ACCESS_ROLE** | `"APPROVED_ACCESS_ROLE"` | `0x...` (ver deployment.json) | Acceso al sistema |

### Calcular Hashes Manualmente

Si necesitas calcular los hashes manualmente:

#### Usando Ethers.js

```javascript
const { ethers } = require('ethers');

const SITE_ADMIN_ROLE = ethers.id("SITE_ADMIN_ROLE");
console.log("SITE_ADMIN_ROLE:", SITE_ADMIN_ROLE);

const APPROVED_ACCESS_ROLE = ethers.id("APPROVED_ACCESS_ROLE");
console.log("APPROVED_ACCESS_ROLE:", APPROVED_ACCESS_ROLE);
```

#### Usando Solidity

```solidity
bytes32 public constant SITE_ADMIN_ROLE = keccak256("SITE_ADMIN_ROLE");
bytes32 public constant APPROVED_ACCESS_ROLE = keccak256("APPROVED_ACCESS_ROLE");
```

#### Desde el Contrato Desplegado

```javascript
const contract = await ethers.getContractAt("DecentralizedAccessControl", contractAddress);

const DEFAULT_ADMIN_ROLE = await contract.DEFAULT_ADMIN_ROLE();
const SITE_ADMIN_ROLE = await contract.SITE_ADMIN_ROLE();
const APPROVED_ACCESS_ROLE = await contract.APPROVED_ACCESS_ROLE();

console.log({
  DEFAULT_ADMIN_ROLE,
  SITE_ADMIN_ROLE,
  APPROVED_ACCESS_ROLE
});
```

---

## ✅ Paso 7: Verificación del Contrato en Etherscan

La verificación permite que el código fuente sea público y auditable.

### 7.1 Verificación en Sepolia

```bash
npx hardhat verify --network sepolia DIRECCION_DEL_CONTRATO
```

**Ejemplo:**
```bash
npx hardhat verify --network sepolia 0x5FbDB2315678afecb367f032d93F642f64180aa3
```

### 7.2 Verificación Exitosa

Si la verificación es exitosa, verás:

```
Successfully verified contract DecentralizedAccessControl on Etherscan.
https://sepolia.etherscan.io/address/0x5FbDB2.../contract
```

### 7.3 Solución de Problemas de Verificación

**Error: "Contract source code already verified"**
- El contrato ya fue verificado anteriormente

**Error: "Unable to locate ContractCode"**
- Espera unos minutos y vuelve a intentar
- El contrato aún no se ha propagado en Etherscan

**Error: "Invalid API Key"**
- Verifica que `ETHERSCAN_API_KEY` en `.env` sea correcta

---

## 🧪 Paso 8: Pruebas Post-Despliegue

### 8.1 Verificar Roles del Deployer

```bash
npx hardhat console --network localhost
```

```javascript
const contract = await ethers.getContractAt(
  "DecentralizedAccessControl",
  "DIRECCION_DEL_CONTRATO"
);

const [deployer] = await ethers.getSigners();

// Verificar roles
const isDefaultAdmin = await contract.isDefaultAdmin(deployer.address);
const isSiteAdmin = await contract.isSiteAdmin(deployer.address);

console.log("Es Default Admin:", isDefaultAdmin); // true
console.log("Es Site Admin:", isSiteAdmin);       // true
```

### 8.2 Aprobar el Primer Usuario

```javascript
// Aprobar una dirección para acceso
const userAddress = "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb";
const tx = await contract.grantAccess(userAddress);
await tx.wait();

console.log("Usuario aprobado:", userAddress);

// Verificar acceso
const hasAccess = await contract.hasAccess(userAddress);
console.log("Tiene acceso:", hasAccess); // true
```

### 8.3 Script de Interacción Automatizado

```bash
npm run interact
```

Este script:
1. Aprueba varios usuarios de prueba
2. Verifica sus permisos
3. Asigna un administrador adicional
4. Revoca acceso a un usuario
5. Muestra estadísticas del sistema

---

## 📊 Paso 9: Costos de Gas Estimados

| Red | Despliegue | Grant Access | Revoke Access |
|-----|------------|--------------|---------------|
| **Localhost** | ~0 ETH | ~0 ETH | ~0 ETH |
| **Sepolia** | ~0.001 ETH | ~0.0001 ETH | ~0.0001 ETH |
| **Mainnet** | ~$30-100 USD | ~$5-15 USD | ~$5-15 USD |

*Nota: Los costos varían según el precio del gas*

### Ver Reporte de Gas

```bash
npm run test:gas
```

---

## 🔧 Solución de Problemas Comunes

### Error: "Insufficient funds"

**Causa:** No tienes suficiente ETH para pagar el gas

**Solución:**
- Para testnet: Obtén más ETH del faucet
- Para mainnet: Deposita más ETH en tu wallet

### Error: "Nonce too high"

**Causa:** La transacción tiene un nonce incorrecto

**Solución:**
```bash
# Reiniciar cuenta en Hardhat
npx hardhat clean
npx hardhat node

# O resetear MetaMask: Configuración > Avanzado > Resetear Cuenta
```

### Error: "Cannot find module"

**Causa:** Dependencias no instaladas

**Solución:**
```bash
rm -rf node_modules package-lock.json
npm install
```

### Error: "Invalid private key"

**Causa:** Formato incorrecto de la clave privada

**Solución:**
- Asegúrate de que la clave NO tenga el prefijo `0x`
- Verifica que tenga exactamente 64 caracteres hexadecimales

---

## 📚 Recursos Adicionales

- [Documentación de Hardhat](https://hardhat.org/docs)
- [OpenZeppelin AccessControl](https://docs.openzeppelin.com/contracts/access-control)
- [Ethers.js Docs](https://docs.ethers.org/v6/)
- [Guía de Seguridad](./GUIA-SEGURIDAD.md)

---

## ✅ Checklist de Despliegue

Antes de desplegar en producción:

- [ ] Código compilado sin errores
- [ ] Tests pasando al 100%
- [ ] Contrato auditado por terceros
- [ ] Variables de entorno configuradas correctamente
- [ ] ETH suficiente para el gas
- [ ] Backup de la clave privada en lugar seguro
- [ ] Plan de recuperación en caso de problemas
- [ ] Documentación actualizada
- [ ] Equipo notificado del despliegue
- [ ] Contrato verificado en Etherscan

---

**✨ ¡Felicidades!** Has desplegado exitosamente tu contrato de autenticación descentralizada.

Continúa con el [Manual de Integración Backend](./MANUAL-BACKEND.md).
