<?php

namespace Mautic\CoreBundle\Service;

use Mautic\CoreBundle\Entity\Tenant;
use Mautic\CoreBundle\Entity\TenantRepository;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpFoundation\RequestStack;

class TenantManager
{
    private EntityManagerInterface $entityManager;
    private RequestStack $requestStack;
    private ?string $currentTenantId = null;
    private ?Tenant $currentTenant = null;

    public function __construct(EntityManagerInterface $entityManager, RequestStack $requestStack)
    {
        $this->entityManager = $entityManager;
        $this->requestStack = $requestStack;
    }

    public function setCurrentTenant(string $tenantId): void
    {
        $this->currentTenantId = $tenantId;
        $this->currentTenant = null; // Reset cached tenant
    }

    public function getCurrentTenantId(): ?string
    {
        if (!$this->currentTenantId) {
            $this->currentTenantId = $this->extractTenantFromRequest();
        }

        return $this->currentTenantId;
    }

    public function getCurrentTenant(): ?Tenant
    {
        if (!$this->currentTenant && $this->getCurrentTenantId()) {
            $this->currentTenant = $this->getTenantRepository()->find($this->currentTenantId);
        }

        return $this->currentTenant;
    }

    public function validateTenant(string $tenantId): bool
    {
        $tenant = $this->getTenantRepository()->find($tenantId);
        return $tenant && $tenant->getIsActive();
    }

    public function getTenantByDomain(string $domain): ?Tenant
    {
        return $this->getTenantRepository()->findByDomain($domain);
    }

    public function createTenant(array $data): Tenant
    {
        $tenant = new Tenant();
        $tenant->setName($data['name']);
        $tenant->setDomain($data['domain']);
        $tenant->setIsActive($data['isActive'] ?? true);
        $tenant->setSubscriptionPlan($data['subscriptionPlan'] ?? 'basic');
        $tenant->setSettings($data['settings'] ?? []);
        $tenant->setLimits($data['limits'] ?? $this->getDefaultLimits());
        $tenant->setDescription($data['description'] ?? null);
        $tenant->setDateAdded(new \DateTime());

        $this->entityManager->persist($tenant);
        $this->entityManager->flush();

        return $tenant;
    }

    public function updateTenant(string $tenantId, array $data): ?Tenant
    {
        $tenant = $this->getTenantRepository()->find($tenantId);
        if (!$tenant) {
            return null;
        }

        if (isset($data['name'])) {
            $tenant->setName($data['name']);
        }
        if (isset($data['domain'])) {
            $tenant->setDomain($data['domain']);
        }
        if (isset($data['isActive'])) {
            $tenant->setIsActive($data['isActive']);
        }
        if (isset($data['subscriptionPlan'])) {
            $tenant->setSubscriptionPlan($data['subscriptionPlan']);
        }
        if (isset($data['settings'])) {
            $tenant->setSettings($data['settings']);
        }
        if (isset($data['limits'])) {
            $tenant->setLimits($data['limits']);
        }
        if (isset($data['description'])) {
            $tenant->setDescription($data['description']);
        }

        $tenant->setDateModified(new \DateTime());

        $this->entityManager->flush();

        return $tenant;
    }

    public function getTenantUsage(string $tenantId): array
    {
        return $this->getTenantRepository()->getTenantUsage($tenantId);
    }

    public function checkTenantLimits(string $resource): bool
    {
        $tenantId = $this->getCurrentTenantId();
        if (!$tenantId) {
            return false;
        }

        return $this->getTenantRepository()->validateTenantLimits($tenantId, $resource);
    }

    private function extractTenantFromRequest(): ?string
    {
        $request = $this->requestStack->getCurrentRequest();
        if (!$request) {
            return null;
        }

        // Try header first
        $tenantId = $request->headers->get('X-Tenant-ID');
        if ($tenantId) {
            return $tenantId;
        }

        // Try subdomain
        $host = $request->getHost();
        $parts = explode('.', $host);
        if (count($parts) > 2) {
            return $parts[0];
        }

        // Try query parameter
        return $request->query->get('tenant_id');
    }

    private function getDefaultLimits(): array
    {
        return [
            'maxContacts' => 1000,
            'maxCampaigns' => 10,
            'maxEmails' => 50,
            'maxSegments' => 20,
            'maxForms' => 10,
            'maxLandingPages' => 5,
            'maxApiCalls' => 10000,
        ];
    }

    private function getTenantRepository(): TenantRepository
    {
        return $this->entityManager->getRepository(Tenant::class);
    }
}
