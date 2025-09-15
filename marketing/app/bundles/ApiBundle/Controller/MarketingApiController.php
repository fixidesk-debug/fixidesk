<?php

namespace Mautic\ApiBundle\Controller;

use Mautic\ApiBundle\Controller\CommonApiController;
use Mautic\CoreBundle\Service\TenantManager;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpFoundation\JsonResponse;

class MarketingApiController extends CommonApiController
{
    private TenantManager $tenantManager;

    public function __construct(TenantManager $tenantManager)
    {
        $this->tenantManager = $tenantManager;
    }

    /**
     * Get campaigns for current tenant
     */
    public function getCampaignsAction(Request $request): JsonResponse
    {
        $tenantId = $this->tenantManager->getCurrentTenantId();
        $offset = $request->query->getInt('offset', 0);
        $limit = $request->query->getInt('limit', 20);
        $search = $request->query->get('search');

        $campaignModel = $this->getModel('campaign');
        $campaigns = $campaignModel->getEntities([
            'start' => $offset,
            'limit' => $limit,
            'filter' => [
                'string' => $search,
                'force' => [
                    ['column' => 'c.tenantId', 'expr' => 'eq', 'value' => $tenantId]
                ]
            ]
        ]);

        $total = $campaignModel->getRepository()->countEntities([
            'filter' => [
                'force' => [
                    ['column' => 'c.tenantId', 'expr' => 'eq', 'value' => $tenantId]
                ]
            ]
        ]);

        return new JsonResponse([
            'campaigns' => array_map([$this, 'serializeCampaign'], $campaigns),
            'total' => $total,
            'offset' => $offset,
            'limit' => $limit
        ]);
    }

    /**
     * Create new campaign
     */
    public function createCampaignAction(Request $request): JsonResponse
    {
        if (!$this->tenantManager->checkTenantLimits('campaigns')) {
            return new JsonResponse(['error' => 'Campaign limit exceeded'], 403);
        }

        $data = json_decode($request->getContent(), true);
        $tenantId = $this->tenantManager->getCurrentTenantId();

        $campaignModel = $this->getModel('campaign');
        $campaign = $campaignModel->getEntity();
        
        $campaign->setName($data['name'] ?? '');
        $campaign->setDescription($data['description'] ?? '');
        $campaign->setTenantId($tenantId);
        $campaign->setIsPublished($data['isPublished'] ?? false);

        $campaignModel->saveEntity($campaign);

        return new JsonResponse($this->serializeCampaign($campaign), 201);
    }

    /**
     * Get contacts for current tenant
     */
    public function getContactsAction(Request $request): JsonResponse
    {
        $tenantId = $this->tenantManager->getCurrentTenantId();
        $offset = $request->query->getInt('offset', 0);
        $limit = $request->query->getInt('limit', 20);
        $search = $request->query->get('search');

        $leadModel = $this->getModel('lead');
        $contacts = $leadModel->getEntities([
            'start' => $offset,
            'limit' => $limit,
            'filter' => [
                'string' => $search,
                'force' => [
                    ['column' => 'l.tenantId', 'expr' => 'eq', 'value' => $tenantId]
                ]
            ]
        ]);

        $total = $leadModel->getRepository()->countEntities([
            'filter' => [
                'force' => [
                    ['column' => 'l.tenantId', 'expr' => 'eq', 'value' => $tenantId]
                ]
            ]
        ]);

        return new JsonResponse([
            'contacts' => array_map([$this, 'serializeContact'], $contacts),
            'total' => $total,
            'offset' => $offset,
            'limit' => $limit
        ]);
    }

    /**
     * Create new contact
     */
    public function createContactAction(Request $request): JsonResponse
    {
        if (!$this->tenantManager->checkTenantLimits('contacts')) {
            return new JsonResponse(['error' => 'Contact limit exceeded'], 403);
        }

        $data = json_decode($request->getContent(), true);
        $tenantId = $this->tenantManager->getCurrentTenantId();

        $leadModel = $this->getModel('lead');
        $contact = $leadModel->getEntity();
        
        $contact->setFirstname($data['firstname'] ?? '');
        $contact->setLastname($data['lastname'] ?? '');
        $contact->setEmail($data['email'] ?? '');
        $contact->setPhone($data['phone'] ?? '');
        $contact->setCompany($data['company'] ?? '');
        $contact->setTenantId($tenantId);

        $leadModel->saveEntity($contact);

        return new JsonResponse($this->serializeContact($contact), 201);
    }

