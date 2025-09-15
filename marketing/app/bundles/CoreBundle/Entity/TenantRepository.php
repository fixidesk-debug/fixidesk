<?php

namespace Mautic\CoreBundle\Entity;

use Doctrine\ORM\EntityRepository;

class TenantRepository extends EntityRepository
{
    public function findByDomain(string $domain): ?Tenant
    {
        return $this->findOneBy(['domain' => $domain, 'isActive' => true]);
    }

    public function findActiveTenants(): array
    {
        return $this->findBy(['isActive' => true], ['name' => 'ASC']);
    }

    public function getTenantUsage(string $tenantId): array
    {
        $em = $this->getEntityManager();
        
        // Get contact count
        $contactCount = $em->createQuery(
            'SELECT COUNT(c.id) FROM Mautic\LeadBundle\Entity\Lead c WHERE c.tenantId = :tenantId'
        )->setParameter('tenantId', $tenantId)->getSingleScalarResult();

        // Get campaign count
        $campaignCount = $em->createQuery(
            'SELECT COUNT(c.id) FROM Mautic\CampaignBundle\Entity\Campaign c WHERE c.tenantId = :tenantId'
        )->setParameter('tenantId', $tenantId)->getSingleScalarResult();

        // Get email count
        $emailCount = $em->createQuery(
            'SELECT COUNT(e.id) FROM Mautic\EmailBundle\Entity\Email e WHERE e.tenantId = :tenantId'
        )->setParameter('tenantId', $tenantId)->getSingleScalarResult();

        return [
            'contacts' => (int) $contactCount,
            'campaigns' => (int) $campaignCount,
            'emails' => (int) $emailCount,
        ];
    }

    public function validateTenantLimits(string $tenantId, string $resource): bool
    {
        $tenant = $this->find($tenantId);
        if (!$tenant) {
            return false;
        }

        $limits = $tenant->getLimits();
        $usage = $this->getTenantUsage($tenantId);

        switch ($resource) {
            case 'contacts':
                return !isset($limits['maxContacts']) || $usage['contacts'] < $limits['maxContacts'];
            case 'campaigns':
                return !isset($limits['maxCampaigns']) || $usage['campaigns'] < $limits['maxCampaigns'];
            case 'emails':
                return !isset($limits['maxEmails']) || $usage['emails'] < $limits['maxEmails'];
            default:
                return true;
        }
    }
}
