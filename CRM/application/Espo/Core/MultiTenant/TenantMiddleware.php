<?php

namespace Espo\Core\MultiTenant;

use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Api\Middleware;
use Espo\Core\Container;
use Espo\Core\Exceptions\Forbidden;
use Espo\Core\Exceptions\BadRequest;

class TenantMiddleware implements Middleware
{
    private Container $container;
    private TenantManager $tenantManager;

    public function __construct(Container $container)
    {
        $this->container = $container;
        $this->tenantManager = $container->get('tenantManager');
    }

    public function process(Request $request, Response $response, callable $next): Response
    {
        // Skip tenant validation for system endpoints
        $uri = $request->getUri();
        if ($this->isSystemEndpoint($uri)) {
            return $next($request, $response);
        }

        // Extract tenant ID from request
        $tenantId = $this->extractTenantId($request);
        
        if (!$tenantId) {
            throw new BadRequest('Tenant ID is required');
        }

        // Validate tenant
        if (!$this->tenantManager->validateTenant($tenantId)) {
            throw new Forbidden('Invalid or inactive tenant');
        }

        // Set current tenant context
        $this->tenantManager->setCurrentTenant($tenantId);

        // Continue with request
        return $next($request, $response);
    }

    private function extractTenantId(Request $request): ?string
    {
        // Try header first
        $tenantId = $request->getHeader('X-Tenant-ID');
        if ($tenantId) {
            return $tenantId;
        }

        // Try subdomain
        $host = $request->getHeader('Host');
        if ($host) {
            $parts = explode('.', $host);
            if (count($parts) > 2) {
                return $parts[0];
            }
        }

        // Try query parameter
        return $request->getQueryParam('tenant_id');
    }

    private function isSystemEndpoint(string $uri): bool
    {
        $systemEndpoints = [
            '/api/v1/App/user',
            '/api/v1/Settings',
            '/api/v1/Metadata',
            '/api/v1/I18n',
            '/health',
            '/status'
        ];

        foreach ($systemEndpoints as $endpoint) {
            if (strpos($uri, $endpoint) === 0) {
                return true;
            }
        }

        return false;
    }
}
