/**
 * Script de Interacción - DecentralizedAccessControl
 *
 * Este script permite interactuar con el contrato desplegado
 * para gestionar usuarios y roles.
 */

const hre = require("hardhat");
const fs = require("fs");

async function main() {
  console.log('\n' + '='.repeat(70));
  console.log('🔧 INTERACCIÓN CON EL SISTEMA DE CONTROL DE ACCESO');
  console.log('='.repeat(70) + '\n');

  // ==========================================
  // CARGAR INFORMACIÓN DE DESPLIEGUE
  // ==========================================

  const deploymentFile = `deployment-${hre.network.name}.json`;

  if (!fs.existsSync(deploymentFile)) {
    console.error(`❌ No se encontró el archivo ${deploymentFile}`);
    console.log('   Por favor, despliega el contrato primero con: npm run deploy:localhost');
    process.exit(1);
  }

  const deploymentInfo = JSON.parse(fs.readFileSync(deploymentFile, 'utf8'));
  const contractAddress = deploymentInfo.contractAddress;

  console.log('📄 Información del Contrato:');
  console.log(`   Dirección: ${contractAddress}`);
  console.log(`   Red: ${deploymentInfo.network}\n`);

  // ==========================================
  // CONECTAR AL CONTRATO
  // ==========================================

  const [owner, user1, user2, user3] = await hre.ethers.getSigners();

  const DecentralizedAccessControl = await hre.ethers.getContractFactory("DecentralizedAccessControl");
  const contract = DecentralizedAccessControl.attach(contractAddress);

  console.log('👥 Cuentas Disponibles:');
  console.log(`   Owner (Admin): ${owner.address}`);
  console.log(`   User 1: ${user1.address}`);
  console.log(`   User 2: ${user2.address}`);
  console.log(`   User 3: ${user3.address}\n`);

  // ==========================================
  // DEMOSTRACIÓN: APROBAR USUARIOS
  // ==========================================

  console.log('📝 PASO 1: Aprobar Usuarios');
  console.log('-'.repeat(70));

  console.log('Aprobando acceso para User 1...');
  let tx = await contract.connect(owner).grantAccess(user1.address);
  await tx.wait();
  console.log(`   ✅ User 1 aprobado (tx: ${tx.hash})`);

  console.log('Aprobando acceso para User 2...');
  tx = await contract.connect(owner).grantAccess(user2.address);
  await tx.wait();
  console.log(`   ✅ User 2 aprobado (tx: ${tx.hash})\n`);

  // ==========================================
  // VERIFICAR ACCESO
  // ==========================================

  console.log('🔍 PASO 2: Verificar Acceso de Usuarios');
  console.log('-'.repeat(70));

  const user1HasAccess = await contract.hasAccess(user1.address);
  const user2HasAccess = await contract.hasAccess(user2.address);
  const user3HasAccess = await contract.hasAccess(user3.address);

  console.log(`   User 1 tiene acceso: ${user1HasAccess ? '✅ Sí' : '❌ No'}`);
  console.log(`   User 2 tiene acceso: ${user2HasAccess ? '✅ Sí' : '❌ No'}`);
  console.log(`   User 3 tiene acceso: ${user3HasAccess ? '✅ Sí' : '❌ No'}\n`);

  // ==========================================
  // OBTENER INFORMACIÓN COMPLETA
  // ==========================================

  console.log('📊 PASO 3: Información Completa de Usuarios');
  console.log('-'.repeat(70));

  const user1Info = await contract.getUserInfo(user1.address);
  console.log(`   User 1:`);
  console.log(`      Acceso Aprobado: ${user1Info.hasApprovedAccess}`);
  console.log(`      Es Admin: ${user1Info.isAdmin}`);
  console.log(`      Es Super Admin: ${user1Info.isSuperAdmin}`);

  const ownerInfo = await contract.getUserInfo(owner.address);
  console.log(`\n   Owner:`);
  console.log(`      Acceso Aprobado: ${ownerInfo.hasApprovedAccess}`);
  console.log(`      Es Admin: ${ownerInfo.isAdmin}`);
  console.log(`      Es Super Admin: ${ownerInfo.isSuperAdmin}\n`);

  // ==========================================
  // ASIGNAR ADMINISTRADOR
  // ==========================================

  console.log('👑 PASO 4: Asignar Administrador del Sitio');
  console.log('-'.repeat(70));

  console.log('Asignando rol de Site Admin a User 1...');
  tx = await contract.connect(owner).assignSiteAdmin(user1.address);
  await tx.wait();
  console.log(`   ✅ User 1 ahora es Site Admin (tx: ${tx.hash})\n`);

  const user1IsAdmin = await contract.isSiteAdmin(user1.address);
  console.log(`   Verificación: User 1 es Site Admin: ${user1IsAdmin ? '✅ Sí' : '❌ No'}\n`);

  // ==========================================
  // REVOCAR ACCESO
  // ==========================================

  console.log('🚫 PASO 5: Revocar Acceso');
  console.log('-'.repeat(70));

  console.log('Revocando acceso de User 2...');
  tx = await contract.connect(owner).revokeAccess(user2.address);
  await tx.wait();
  console.log(`   ✅ Acceso de User 2 revocado (tx: ${tx.hash})\n`);

  const user2HasAccessAfter = await contract.hasAccess(user2.address);
  console.log(`   Verificación: User 2 tiene acceso: ${user2HasAccessAfter ? '✅ Sí' : '❌ No'}\n`);

  // ==========================================
  // ESTADÍSTICAS
  // ==========================================

  console.log('📈 PASO 6: Estadísticas del Sistema');
  console.log('-'.repeat(70));

  const approvedCount = await contract.getApprovedUserCount();
  console.log(`   Total de usuarios aprobados: ${approvedCount}`);

  console.log('\n   Lista de usuarios aprobados:');
  for (let i = 0; i < approvedCount; i++) {
    const userAddress = await contract.getApprovedUserByIndex(i);
    console.log(`      ${i + 1}. ${userAddress}`);
  }

  // ==========================================
  // INFORMACIÓN DE ROLES
  // ==========================================

  console.log('\n🔑 PASO 7: Información de Roles');
  console.log('-'.repeat(70));

  const DEFAULT_ADMIN_ROLE = await contract.DEFAULT_ADMIN_ROLE();
  const SITE_ADMIN_ROLE = await contract.SITE_ADMIN_ROLE();
  const APPROVED_ACCESS_ROLE = await contract.APPROVED_ACCESS_ROLE();

  console.log(`   DEFAULT_ADMIN_ROLE:`);
  console.log(`      Hash: ${DEFAULT_ADMIN_ROLE}`);
  console.log(`      Descripción: Control total sobre el contrato\n`);

  console.log(`   SITE_ADMIN_ROLE:`);
  console.log(`      Hash: ${SITE_ADMIN_ROLE}`);
  console.log(`      Descripción: Puede aprobar/revocar usuarios\n`);

  console.log(`   APPROVED_ACCESS_ROLE:`);
  console.log(`      Hash: ${APPROVED_ACCESS_ROLE}`);
  console.log(`      Descripción: Puede autenticarse en el sistema\n`);

  // ==========================================
  // FINALIZACIÓN
  // ==========================================

  console.log('='.repeat(70));
  console.log('✅ INTERACCIÓN COMPLETADA');
  console.log('='.repeat(70) + '\n');

  console.log('📊 Resumen Final:');
  console.log(`   Usuarios aprobados: ${approvedCount}`);
  console.log(`   Administradores del sitio: ${user1IsAdmin ? '1+' : '1'} (Owner ${user1IsAdmin ? '+ User1' : ''})`);
  console.log(`   Contrato funcionando correctamente: ✅\n`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('\n❌ ERROR DURANTE LA INTERACCIÓN:\n');
    console.error(error);
    process.exit(1);
  });
