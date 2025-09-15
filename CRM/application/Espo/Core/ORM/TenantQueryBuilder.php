<?php

namespace Espo\Core\ORM;

use Espo\ORM\Query\SelectBuilder;
use Espo\ORM\Query\Part\WhereClause;

class TenantQueryBuilder
{
    private ?string $tenantId = null;

    public function setTenantId(?string $tenantId): void
    {
        $this->tenantId = $tenantId;
    }

    public function applyTenantFilter(SelectBuilder $builder, string $entityType): SelectBuilder
    {
        if (!$this->tenantId) {
            return $builder;
        }

        // Skip tenant filtering for system entities
        if ($this->isSystemEntity($entityType)) {
            return $builder;
        }

        // Apply tenant filter
        return $builder->where(['tenantId' => $this->tenantId]);
    }

    public function createTenantWhereClause(): WhereClause
    {
        if (!$this->tenantId) {
            return WhereClause::create();
        }

        return WhereClause::create(['tenantId' => $this->tenantId]);
    }

    private function isSystemEntity(string $entityType): bool
    {
        $systemEntities = [
            'Tenant',
            'Settings',
            'Metadata',
            'I18n',
            'Job',
            'ScheduledJob',
            'AppLogRecord',
            'AuthLogRecord'
        ];

        return in_array($entityType, $systemEntities);
    }
}
