<?php

namespace Espo\Core\Api;

use Espo\Core\Container;
use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Exceptions\BadRequest;
use Espo\Core\Exceptions\Forbidden;
use Espo\Core\Exceptions\NotFound;

class CrmApiController
{
    private Container $container;

    public function __construct(Container $container)
    {
        $this->container = $container;
    }

    public function getContacts(Request $request, Response $response): array
    {
        $tenantId = $this->getTenantId($request);
        $offset = $request->getQueryParam('offset') ?? 0;
        $limit = $request->getQueryParam('limit') ?? 20;
        $search = $request->getQueryParam('search');

        $entityManager = $this->container->get('entityManager');
        $repository = $entityManager->getRepository('Contact');

        $selectBuilder = $repository->createSelectBuilder()
            ->where(['tenantId' => $tenantId])
            ->offset($offset)
            ->limit($limit)
            ->order('name');

        if ($search) {
            $selectBuilder->where([
                'OR' => [
                    ['name*' => '%' . $search . '%'],
                    ['emailAddress*' => '%' . $search . '%'],
                    ['phoneNumber*' => '%' . $search . '%']
                ]
            ]);
        }

        $contacts = $repository->find($selectBuilder->build());
        $total = $repository->count($selectBuilder->build());

        return [
            'list' => $contacts->getValueMapList(),
            'total' => $total,
            'offset' => $offset,
            'limit' => $limit
        ];
    }

    public function createContact(Request $request, Response $response): array
    {
        $tenantId = $this->getTenantId($request);
        $data = $request->getParsedBody();

        if (!$data || empty($data->name)) {
            throw new BadRequest('Contact name is required');
        }

        $entityManager = $this->container->get('entityManager');
        $contact = $entityManager->getNewEntity('Contact');

        $contact->set([
            'tenantId' => $tenantId,
            'name' => $data->name,
            'emailAddress' => $data->emailAddress ?? null,
            'phoneNumber' => $data->phoneNumber ?? null,
            'accountName' => $data->accountName ?? null,
            'title' => $data->title ?? null,
            'description' => $data->description ?? null
        ]);

        $entityManager->saveEntity($contact);

        return $contact->getValueMap();
    }

    public function getAccounts(Request $request, Response $response): array
    {
        $tenantId = $this->getTenantId($request);
        $offset = $request->getQueryParam('offset') ?? 0;
        $limit = $request->getQueryParam('limit') ?? 20;
        $search = $request->getQueryParam('search');

        $entityManager = $this->container->get('entityManager');
        $repository = $entityManager->getRepository('Account');

        $selectBuilder = $repository->createSelectBuilder()
            ->where(['tenantId' => $tenantId])
            ->offset($offset)
            ->limit($limit)
            ->order('name');

        if ($search) {
            $selectBuilder->where([
                'OR' => [
                    ['name*' => '%' . $search . '%'],
                    ['emailAddress*' => '%' . $search . '%'],
                    ['website*' => '%' . $search . '%']
                ]
            ]);
        }

        $accounts = $repository->find($selectBuilder->build());
        $total = $repository->count($selectBuilder->build());

        return [
            'list' => $accounts->getValueMapList(),
            'total' => $total,
            'offset' => $offset,
            'limit' => $limit
        ];
    }

    public function createAccount(Request $request, Response $response): array
    {
        $tenantId = $this->getTenantId($request);
        $data = $request->getParsedBody();

        if (!$data || empty($data->name)) {
            throw new BadRequest('Account name is required');
        }

        $entityManager = $this->container->get('entityManager');
        $account = $entityManager->getNewEntity('Account');

        $account->set([
            'tenantId' => $tenantId,
            'name' => $data->name,
            'emailAddress' => $data->emailAddress ?? null,
            'phoneNumber' => $data->phoneNumber ?? null,
            'website' => $data->website ?? null,
            'industry' => $data->industry ?? null,
            'type' => $data->type ?? null,
            'description' => $data->description ?? null
        ]);

        $entityManager->saveEntity($account);

        return $account->getValueMap();
    }

