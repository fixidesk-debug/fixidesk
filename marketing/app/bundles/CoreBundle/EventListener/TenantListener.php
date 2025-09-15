<?php

namespace Mautic\CoreBundle\EventListener;

use Mautic\CoreBundle\Service\TenantManager;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

class TenantListener
{
    private TenantManager $tenantManager;

    public function __construct(TenantManager $tenantManager)
    {
        $this->tenantManager = $tenantManager;
    }

    public function onKernelRequest(RequestEvent $event): void
    {
        $request = $event->getRequest();
        
        // Skip tenant validation for system endpoints
        if ($this->isSystemEndpoint($request->getPathInfo())) {
            return;
        }

        // Extract tenant ID from request
        $tenantId = $this->extractTenantId($request);
        
        if (!$tenantId) {
            throw new BadRequestHttpException('Tenant ID is required');
        }

        // Validate tenant
        if (!$this->tenantManager->validateTenant($tenantId)) {
            throw new AccessDeniedHttpException('Invalid or inactive tenant');
        }

        // Set current tenant context
        $this->tenantManager->setCurrentTenant($tenantId);
    }

    private function extractTenantId($request): ?string
    {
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

    private function isSystemEndpoint(string $path): bool
    {
        $systemEndpoints = [
            '/api/system',
            '/api/health',
            '/api/status',
            '/s/login',
            '/s/logout',
            '/installer',
        ];

        foreach ($systemEndpoints as $endpoint) {
            if (strpos($path, $endpoint) === 0) {
                return true;
            }
        }

        return false;
    }
}
