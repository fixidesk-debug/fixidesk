<?php

namespace Espo\Services;

use Espo\Core\Services\Base;
use Espo\Core\Exceptions\BadRequest;
use Espo\Core\Exceptions\Forbidden;
use Espo\Core\Utils\Database\Helper as DatabaseHelper;

class TenantService extends Base
{
    protected $entityType = 'Tenant';

    public function create(array $data): \Espo\ORM\Entity
    {
        // Validate tenant data
        $this->validateTenantData($data);

        // Create tenant entity
        $tenant = $this->getRepository()->getNew();
        $tenant->set($data);
        
        // Set default values
        $tenant->set('isActive', $data['isActive'] ?? true);
        $tenant->set('subscriptionPlan', $data['subscriptionPlan'] ?? 'basic');
        $tenant->set('settings', $data['settings'] ?? []);
        $tenant->set('limits', $data['limits'] ?? $this->getDefaultLimits());

        $this->getRepository()->save($tenant);

        // Create tenant schema if using schema-based multi-tenancy
        $this->createTenantSchema($tenant->getId());

        return $tenant;
    }

    public function update(string $id, array $data): \Espo\ORM\Entity
    {
        $tenant = $this->getRepository()->getById($id);
        
        if (!$tenant) {
            throw new BadRequest('Tenant not found');
        }

        // Prevent updating certain fields
        unset($data['id'], $data['createdAt']);

        $tenant->set($data);
        $this->getRepository()->save($tenant);

        return $tenant;
    }

    public function delete(string $id): bool
    {
        $tenant = $this->getRepository()->getById($id);
        
        if (!$tenant) {
            throw new BadRequest('Tenant not found');
        }

        // Soft delete - mark as inactive
        $tenant->set('isActive', false);
        $this->getRepository()->save($tenant);

        return true;
    }

    public function getTenantUsage(string $tenantId): array
    {
        $tenant = $this->getRepository()->getById($tenantId);
        
        if (!$tenant) {
            throw new BadRequest('Tenant not found');
        }

        // Get user count
        $userCount = $this->getEntityManager()
            ->getRepository('User')
            ->where(['tenantId' => $tenantId, 'isActive' => true])
            ->count();

        // Get storage usage
        $storageUsed = $this->calculateStorageUsage($tenantId);

        // Get API calls today
        $apiCallsToday = $this->getApiCallsCount($tenantId);

        $limits = $tenant->get('limits') ?? [];

        return [
            'users' => [
                'current' => $userCount,
                'limit' => $limits['maxUsers'] ?? null
            ],
            'storage' => [
                'current' => $storageUsed,
                'limit' => $limits['maxStorage'] ?? null
            ],
            'apiCalls' => [
                'today' => $apiCallsToday,
                'limit' => $limits['maxApiCalls'] ?? null
            ]
        ];
    }

    private function validateTenantData(array $data): void
    {
        if (empty($data['name'])) {
            throw new BadRequest('Tenant name is required');
        }

        if (empty($data['domain'])) {
            throw new BadRequest('Tenant domain is required');
        }

        // Check if domain already exists
        $existing = $this->getRepository()
            ->where(['domain' => $data['domain']])
            ->findOne();

        if ($existing) {
            throw new BadRequest('Domain already exists');
        }

        // Validate domain format
        if (!filter_var($data['domain'], FILTER_VALIDATE_DOMAIN)) {
            throw new BadRequest('Invalid domain format');
        }
    }

    private function getDefaultLimits(): array
    {
        return [
            'maxUsers' => 10,
            'maxStorage' => 1000, // MB
            'maxApiCalls' => 10000,
            'maxContacts' => 1000,
            'maxAccounts' => 500,
            'maxLeads' => 1000,
            'maxOpportunities' => 500
        ];
    }

    private function createTenantSchema(string $tenantId): void
    {
        // Create database schema for tenant
        $schemaName = "tenant_{$tenantId}";
        
        $pdo = $this->getEntityManager()->getPDO();
        
        try {
            // Create schema
            $pdo->exec("CREATE SCHEMA IF NOT EXISTS {$schemaName}");
            
            // Copy tables from public schema
            $this->copyTablesToTenantSchema($schemaName);
            
        } catch (\Exception $e) {
            $this->getInjection('log')->error("Failed to create tenant schema: " . $e->getMessage());
            throw new \Exception("Failed to create tenant database schema");
        }
    }

    private function copyTablesToTenantSchema(string $schemaName): void
    {
        $pdo = $this->getEntityManager()->getPDO();
        
        // Get list of tables to copy
        $tables = [
            'account', 'contact', 'lead', 'opportunity', 'case', 'task',
            'call', 'meeting', 'email', 'document', 'campaign', 'target_list',
            'user', 'team', 'role', 'portal', 'portal_role'
        ];

        foreach ($tables as $table) {
            try {
                // Create table in tenant schema
                $pdo->exec("CREATE TABLE {$schemaName}.{$table} (LIKE public.{$table} INCLUDING ALL)");
            } catch (\Exception $e) {
                // Log error but continue
                $this->getInjection('log')->warning("Failed to create table {$table} in schema {$schemaName}: " . $e->getMessage());
            }
        }
    }

    private function calculateStorageUsage(string $tenantId): int
    {
        $attachments = $this->getEntityManager()
            ->getRepository('Attachment')
            ->where(['tenantId' => $tenantId])
            ->find();

        $totalSize = 0;
        foreach ($attachments as $attachment) {
            $totalSize += $attachment->get('size') ?? 0;
        }

        return round($totalSize / (1024 * 1024)); // Convert to MB
    }

    private function getApiCallsCount(string $tenantId): int
    {
        $today = date('Y-m-d');
        
        return $this->getEntityManager()
            ->getRepository('ApiLog')
            ->where([
                'tenantId' => $tenantId,
                'createdAt>=' => $today . ' 00:00:00',
                'createdAt<=' => $today . ' 23:59:59'
            ])
            ->count();
    }
}