    public function getLeads(Request $request, Response $response): array
    {
        $tenantId = $this->getTenantId($request);
        $offset = $request->getQueryParam('offset') ?? 0;
        $limit = $request->getQueryParam('limit') ?? 20;
        $status = $request->getQueryParam('status');

        $entityManager = $this->container->get('entityManager');
        $repository = $entityManager->getRepository('Lead');

        $selectBuilder = $repository->createSelectBuilder()
            ->where(['tenantId' => $tenantId])
            ->offset($offset)
            ->limit($limit)
            ->order('createdAt', 'DESC');

        if ($status) {
            $selectBuilder->where(['status' => $status]);
        }

        $leads = $repository->find($selectBuilder->build());
        $total = $repository->count($selectBuilder->build());

        return [
            'list' => $leads->getValueMapList(),
            'total' => $total,
            'offset' => $offset,
            'limit' => $limit
        ];
    }

    public function createLead(Request $request, Response $response): array
    {
        $tenantId = $this->getTenantId($request);
        $data = $request->getParsedBody();

        if (!$data || (empty($data->firstName) && empty($data->lastName))) {
            throw new BadRequest('Lead name is required');
        }

        $entityManager = $this->container->get('entityManager');
        $lead = $entityManager->getNewEntity('Lead');

        $lead->set([
            'tenantId' => $tenantId,
            'firstName' => $data->firstName ?? '',
            'lastName' => $data->lastName ?? '',
            'emailAddress' => $data->emailAddress ?? null,
            'phoneNumber' => $data->phoneNumber ?? null,
            'accountName' => $data->accountName ?? null,
            'title' => $data->title ?? null,
            'status' => $data->status ?? 'New',
            'source' => $data->source ?? null,
            'description' => $data->description ?? null
        ]);

        $entityManager->saveEntity($lead);

        return $lead->getValueMap();
    }

    public function getOpportunities(Request $request, Response $response): array
    {
        $tenantId = $this->getTenantId($request);
        $offset = $request->getQueryParam('offset') ?? 0;
        $limit = $request->getQueryParam('limit') ?? 20;
        $stage = $request->getQueryParam('stage');

        $entityManager = $this->container->get('entityManager');
        $repository = $entityManager->getRepository('Opportunity');

        $selectBuilder = $repository->createSelectBuilder()
            ->where(['tenantId' => $tenantId])
            ->offset($offset)
            ->limit($limit)
            ->order('amount', 'DESC');

        if ($stage) {
            $selectBuilder->where(['stage' => $stage]);
        }

        $opportunities = $repository->find($selectBuilder->build());
        $total = $repository->count($selectBuilder->build());

        return [
            'list' => $opportunities->getValueMapList(),
            'total' => $total,
            'offset' => $offset,
            'limit' => $limit
        ];
    }

    public function getDashboardStats(Request $request, Response $response): array
    {
        $tenantId = $this->getTenantId($request);
        $entityManager = $this->container->get('entityManager');

        // Get counts
        $contactsCount = $entityManager->getRepository('Contact')
            ->where(['tenantId' => $tenantId])
            ->count();

        $accountsCount = $entityManager->getRepository('Account')
            ->where(['tenantId' => $tenantId])
            ->count();

        $leadsCount = $entityManager->getRepository('Lead')
            ->where(['tenantId' => $tenantId, 'status!=' => 'Converted'])
            ->count();

        $opportunitiesCount = $entityManager->getRepository('Opportunity')
            ->where(['tenantId' => $tenantId, 'stage!=' => 'Closed Won', 'stage!=' => 'Closed Lost'])
            ->count();

        // Get revenue data
        $totalRevenue = $entityManager->getRepository('Opportunity')
            ->where(['tenantId' => $tenantId, 'stage' => 'Closed Won'])
            ->sum('amount') ?? 0;

        $pipelineValue = $entityManager->getRepository('Opportunity')
            ->where(['tenantId' => $tenantId, 'stage!=' => 'Closed Won', 'stage!=' => 'Closed Lost'])
            ->sum('amount') ?? 0;

        return [
            'contacts' => $contactsCount,
            'accounts' => $accountsCount,
            'leads' => $leadsCount,
            'opportunities' => $opportunitiesCount,
            'totalRevenue' => $totalRevenue,
            'pipelineValue' => $pipelineValue
        ];
    }

    private function getTenantId(Request $request): string
    {
        $tenantId = $request->getHeader('X-Tenant-ID');
        
        if (!$tenantId) {
            throw new BadRequest('Tenant ID is required');
        }

        return $tenantId;
    }
}
