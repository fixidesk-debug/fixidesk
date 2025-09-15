<?php

namespace Espo\Controllers;

use Espo\Core\Controllers\Base;
use Espo\Core\Exceptions\BadRequest;
use Espo\Core\Exceptions\Forbidden;
use Espo\Core\Exceptions\NotFound;

class GeminiAi extends Base
{
    public function actionScoreContact($params, $data, $request)
    {
        if (!$request->isPost()) {
            throw new BadRequest();
        }

        $contactId = $data->contactId ?? null;
        if (!$contactId) {
            throw new BadRequest('Contact ID is required');
        }

        $geminiService = $this->getServiceFactory()->create('GeminiAi');
        $result = $geminiService->scoreContact($contactId);

        return (object) [
            'success' => true,
            'data' => $result
        ];
    }

    public function actionAccountInsights($params, $data, $request)
    {
        if (!$request->isPost()) {
            throw new BadRequest();
        }

        $accountId = $data->accountId ?? null;
        if (!$accountId) {
            throw new BadRequest('Account ID is required');
        }

        $geminiService = $this->getServiceFactory()->create('GeminiAi');
        $result = $geminiService->generateAccountInsights($accountId);

        return (object) [
            'success' => true,
            'data' => $result
        ];
    }

    public function actionPredictOpportunity($params, $data, $request)
    {
        if (!$request->isPost()) {
            throw new BadRequest();
        }

        $opportunityId = $data->opportunityId ?? null;
        if (!$opportunityId) {
            throw new BadRequest('Opportunity ID is required');
        }

        $geminiService = $this->getServiceFactory()->create('GeminiAi');
        $result = $geminiService->predictOpportunityOutcome($opportunityId);

        return (object) [
            'success' => true,
            'data' => $result
        ];
    }

    public function actionGenerateEmail($params, $data, $request)
    {
        if (!$request->isPost()) {
            throw new BadRequest();
        }

        $contactId = $data->contactId ?? null;
        $purpose = $data->purpose ?? 'follow-up';
        $context = $data->context ?? [];

        if (!$contactId) {
            throw new BadRequest('Contact ID is required');
        }

        $geminiService = $this->getServiceFactory()->create('GeminiAi');
        $result = $geminiService->generatePersonalizedEmail($contactId, $purpose, $context);

        return (object) [
            'success' => true,
            'data' => $result
        ];
    }

    public function actionBulkScoreContacts($params, $data, $request)
    {
        if (!$request->isPost()) {
            throw new BadRequest();
        }

        $contactIds = $data->contactIds ?? [];
        if (empty($contactIds) || !is_array($contactIds)) {
            throw new BadRequest('Contact IDs array is required');
        }

        $geminiService = $this->getServiceFactory()->create('GeminiAi');
        $results = [];

        foreach ($contactIds as $contactId) {
            try {
                $results[$contactId] = $geminiService->scoreContact($contactId);
            } catch (\Exception $e) {
                $results[$contactId] = [
                    'error' => $e->getMessage(),
                    'score' => 50
                ];
            }
        }

        return (object) [
            'success' => true,
            'data' => $results
        ];
    }

    public function actionHealthCheck($params, $data, $request)
    {
        if (!$request->isGet()) {
            throw new BadRequest();
        }

        $config = $this->getConfig();
        $geminiApiKey = $config->get('geminiApiKey') ?? $_ENV['GEMINI_API_KEY'] ?? null;

        return (object) [
            'success' => true,
            'gemini_configured' => !empty($geminiApiKey),
            'status' => !empty($geminiApiKey) ? 'ready' : 'not_configured'
        ];
    }

    public function actionGetInsightsSummary($params, $data, $request)
    {
        if (!$request->isGet()) {
            throw new BadRequest();
        }

        $tenantId = $request->getHeader('X-Tenant-ID');
        if (!$tenantId) {
            throw new BadRequest('Tenant ID is required');
        }

        // Get recent AI insights for dashboard
        $entityManager = $this->getEntityManager();
        
        // Count contacts by score ranges
        $highScoreContacts = $entityManager->getRepository('Contact')
            ->where(['aiScore>=' => 80])
            ->count();
            
        $mediumScoreContacts = $entityManager->getRepository('Contact')
            ->where(['aiScore>=' => 50, 'aiScore<' => 80])
            ->count();
            
        $lowScoreContacts = $entityManager->getRepository('Contact')
            ->where(['aiScore<' => 50])
            ->count();

        // Get opportunities with predictions
        $highProbOpportunities = $entityManager->getRepository('Opportunity')
            ->where(['aiWinProbability>=' => 70, 'stage!=' => ['Closed Won', 'Closed Lost']])
            ->count();

        return (object) [
            'success' => true,
            'data' => [
                'contact_scores' => [
                    'high' => $highScoreContacts,
                    'medium' => $mediumScoreContacts,
                    'low' => $lowScoreContacts
                ],
                'opportunity_predictions' => [
                    'high_probability' => $highProbOpportunities
                ],
                'ai_usage' => [
                    'contacts_scored' => $highScoreContacts + $mediumScoreContacts + $lowScoreContacts,
                    'opportunities_analyzed' => $highProbOpportunities
                ]
            ]
        ];
    }
}
