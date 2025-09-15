<?php

namespace Espo\Controllers;

use Espo\Core\Controllers\Record;
use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Exceptions\BadRequest;
use Espo\Core\Exceptions\Forbidden;

class Tenant extends Record
{
    public function actionCreate(Request $request, Response $response): array
    {
        $data = $request->getParsedBody();
        
        if (!$data) {
            throw new BadRequest('No data provided');
        }

        // Validate required fields
        if (empty($data->name) || empty($data->domain)) {
            throw new BadRequest('Name and domain are required');
        }

        // Check if domain already exists
        $existing = $this->getRecordService()->getRepository()
            ->where(['domain' => $data->domain])
            ->findOne();

        if ($existing) {
            throw new BadRequest('Domain already exists');
        }

        // Set default values
        $data->isActive = $data->isActive ?? true;
        $data->subscriptionPlan = $data->subscriptionPlan ?? 'basic';
        $data->settings = $data->settings ?? [];
        $data->limits = $data->limits ?? [
            'maxUsers' => 10,
            'maxStorage' => 1000, // MB
            'maxApiCalls' => 10000
        ];

        return parent::actionCreate($request, $response);
    }

    public function actionUpdate(Request $request, Response $response): array
    {
        $id = $request->getRouteParam('id');
        $data = $request->getParsedBody();

        // Prevent updating certain fields
        unset($data->id);
        unset($data->createdAt);

        return parent::actionUpdate($request, $response);
    }

    public function actionGetConfig(Request $request, Response $response): array
    {
        $id = $request->getRouteParam('id');
        
        $tenant = $this->getRecordService()->getEntity($id);
        
        if (!$tenant) {
            throw new BadRequest('Tenant not found');
        }

        return [
            'id' => $tenant->get('id'),
            'name' => $tenant->get('name'),
            'domain' => $tenant->get('domain'),
            'settings' => $tenant->get('settings') ?? [],
            'limits' => $tenant->get('limits') ?? [],
            'subscriptionPlan' => $tenant->get('subscriptionPlan'),
            'isActive' => $tenant->get('isActive')
        ];
    }

    public function actionGetUsage(Request $request, Response $response): array
    {
        $id = $request->getRouteParam('id');
        
        $tenant = $this->getRecordService()->getEntity($id);
        
        if (!$tenant) {
            throw new BadRequest('Tenant not found');
        }

        // Get usage statistics
        $userCount = $this->getEntityManager()
            ->getRepository('User')
            ->where(['tenantId' => $id, 'isActive' => true])
            ->count();

        $storageUsed = $this->calculateStorageUsage($id);
        $apiCallsToday = $this->getApiCallsCount($id);

        return [
            'users' => $userCount,
            'storage' => $storageUsed,
            'apiCalls' => $apiCallsToday,
            'limits' => $tenant->get('limits') ?? []
        ];
    }

    private function calculateStorageUsage(string $tenantId): int
    {
        // Calculate storage usage for tenant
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
        // Get API calls count for today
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
