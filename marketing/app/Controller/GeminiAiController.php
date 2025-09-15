<?php

namespace App\Controller;

use App\Services\GeminiAiService;
use App\Services\TenantManager;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Annotation\Route;

#[Route('/api/marketing/gemini-ai')]
class GeminiAiController extends AbstractController
{
    private GeminiAiService $geminiAiService;
    private TenantManager $tenantManager;

    public function __construct(GeminiAiService $geminiAiService, TenantManager $tenantManager)
    {
        $this->geminiAiService = $geminiAiService;
        $this->tenantManager = $tenantManager;
    }

    #[Route('/generate-campaign-content', methods: ['POST'])]
    public function generateCampaignContent(Request $request): JsonResponse
    {
        try {
            $tenantId = $request->headers->get('X-Tenant-ID');
            if (!$tenantId) {
                return new JsonResponse(['error' => 'Tenant ID required'], 400);
            }

            $this->tenantManager->setCurrentTenant($tenantId);

            $data = json_decode($request->getContent(), true);
            $campaignData = $data['campaign'] ?? [];
            $audienceData = $data['audience'] ?? [];

            $result = $this->geminiAiService->generateCampaignContent($campaignData, $audienceData);

            return new JsonResponse([
                'success' => true,
                'data' => $result
            ]);
        } catch (\Exception $e) {
            return new JsonResponse([
                'success' => false,
                'error' => $e->getMessage()
            ], 500);
        }
    }

    #[Route('/optimize-campaign', methods: ['POST'])]
    public function optimizeCampaign(Request $request): JsonResponse
    {
        try {
            $tenantId = $request->headers->get('X-Tenant-ID');
            if (!$tenantId) {
                return new JsonResponse(['error' => 'Tenant ID required'], 400);
            }

            $this->tenantManager->setCurrentTenant($tenantId);

            $data = json_decode($request->getContent(), true);
            $campaignId = $data['campaign_id'] ?? null;

            if (!$campaignId) {
                return new JsonResponse(['error' => 'Campaign ID required'], 400);
            }

            $result = $this->geminiAiService->optimizeCampaign($campaignId);

            return new JsonResponse([
                'success' => true,
                'data' => $result
            ]);
        } catch (\Exception $e) {
            return new JsonResponse([
                'success' => false,
                'error' => $e->getMessage()
            ], 500);
        }
    }

    #[Route('/segment-audience', methods: ['POST'])]
    public function segmentAudience(Request $request): JsonResponse
    {
        try {
            $tenantId = $request->headers->get('X-Tenant-ID');
            if (!$tenantId) {
                return new JsonResponse(['error' => 'Tenant ID required'], 400);
            }

            $this->tenantManager->setCurrentTenant($tenantId);

            $data = json_decode($request->getContent(), true);
            $contactData = $data['contacts'] ?? [];

            $result = $this->geminiAiService->segmentAudience($contactData);

            return new JsonResponse([
                'success' => true,
                'data' => $result
            ]);
        } catch (\Exception $e) {
            return new JsonResponse([
                'success' => false,
                'error' => $e->getMessage()
            ], 500);
        }
    }

    #[Route('/predict-performance', methods: ['POST'])]
    public function predictPerformance(Request $request): JsonResponse
    {
        try {
            $tenantId = $request->headers->get('X-Tenant-ID');
            if (!$tenantId) {
                return new JsonResponse(['error' => 'Tenant ID required'], 400);
            }

            $this->tenantManager->setCurrentTenant($tenantId);

            $data = json_decode($request->getContent(), true);
            $campaignData = $data['campaign'] ?? [];
            $historicalData = $data['historical'] ?? [];

            $result = $this->geminiAiService->predictCampaignPerformance($campaignData, $historicalData);

            return new JsonResponse([
                'success' => true,
                'data' => $result
            ]);
        } catch (\Exception $e) {
            return new JsonResponse([
                'success' => false,
                'error' => $e->getMessage()
            ], 500);
        }
    }

    #[Route('/personalize-content', methods: ['POST'])]
    public function personalizeContent(Request $request): JsonResponse
    {
        try {
            $tenantId = $request->headers->get('X-Tenant-ID');
            if (!$tenantId) {
                return new JsonResponse(['error' => 'Tenant ID required'], 400);
            }

            $this->tenantManager->setCurrentTenant($tenantId);

            $data = json_decode($request->getContent(), true);
            $contactId = $data['contact_id'] ?? null;
            $templateContent = $data['template_content'] ?? '';

            if (!$contactId) {
                return new JsonResponse(['error' => 'Contact ID required'], 400);
            }

            $result = $this->geminiAiService->personalizeContent($contactId, $templateContent);

            return new JsonResponse([
                'success' => true,
                'data' => $result
            ]);
        } catch (\Exception $e) {
            return new JsonResponse([
                'success' => false,
                'error' => $e->getMessage()
            ], 500);
        }
    }

    #[Route('/analyze-sentiment', methods: ['POST'])]
    public function analyzeSentiment(Request $request): JsonResponse
    {
        try {
            $tenantId = $request->headers->get('X-Tenant-ID');
            if (!$tenantId) {
                return new JsonResponse(['error' => 'Tenant ID required'], 400);
            }

            $this->tenantManager->setCurrentTenant($tenantId);

            $data = json_decode($request->getContent(), true);
            $campaignId = $data['campaign_id'] ?? null;

            if (!$campaignId) {
                return new JsonResponse(['error' => 'Campaign ID required'], 400);
            }

            $result = $this->geminiAiService->analyzeCampaignSentiment($campaignId);

            return new JsonResponse([
                'success' => true,
                'data' => $result
            ]);
        } catch (\Exception $e) {
            return new JsonResponse([
                'success' => false,
                'error' => $e->getMessage()
            ], 500);
        }
    }

