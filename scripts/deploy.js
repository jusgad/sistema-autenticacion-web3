/**
 * Script de Despliegue - DecentralizedAccessControl
 *
 * Este script despliega el contrato de control de acceso descentralizado
 * y configura los roles iniciales.
 */

const hre = require("hardhat");
const fs = require("fs");

async function main() {
  console.log('\n' + '='.repeat(70));
  console.log('🚀 DESPLIEGUE DEL SISTEMA DE AUTENTICACIÓN DESCENTRALIZADA');
  console.log('='.repeat(70) + '\n');

  // ==========================================
  // PASO 1: Obtener información del deployer
  // ==========================================

  const [deployer] = await hre.ethers.getSigners();

  console.log('📍 INFORMACIÓN DEL DEPLOYER');
  console.log('-'.repeat(70));
  console.log(`   Dirección: ${deployer.address}`);
  console.log(`   Balance: ${hre.ethers.formatEther(await hre.ethers.provider.getBalance(deployer.address))} ETH`);
  console.log(`   Red: ${hre.network.name}`);
  console.log(`   Chain ID: ${(await hre.ethers.provider.getNetwork()).chainId}\n`);

  // ==========================================
  // PASO 2: Desplegar el contrato
  // ==========================================

  console.log('⏳ DESPLEGANDO CONTRATO DecentralizedAccessControl...');
  console.log('-'.repeat(70));

  const DecentralizedAccessControl = await hre.ethers.getContractFactory("DecentralizedAccessControl");
  const accessControl = await DecentralizedAccessControl.deploy();

  await accessControl.waitForDeployment();

  const contractAddress = await accessControl.getAddress();

  console.log('✅ Contrato desplegado exitosamente!');
  console.log(`   Dirección del contrato: ${contractAddress}\n`);

  // ==========================================
  // PASO 3: Verificar roles iniciales
  // ==========================================

  console.log('🔍 VERIFICANDO ROLES INICIALES');
  console.log('-'.repeat(70));

  // Obtener los hashes de los roles
  const DEFAULT_ADMIN_ROLE = await accessControl.DEFAULT_ADMIN_ROLE();
  const SITE_ADMIN_ROLE = await accessControl.SITE_ADMIN_ROLE();
  const APPROVED_ACCESS_ROLE = await accessControl.APPROVED_ACCESS_ROLE();

  console.log('📋 Hashes de Roles:');
  console.log(`   DEFAULT_ADMIN_ROLE: ${DEFAULT_ADMIN_ROLE}`);
  console.log(`   SITE_ADMIN_ROLE: ${SITE_ADMIN_ROLE}`);
  console.log(`   APPROVED_ACCESS_ROLE: ${APPROVED_ACCESS_ROLE}\n`);

  // Verificar que el deployer tiene los roles correctos
  const isDefaultAdmin = await accessControl.isDefaultAdmin(deployer.address);
  const isSiteAdmin = await accessControl.isSiteAdmin(deployer.address);

  console.log('👤 Roles del Deployer:');
  console.log(`   Es Default Admin: ${isDefaultAdmin ? '✅ Sí' : '❌ No'}`);
  console.log(`   Es Site Admin: ${isSiteAdmin ? '✅ Sí' : '❌ No'}\n`);

  // ==========================================
  // PASO 4: Información del estado inicial
  // ==========================================

  console.log('📊 ESTADO INICIAL DEL CONTRATO');
  console.log('-'.repeat(70));

  const approvedUserCount = await accessControl.getApprovedUserCount();
  console.log(`   Usuarios aprobados: ${approvedUserCount}`);
  console.log(`   Contrato pausado: No (el contrato no tiene pausa inicialmente)\n`);

  // ==========================================
  // PASO 5: Guardar información de despliegue
  // ==========================================

  console.log('💾 GUARDANDO INFORMACIÓN DE DESPLIEGUE');
  console.log('-'.repeat(70));

  const deploymentInfo = {
    network: hre.network.name,
    chainId: Number((await hre.ethers.provider.getNetwork()).chainId),
    contractAddress: contractAddress,
    deployer: deployer.address,
    deploymentTime: new Date().toISOString(),
    blockNumber: await hre.ethers.provider.getBlockNumber(),
    roles: {
      DEFAULT_ADMIN_ROLE: DEFAULT_ADMIN_ROLE,
      SITE_ADMIN_ROLE: SITE_ADMIN_ROLE,
      APPROVED_ACCESS_ROLE: APPROVED_ACCESS_ROLE
    },
    abi: [
      "function hasAccess(address user) public view returns (bool)",
      "function grantAccess(address user) external",
      "function revokeAccess(address user) external",
      "function assignSiteAdmin(address newAdmin) external",
      "function revokeSiteAdmin(address admin) external",
      "function isSiteAdmin(address admin) public view returns (bool)",
      "function isDefaultAdmin(address admin) public view returns (bool)",
      "function getUserInfo(address user) public view returns (bool, bool, bool)"
    ]
  };

  // Guardar en JSON
  const deploymentFilePath = `deployment-${hre.network.name}.json`;
  fs.writeFileSync(
    deploymentFilePath,
    JSON.stringify(deploymentInfo, null, 2)
  );

  console.log(`   ✅ Información guardada en: ${deploymentFilePath}\n`);

  // Guardar configuración para el backend
  const backendConfig = `# Configuración del Backend - Autenticación Descentralizada
# Generado automáticamente el ${new Date().toISOString()}

# Dirección del contrato desplegado
CONTRACT_ADDRESS=${contractAddress}

# URL del proveedor RPC
RPC_URL=${process.env.RPC_URL || 'http://127.0.0.1:8545'}

# Chain ID de la red
CHAIN_ID=${(await hre.ethers.provider.getNetwork()).chainId}

# Secreto para JWT (¡CAMBIAR EN PRODUCCIÓN!)
JWT_SECRET=your-secret-key-change-in-production

# Duración del challenge (en milisegundos, 5 minutos por defecto)
CHALLENGE_EXPIRATION=300000
`;

  fs.writeFileSync('.env.backend', backendConfig);
  console.log(`   ✅ Configuración del backend guardada en: .env.backend\n`);

  // ==========================================
  // PASO 6: Instrucciones post-despliegue
  // ==========================================

  console.log('📝 PRÓXIMOS PASOS');
  console.log('-'.repeat(70));
  console.log('\n1️⃣  Verificar el contrato en Etherscan (si está en testnet/mainnet):');
  console.log(`   npx hardhat verify --network ${hre.network.name} ${contractAddress}\n`);

  console.log('2️⃣  Aprobar usuarios para que puedan hacer login:');
  console.log(`   await contract.grantAccess("0x_direccion_del_usuario");\n`);

  console.log('3️⃣  Configurar el backend:');
  console.log(`   - Copiar .env.backend a backend/.env`);
  console.log(`   - Actualizar JWT_SECRET con un valor seguro\n`);

  console.log('4️⃣  Asignar administradores adicionales (opcional):');
  console.log(`   await contract.assignSiteAdmin("0x_direccion_del_admin");\n`);

  console.log('5️⃣  Iniciar el servidor backend:');
  console.log(`   cd backend && node server.js\n`);

  // ==========================================
  // PASO 7: Ejemplo de uso
  // ==========================================

  console.log('💡 EJEMPLO DE USO EN JAVASCRIPT');
  console.log('-'.repeat(70));

  const exampleCode = `
// Conectar al contrato
const { ethers } = require('ethers');
const provider = new ethers.JsonRpcProvider('${process.env.RPC_URL || 'http://127.0.0.1:8545'}');
const contract = new ethers.Contract(
  '${contractAddress}',
  ${JSON.stringify(deploymentInfo.abi, null, 2)},
  provider
);

// Verificar si un usuario tiene acceso
const userAddress = '0x...';
const hasAccess = await contract.hasAccess(userAddress);
console.log(\`Usuario tiene acceso: \${hasAccess}\`);

// Obtener información completa del usuario
const [hasApprovedAccess, isAdmin, isSuperAdmin] = await contract.getUserInfo(userAddress);
console.log(\`Acceso: \${hasApprovedAccess}, Admin: \${isAdmin}, Super Admin: \${isSuperAdmin}\`);
`;

  console.log(exampleCode);

  // ==========================================
  // FINALIZACIÓN
  // ==========================================

  console.log('='.repeat(70));
  console.log('✨ DESPLIEGUE COMPLETADO EXITOSAMENTE');
  console.log('='.repeat(70) + '\n');

  console.log(`📄 Dirección del contrato: ${contractAddress}`);
  console.log(`🔗 Red: ${hre.network.name}`);
  console.log(`👤 Deployer: ${deployer.address}\n`);
}

// Manejo de errores
main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('\n❌ ERROR DURANTE EL DESPLIEGUE:\n');
    console.error(error);
    process.exit(1);
  });
