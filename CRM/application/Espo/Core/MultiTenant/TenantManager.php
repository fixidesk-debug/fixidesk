<?php

namespace Espo\Core\MultiTenant;

use Espo\Core\Container;
use Espo\Core\Utils\Config;
use Espo\Core\Utils\Database\Helper as DatabaseHelper;
use Espo\ORM\EntityManager;

class TenantManager
{
    private Container $container;
    private Config $config;
    private EntityManager $entityManager;
    private ?string $currentTenantId = null;

    public function __construct(Container $container)
    {
        $this->container = $container;
        $this->config = $container->get('config');
        $this->entityManager = $container->get('entityManager');
    }

    public function setCurrentTenant(string $tenantId): void
    {
        $this->currentTenantId = $tenantId;
        
        // Set tenant context in entity manager
        $this->entityManager->getQuery()->setTenantId($tenantId);
        
        // Store in container for other services
        $this->container->set('currentTenantId', $tenantId);
    }

    public function getCurrentTenantId(): ?string
    {
        return $this->currentTenantId;
    }

    public function getTenantFromRequest(): ?string
    {
        // Get tenant from header
        if (isset($_SERVER['HTTP_X_TENANT_ID'])) {
            return $_SERVER['HTTP_X_TENANT_ID'];
        }

        // Get tenant from subdomain
        if (isset($_SERVER['HTTP_HOST'])) {
            $host = $_SERVER['HTTP_HOST'];
            $parts = explode('.', $host);
            if (count($parts) > 2) {
                return $parts[0]; // First part is tenant
            }
        }

        return null;
    }

    public function validateTenant(string $tenantId): bool
    {
        // Check if tenant exists in database
        $tenant = $this->entityManager
            ->getRepository('Tenant')
            ->where(['id' => $tenantId, 'isActive' => true])
            ->findOne();

        return $tenant !== null;
    }

    public function createTenant(array $data): string
    {
        $tenant = $this->entityManager->getNewEntity('Tenant');
        $tenant->set($data);
        $this->entityManager->saveEntity($tenant);

        return $tenant->getId();
    }

    public function getTenantConfig(string $tenantId): array
    {
        $tenant = $this->entityManager
            ->getRepository('Tenant')
            ->where(['id' => $tenantId])
            ->findOne();

        if (!$tenant) {
            throw new \Exception("Tenant not found: {$tenantId}");
        }

        return [
            'id' => $tenant->get('id'),
            'name' => $tenant->get('name'),
            'domain' => $tenant->get('domain'),
            'settings' => $tenant->get('settings') ?? [],
            'limits' => $tenant->get('limits') ?? [],
        ];
    }

    public function switchTenantDatabase(string $tenantId): void
    {
        // For schema-based multi-tenancy
        $schemaName = "tenant_{$tenantId}";
        
        $pdo = $this->entityManager->getPDO();
        $pdo->exec("SET search_path TO {$schemaName}, public");
    }
}