    #[Route('/generate-ab-tests', methods: ['POST'])]
    public function generateAbTests(Request $request): JsonResponse
    {
        try {
            $tenantId = $request->headers->get('X-Tenant-ID');
            if (!$tenantId) {
                return new JsonResponse(['error' => 'Tenant ID required'], 400);
            }

            $this->tenantManager->setCurrentTenant($tenantId);

            $data = json_decode($request->getContent(), true);
            $originalContent = $data['content'] ?? [];

            $result = $this->geminiAiService->generateAbTestVariations($originalContent);

            return new JsonResponse([
                'success' => true,
                'data' => $result
            ]);
        } catch (\Exception $e) {
            return new JsonResponse([
                'success' => false,
                'error' => $e->getMessage()
            ], 500);
        }
    }

    #[Route('/bulk-personalize', methods: ['POST'])]
    public function bulkPersonalize(Request $request): JsonResponse
    {
        try {
            $tenantId = $request->headers->get('X-Tenant-ID');
            if (!$tenantId) {
                return new JsonResponse(['error' => 'Tenant ID required'], 400);
            }

            $this->tenantManager->setCurrentTenant($tenantId);

            $data = json_decode($request->getContent(), true);
            $contactIds = $data['contact_ids'] ?? [];
            $templateContent = $data['template_content'] ?? '';

            if (empty($contactIds)) {
                return new JsonResponse(['error' => 'Contact IDs required'], 400);
            }

            $results = [];
            foreach ($contactIds as $contactId) {
                try {
                    $results[$contactId] = $this->geminiAiService->personalizeContent($contactId, $templateContent);
                } catch (\Exception $e) {
                    $results[$contactId] = [
                        'error' => $e->getMessage(),
                        'personalized_content' => $templateContent,
                        'personalization_score' => 0
                    ];
                }
            }

            return new JsonResponse([
                'success' => true,
                'data' => $results
            ]);
        } catch (\Exception $e) {
            return new JsonResponse([
                'success' => false,
                'error' => $e->getMessage()
            ], 500);
        }
    }

    #[Route('/health-check', methods: ['GET'])]
    public function healthCheck(Request $request): JsonResponse
    {
        $geminiApiKey = $_ENV['GEMINI_API_KEY'] ?? null;

        return new JsonResponse([
            'success' => true,
            'gemini_configured' => !empty($geminiApiKey),
            'status' => !empty($geminiApiKey) ? 'ready' : 'not_configured',
            'features' => [
                'campaign_content_generation' => true,
                'campaign_optimization' => true,
                'audience_segmentation' => true,
                'performance_prediction' => true,
                'content_personalization' => true,
                'sentiment_analysis' => true,
                'ab_test_generation' => true
            ]
        ]);
    }

    #[Route('/insights-summary', methods: ['GET'])]
    public function getInsightsSummary(Request $request): JsonResponse
    {
        try {
            $tenantId = $request->headers->get('X-Tenant-ID');
            if (!$tenantId) {
                return new JsonResponse(['error' => 'Tenant ID required'], 400);
            }

            $this->tenantManager->setCurrentTenant($tenantId);

            // Get AI usage statistics for dashboard
            $entityManager = $this->getDoctrine()->getManager();
            
            // Count campaigns with AI optimizations
            $optimizedCampaigns = $entityManager->getRepository('App:Campaign')
                ->createQueryBuilder('c')
                ->select('COUNT(c.id)')
                ->where('c.aiOptimized = true')
                ->getQuery()
                ->getSingleScalarResult();

            // Count personalized emails
            $personalizedEmails = $entityManager->getRepository('App:Email')
                ->createQueryBuilder('e')
                ->select('COUNT(e.id)')
                ->where('e.aiPersonalized = true')
                ->getQuery()
                ->getSingleScalarResult();

            // Get recent AI activities
            $recentActivities = $entityManager->getRepository('App:AiActivity')
                ->createQueryBuilder('a')
                ->where('a.createdAt >= :date')
                ->setParameter('date', new \DateTime('-7 days'))
                ->orderBy('a.createdAt', 'DESC')
                ->setMaxResults(10)
                ->getQuery()
                ->getResult();

            return new JsonResponse([
                'success' => true,
                'data' => [
                    'campaigns_optimized' => $optimizedCampaigns,
                    'emails_personalized' => $personalizedEmails,
                    'recent_activities' => array_map(function($activity) {
                        return [
                            'type' => $activity->getType(),
                            'description' => $activity->getDescription(),
                            'created_at' => $activity->getCreatedAt()->format('Y-m-d H:i:s')
                        ];
                    }, $recentActivities),
                    'ai_usage' => [
                        'content_generation' => $optimizedCampaigns,
                        'personalization' => $personalizedEmails,
                        'optimization' => $optimizedCampaigns
                    ]
                ]
            ]);
        } catch (\Exception $e) {
            return new JsonResponse([
                'success' => false,
                'error' => $e->getMessage()
            ], 500);
        }
    }
}