    /**
     * Get emails for current tenant
     */
    public function getEmailsAction(Request $request): JsonResponse
    {
        $tenantId = $this->tenantManager->getCurrentTenantId();
        $offset = $request->query->getInt('offset', 0);
        $limit = $request->query->getInt('limit', 20);

        $emailModel = $this->getModel('email');
        $emails = $emailModel->getEntities([
            'start' => $offset,
            'limit' => $limit,
            'filter' => [
                'force' => [
                    ['column' => 'e.tenantId', 'expr' => 'eq', 'value' => $tenantId]
                ]
            ]
        ]);

        $total = $emailModel->getRepository()->countEntities([
            'filter' => [
                'force' => [
                    ['column' => 'e.tenantId', 'expr' => 'eq', 'value' => $tenantId]
                ]
            ]
        ]);

        return new JsonResponse([
            'emails' => array_map([$this, 'serializeEmail'], $emails),
            'total' => $total,
            'offset' => $offset,
            'limit' => $limit
        ]);
    }

    /**
     * Create new email
     */
    public function createEmailAction(Request $request): JsonResponse
    {
        if (!$this->tenantManager->checkTenantLimits('emails')) {
            return new JsonResponse(['error' => 'Email limit exceeded'], 403);
        }

        $data = json_decode($request->getContent(), true);
        $tenantId = $this->tenantManager->getCurrentTenantId();

        $emailModel = $this->getModel('email');
        $email = $emailModel->getEntity();
        
        $email->setName($data['name'] ?? '');
        $email->setSubject($data['subject'] ?? '');
        $email->setCustomHtml($data['content'] ?? '');
        $email->setTenantId($tenantId);
        $email->setEmailType('template');

        $emailModel->saveEntity($email);

        return new JsonResponse($this->serializeEmail($email), 201);
    }

    /**
     * Get dashboard statistics
     */
    public function getDashboardStatsAction(): JsonResponse
    {
        $tenantId = $this->tenantManager->getCurrentTenantId();
        $usage = $this->tenantManager->getTenantUsage($tenantId);

        // Get additional stats
        $campaignModel = $this->getModel('campaign');
        $activeCampaigns = $campaignModel->getRepository()->countEntities([
            'filter' => [
                'force' => [
                    ['column' => 'c.tenantId', 'expr' => 'eq', 'value' => $tenantId],
                    ['column' => 'c.isPublished', 'expr' => 'eq', 'value' => 1]
                ]
            ]
        ]);

        return new JsonResponse([
            'contacts' => $usage['contacts'],
            'campaigns' => $usage['campaigns'],
            'activeCampaigns' => $activeCampaigns,
            'emails' => $usage['emails'],
        ]);
    }

    private function serializeCampaign($campaign): array
    {
        return [
            'id' => $campaign->getId(),
            'name' => $campaign->getName(),
            'description' => $campaign->getDescription(),
            'isPublished' => $campaign->getIsPublished(),
            'dateAdded' => $campaign->getDateAdded()?->format('c'),
            'dateModified' => $campaign->getDateModified()?->format('c'),
        ];
    }

    private function serializeContact($contact): array
    {
        return [
            'id' => $contact->getId(),
            'firstname' => $contact->getFirstname(),
            'lastname' => $contact->getLastname(),
            'email' => $contact->getEmail(),
            'phone' => $contact->getPhone(),
            'company' => $contact->getCompany(),
            'dateAdded' => $contact->getDateAdded()?->format('c'),
            'dateModified' => $contact->getDateModified()?->format('c'),
        ];
    }

    private function serializeEmail($email): array
    {
        return [
            'id' => $email->getId(),
            'name' => $email->getName(),
            'subject' => $email->getSubject(),
            'emailType' => $email->getEmailType(),
            'dateAdded' => $email->getDateAdded()?->format('c'),
            'dateModified' => $email->getDateModified()?->format('c'),
        ];
    }
}
