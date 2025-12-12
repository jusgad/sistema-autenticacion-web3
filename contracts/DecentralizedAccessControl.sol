// SPDX-License-Identifier: MIT
pragma solidity ^0.8.18;

import "@openzeppelin/contracts/access/AccessControl.sol";

/**
 * @title DecentralizedAccessControl
 * @dev Sistema de Control de Acceso Descentralizado para autenticación basada en blockchain
 * @notice Este contrato permite gestionar roles de acceso de usuarios para un sistema de autenticación descentralizada (SSI)
 *
 * Características principales:
 * - Control de acceso basado en roles (RBAC) usando OpenZeppelin AccessControl
 * - Tres niveles de roles: Administrador General, Administrador del Sitio y Usuario Aprobado
 * - Funciones para gestionar permisos de forma segura y auditable
 */
contract DecentralizedAccessControl is AccessControl {

    // ============================================
    // DEFINICIÓN DE ROLES
    // ============================================

    /**
     * @dev SITE_ADMIN_ROLE - Rol de Administrador del Sitio
     * Los administradores del sitio pueden:
     * - Aprobar usuarios (asignar APPROVED_ACCESS_ROLE)
     * - Revocar acceso a usuarios
     * - Gestionar permisos de acceso al sistema
     *
     * Hash del rol: keccak256("SITE_ADMIN_ROLE")
     */
    bytes32 public constant SITE_ADMIN_ROLE = keccak256("SITE_ADMIN_ROLE");

    /**
     * @dev APPROVED_ACCESS_ROLE - Rol de Usuario Aprobado
     * Los usuarios con este rol pueden:
     * - Autenticarse en el sistema
     * - Acceder a funcionalidades protegidas
     *
     * Hash del rol: keccak256("APPROVED_ACCESS_ROLE")
     */
    bytes32 public constant APPROVED_ACCESS_ROLE = keccak256("APPROVED_ACCESS_ROLE");

    // ============================================
    // EVENTOS
    // ============================================

    /**
     * @dev Se emite cuando un usuario recibe acceso aprobado
     * @param user Dirección del usuario que recibió acceso
     * @param admin Dirección del administrador que concedió el acceso
     */
    event AccessGranted(address indexed user, address indexed admin);

    /**
     * @dev Se emite cuando se revoca el acceso de un usuario
     * @param user Dirección del usuario al que se le revocó el acceso
     * @param admin Dirección del administrador que revocó el acceso
     */
    event AccessRevoked(address indexed user, address indexed admin);

    /**
     * @dev Se emite cuando se asigna un nuevo administrador del sitio
     * @param newAdmin Dirección del nuevo administrador
     * @param assignedBy Dirección que asignó el rol
     */
    event SiteAdminAssigned(address indexed newAdmin, address indexed assignedBy);

    /**
     * @dev Se emite cuando se revoca el rol de administrador del sitio
     * @param admin Dirección del administrador que fue removido
     * @param revokedBy Dirección que revocó el rol
     */
    event SiteAdminRevoked(address indexed admin, address indexed revokedBy);

    // ============================================
    // CONSTRUCTOR
    // ============================================

    /**
     * @dev Constructor del contrato
     * @notice Inicializa el contrato y asigna roles al deployer
     *
     * El deployer recibe automáticamente:
     * - DEFAULT_ADMIN_ROLE: Control total sobre todos los roles
     * - SITE_ADMIN_ROLE: Capacidad de gestionar usuarios
     */
    constructor() {
        // Asignar el rol de administrador general al deployer
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);

        // Asignar el rol de administrador del sitio al deployer
        _grantRole(SITE_ADMIN_ROLE, msg.sender);
    }

    // ============================================
    // FUNCIONES DE GESTIÓN DE ROLES
    // ============================================

    /**
     * @dev Concede acceso aprobado a un usuario
     * @param user Dirección del usuario al que se le concede acceso
     *
     * Requisitos:
     * - El caller debe tener el rol SITE_ADMIN_ROLE
     * - La dirección del usuario debe ser válida (no address(0))
     *
     * Emite un evento {AccessGranted}
     */
    function grantAccess(address user) external onlyRole(SITE_ADMIN_ROLE) {
        require(user != address(0), "DecentralizedAccessControl: la direccion del usuario no puede ser cero");

        grantRole(APPROVED_ACCESS_ROLE, user);

        emit AccessGranted(user, msg.sender);
    }

    /**
     * @dev Revoca el acceso aprobado de un usuario
     * @param user Dirección del usuario al que se le revoca el acceso
     *
     * Requisitos:
     * - El caller debe tener el rol SITE_ADMIN_ROLE
     * - La dirección del usuario debe ser válida (no address(0))
     *
     * Emite un evento {AccessRevoked}
     */
    function revokeAccess(address user) external onlyRole(SITE_ADMIN_ROLE) {
        require(user != address(0), "DecentralizedAccessControl: la direccion del usuario no puede ser cero");

        revokeRole(APPROVED_ACCESS_ROLE, user);

        emit AccessRevoked(user, msg.sender);
    }

    /**
     * @dev Asigna el rol de administrador del sitio a una nueva dirección
     * @param newAdmin Dirección del nuevo administrador
     *
     * Requisitos:
     * - El caller debe tener el rol DEFAULT_ADMIN_ROLE
     * - La dirección del nuevo admin debe ser válida (no address(0))
     *
     * Emite un evento {SiteAdminAssigned}
     */
    function assignSiteAdmin(address newAdmin) external onlyRole(DEFAULT_ADMIN_ROLE) {
        require(newAdmin != address(0), "DecentralizedAccessControl: la direccion del admin no puede ser cero");

        grantRole(SITE_ADMIN_ROLE, newAdmin);

        emit SiteAdminAssigned(newAdmin, msg.sender);
    }

    /**
     * @dev Revoca el rol de administrador del sitio de una dirección
     * @param admin Dirección del administrador a revocar
     *
     * Requisitos:
     * - El caller debe tener el rol DEFAULT_ADMIN_ROLE
     * - La dirección del admin debe ser válida (no address(0))
     *
     * Emite un evento {SiteAdminRevoked}
     */
    function revokeSiteAdmin(address admin) external onlyRole(DEFAULT_ADMIN_ROLE) {
        require(admin != address(0), "DecentralizedAccessControl: la direccion del admin no puede ser cero");

        revokeRole(SITE_ADMIN_ROLE, admin);

        emit SiteAdminRevoked(admin, msg.sender);
    }

    // ============================================
    // FUNCIONES DE CONSULTA (VIEW)
    // ============================================

    /**
     * @dev Verifica si un usuario tiene acceso aprobado al sistema
     * @param user Dirección del usuario a verificar
     * @return bool true si el usuario tiene el rol APPROVED_ACCESS_ROLE, false en caso contrario
     *
     * @notice Esta función es llamada por el backend durante el proceso de autenticación
     * para verificar que el usuario tiene permisos antes de generar un token de sesión
     */
    function hasAccess(address user) public view returns (bool) {
        return hasRole(APPROVED_ACCESS_ROLE, user);
    }

    /**
     * @dev Verifica si una dirección es administrador del sitio
     * @param admin Dirección a verificar
     * @return bool true si la dirección tiene el rol SITE_ADMIN_ROLE
     */
    function isSiteAdmin(address admin) public view returns (bool) {
        return hasRole(SITE_ADMIN_ROLE, admin);
    }

    /**
     * @dev Verifica si una dirección es el administrador general
     * @param admin Dirección a verificar
     * @return bool true si la dirección tiene el rol DEFAULT_ADMIN_ROLE
     */
    function isDefaultAdmin(address admin) public view returns (bool) {
        return hasRole(DEFAULT_ADMIN_ROLE, admin);
    }

    /**
     * @dev Obtiene el número total de usuarios con acceso aprobado
     * @return count Número de direcciones con el rol APPROVED_ACCESS_ROLE
     *
     * @notice Esta función recorre el conteo de miembros del rol
     * Útil para estadísticas y auditorías
     */
    function getApprovedUserCount() public view returns (uint256) {
        return getRoleMemberCount(APPROVED_ACCESS_ROLE);
    }

    /**
     * @dev Obtiene la dirección de un usuario aprobado por índice
     * @param index Índice del usuario en la lista de aprobados
     * @return address Dirección del usuario en el índice especificado
     *
     * @notice Útil para enumerar todos los usuarios con acceso
     * Combinar con getApprovedUserCount() para obtener la lista completa
     */
    function getApprovedUserByIndex(uint256 index) public view returns (address) {
        require(index < getRoleMemberCount(APPROVED_ACCESS_ROLE), "DecentralizedAccessControl: indice fuera de rango");
        return getRoleMember(APPROVED_ACCESS_ROLE, index);
    }

    /**
     * @dev Obtiene información completa de un usuario
     * @param user Dirección del usuario
     * @return hasApprovedAccess true si tiene acceso aprobado
     * @return isAdmin true si es administrador del sitio
     * @return isSuperAdmin true si es administrador general
     */
    function getUserInfo(address user) public view returns (
        bool hasApprovedAccess,
        bool isAdmin,
        bool isSuperAdmin
    ) {
        hasApprovedAccess = hasAccess(user);
        isAdmin = isSiteAdmin(user);
        isSuperAdmin = isDefaultAdmin(user);
    }
}
