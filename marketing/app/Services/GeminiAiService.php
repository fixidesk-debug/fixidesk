<?php

namespace App\Services;

use App\Entity\Tenant;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Log\LoggerInterface;
use Symfony\Component\HttpClient\HttpClient;
use Symfony\Contracts\HttpClient\HttpClientInterface;

class GeminiAiService
{
    private EntityManagerInterface $entityManager;
    private LoggerInterface $logger;
    private HttpClientInterface $httpClient;
    private string $geminiApiKey;
    private string $geminiApiUrl = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent';

    public function __construct(
        EntityManagerInterface $entityManager,
        LoggerInterface $logger,
        string $geminiApiKey = null
    ) {
        $this->entityManager = $entityManager;
        $this->logger = $logger;
        $this->httpClient = HttpClient::create();
        $this->geminiApiKey = $geminiApiKey ?? $_ENV['GEMINI_API_KEY'] ?? '';
    }

    /**
     * Generate email campaign content using AI
     */
    public function generateCampaignContent(array $campaignData, array $audienceData): array
    {
        try {
            $prompt = $this->buildCampaignContentPrompt($campaignData, $audienceData);
            $response = $this->callGeminiApi($prompt);
            return $this->parseCampaignContent($response);
        } catch (\Exception $e) {
            $this->logger->error('Gemini AI Campaign Content Generation Error: ' . $e->getMessage());
            return [
                'subject_lines' => ['Your Campaign Subject'],
                'email_body' => 'Default campaign content',
                'call_to_action' => 'Learn More',
                'confidence' => 0,
                'tone' => 'professional'
            ];
        }
    }

    /**
     * Optimize campaign performance based on data
     */
    public function optimizeCampaign(int $campaignId): array
    {
        try {
            // Get campaign data from database
            $campaign = $this->entityManager->getRepository('Campaign')->find($campaignId);
            if (!$campaign) {
                throw new \Exception('Campaign not found');
            }

            // Get campaign performance metrics
            $metrics = $this->getCampaignMetrics($campaignId);
            
            // Get audience segments
            $segments = $this->getAudienceSegments($campaignId);

            $prompt = $this->buildCampaignOptimizationPrompt($campaign, $metrics, $segments);
            $response = $this->callGeminiApi($prompt);
            
            return $this->parseCampaignOptimization($response);
        } catch (\Exception $e) {
            $this->logger->error('Gemini AI Campaign Optimization Error: ' . $e->getMessage());
            return [
                'recommendations' => ['Manual review required'],
                'predicted_improvement' => 0,
                'suggested_changes' => [],
                'risk_factors' => ['Analysis failed']
            ];
        }
    }

    /**
     * Segment audience using AI analysis
     */
    public function segmentAudience(array $contactData): array
    {
        try {
            $prompt = $this->buildAudienceSegmentationPrompt($contactData);
            $response = $this->callGeminiApi($prompt);
            return $this->parseAudienceSegmentation($response);
        } catch (\Exception $e) {
            $this->logger->error('Gemini AI Audience Segmentation Error: ' . $e->getMessage());
            return [
                'segments' => [
                    ['name' => 'General Audience', 'size' => count($contactData), 'characteristics' => []]
                ],
                'recommendations' => ['Manual segmentation required']
            ];
        }
    }

    /**
     * Predict campaign performance
     */
    public function predictCampaignPerformance(array $campaignData, array $historicalData): array
    {
        try {
            $prompt = $this->buildPerformancePredictionPrompt($campaignData, $historicalData);
            $response = $this->callGeminiApi($prompt);
            return $this->parsePerformancePrediction($response);
        } catch (\Exception $e) {
            $this->logger->error('Gemini AI Performance Prediction Error: ' . $e->getMessage());
            return [
                'predicted_open_rate' => 20,
                'predicted_click_rate' => 3,
                'predicted_conversion_rate' => 1,
                'confidence' => 0,
                'factors' => ['Analysis unavailable']
            ];
        }
    }

    /**
     * Generate personalized content for individual contacts
     */
    public function personalizeContent(int $contactId, string $templateContent): array
    {
        try {
            // Get contact data
            $contact = $this->entityManager->getRepository('Contact')->find($contactId);
            if (!$contact) {
                throw new \Exception('Contact not found');
            }

            $contactData = [
                'name' => $contact->getName(),
                'email' => $contact->getEmail(),
                'company' => $contact->getCompany(),
                'industry' => $contact->getIndustry(),
                'location' => $contact->getLocation(),
                'interests' => $contact->getInterests(),
                'engagement_history' => $this->getContactEngagementHistory($contactId)
            ];

            $prompt = $this->buildPersonalizationPrompt($contactData, $templateContent);
            $response = $this->callGeminiApi($prompt);
            
            return $this->parsePersonalizedContent($response);
        } catch (\Exception $e) {
            $this->logger->error('Gemini AI Content Personalization Error: ' . $e->getMessage());
            return [
                'personalized_content' => $templateContent,
                'personalization_score' => 0,
                'changes_made' => []
            ];
        }
    }

    /**
     * Analyze campaign sentiment and feedback
     */
    public function analyzeCampaignSentiment(int $campaignId): array
    {
        try {
            // Get campaign responses and feedback
            $responses = $this->getCampaignResponses($campaignId);
            $feedback = $this->getCampaignFeedback($campaignId);

            $prompt = $this->buildSentimentAnalysisPrompt($responses, $feedback);
            $response = $this->callGeminiApi($prompt);
            
            return $this->parseSentimentAnalysis($response);
        } catch (\Exception $e) {
            $this->logger->error('Gemini AI Sentiment Analysis Error: ' . $e->getMessage());
            return [
                'overall_sentiment' => 'neutral',
                'sentiment_score' => 0,
                'key_themes' => [],
                'recommendations' => ['Manual review required']
            ];
        }
    }

    /**
     * Generate A/B test variations
     */
    public function generateAbTestVariations(array $originalContent): array
    {
        try {
            $prompt = $this->buildAbTestPrompt($originalContent);
            $response = $this->callGeminiApi($prompt);
            return $this->parseAbTestVariations($response);
        } catch (\Exception $e) {
            $this->logger->error('Gemini AI A/B Test Generation Error: ' . $e->getMessage());
            return [
                'variations' => [$originalContent],
                'test_hypotheses' => ['Manual A/B test setup required']
            ];
        }
    }

    private function buildCampaignContentPrompt(array $campaignData, array $audienceData): string
    {
        return "You are an expert email marketing copywriter. Generate compelling campaign content.

Campaign Details:
" . json_encode($campaignData, JSON_PRETTY_PRINT) . "

Target Audience:
" . json_encode($audienceData, JSON_PRETTY_PRINT) . "

Please generate campaign content in this JSON format:
{
    \"subject_lines\": [\"3-5 compelling subject line options\"],
    \"email_body\": \"complete email body with personalization placeholders\",
    \"call_to_action\": \"clear and compelling CTA\",
    \"tone\": \"professional|friendly|urgent|educational\",
    \"confidence\": <number 0-1>,
    \"personalization_suggestions\": [\"ways to personalize this content\"]
}

Guidelines:
- Create engaging, relevant content for the target audience
- Use proven email marketing best practices
- Include clear value proposition
- Optimize for mobile readability
- Avoid spam trigger words
- Include personalization opportunities";
    }

    private function buildCampaignOptimizationPrompt($campaign, array $metrics, array $segments): string
    {
        return "You are a marketing optimization expert. Analyze this campaign and provide improvement recommendations.

Campaign Data:
" . json_encode([
            'name' => $campaign->getName(),
            'type' => $campaign->getType(),
            'status' => $campaign->getStatus(),
            'created_at' => $campaign->getCreatedAt()->format('Y-m-d')
        ], JSON_PRETTY_PRINT) . "

Performance Metrics:
" . json_encode($metrics, JSON_PRETTY_PRINT) . "

Audience Segments:
" . json_encode($segments, JSON_PRETTY_PRINT) . "

Please provide optimization recommendations in this JSON format:
{
    \"recommendations\": [\"specific actionable recommendations\"],
    \"predicted_improvement\": <percentage improvement expected>,
    \"suggested_changes\": {
        \"subject_line\": \"improved subject line\",
        \"content\": \"content improvements\",
        \"timing\": \"optimal send timing\",
        \"segmentation\": \"audience segmentation suggestions\"
    },
    \"risk_factors\": [\"potential risks to consider\"],
    \"priority_actions\": [\"highest impact changes to make first\"]
}

Consider:
- Current performance vs industry benchmarks
- Audience engagement patterns
- Content effectiveness
- Timing optimization
- Segmentation opportunities";
    }

    private function buildAudienceSegmentationPrompt(array $contactData): string
    {
        return "You are an audience segmentation specialist. Analyze these contacts and create meaningful segments.

Contact Data:
" . json_encode(array_slice($contactData, 0, 100), JSON_PRETTY_PRINT) . "

Please provide segmentation analysis in this JSON format:
{
    \"segments\": [
        {
            \"name\": \"segment name\",
            \"size\": <estimated size>,
            \"characteristics\": [\"key characteristics\"],
            \"messaging_approach\": \"recommended messaging strategy\",
            \"value_proposition\": \"key value prop for this segment\"
        }
    ],
    \"recommendations\": [\"segmentation strategy recommendations\"],
    \"personalization_opportunities\": [\"ways to personalize for each segment\"]
}

Consider segmentation by:
- Demographics and firmographics
- Behavioral patterns
- Engagement levels
- Purchase history
- Industry or role
- Geographic location";
    }

    private function buildPerformancePredictionPrompt(array $campaignData, array $historicalData): string
    {
        return "You are a marketing analytics expert. Predict campaign performance based on data.

Campaign Details:
" . json_encode($campaignData, JSON_PRETTY_PRINT) . "

Historical Performance Data:
" . json_encode($historicalData, JSON_PRETTY_PRINT) . "

Please provide performance predictions in this JSON format:
{
    \"predicted_open_rate\": <percentage>,
    \"predicted_click_rate\": <percentage>,
    \"predicted_conversion_rate\": <percentage>,
    \"predicted_unsubscribe_rate\": <percentage>,
    \"confidence\": <number 0-1>,
    \"factors\": [\"key factors influencing predictions\"],
    \"benchmarks\": {
        \"industry_average_open\": <percentage>,
        \"industry_average_click\": <percentage>
    },
    \"optimization_potential\": <percentage improvement possible>
}

Consider:
- Historical campaign performance
- Industry benchmarks
- Audience characteristics
- Content quality
- Send timing
- Market conditions";
    }

    private function buildPersonalizationPrompt(array $contactData, string $templateContent): string
    {
        return "You are a personalization expert. Customize this content for the specific contact.

Contact Information:
" . json_encode($contactData, JSON_PRETTY_PRINT) . "

Template Content:
{$templateContent}

Please provide personalized content in this JSON format:
{
    \"personalized_content\": \"fully personalized email content\",
    \"personalization_score\": <number 0-100>,
    \"changes_made\": [\"list of personalizations applied\"],
    \"additional_opportunities\": [\"other ways to personalize\"]
}

Personalization techniques:
- Use contact's name and company
- Reference their industry or role
- Mention relevant interests or behaviors
- Customize value proposition
- Adjust tone based on relationship stage
- Include relevant case studies or examples";
    }

    private function buildSentimentAnalysisPrompt(array $responses, array $feedback): string
    {
        return "You are a sentiment analysis expert. Analyze campaign responses and feedback.

Campaign Responses:
" . json_encode($responses, JSON_PRETTY_PRINT) . "

Customer Feedback:
" . json_encode($feedback, JSON_PRETTY_PRINT) . "

Please provide sentiment analysis in this JSON format:
{
    \"overall_sentiment\": \"positive|neutral|negative\",
    \"sentiment_score\": <number -100 to 100>,
    \"key_themes\": [\"main themes in feedback\"],
    \"positive_aspects\": [\"what people liked\"],
    \"negative_aspects\": [\"areas of concern\"],
    \"recommendations\": [\"improvements based on feedback\"],
    \"emotional_triggers\": [\"emotions that drove responses\"]
}

Analyze for:
- Overall sentiment tone
- Specific praise or complaints
- Emotional responses
- Engagement indicators
- Improvement opportunities";
    }

    private function buildAbTestPrompt(array $originalContent): string
    {
        return "You are an A/B testing expert. Create test variations for this campaign content.

Original Content:
" . json_encode($originalContent, JSON_PRETTY_PRINT) . "

Please generate A/B test variations in this JSON format:
{
    \"variations\": [
        {
            \"name\": \"variation name\",
            \"changes\": \"description of changes\",
            \"content\": \"modified content\",
            \"hypothesis\": \"what you expect this to improve\"
        }
    ],
    \"test_hypotheses\": [\"overall testing hypotheses\"],
    \"success_metrics\": [\"metrics to measure\"],
    \"recommended_split\": \"traffic split recommendation\"
}

Test variations for:
- Subject lines
- Email content and structure
- Call-to-action buttons
- Images and design elements
- Send timing
- Personalization levels";
    }

    private function callGeminiApi(string $prompt): string
    {
        if (empty($this->geminiApiKey)) {
            throw new \Exception('Gemini API key not configured');
        }

        $data = [
            'contents' => [
                [
                    'parts' => [
                        ['text' => $prompt]
                    ]
                ]
            ],
            'generationConfig' => [
                'temperature' => 0.4,
                'topK' => 40,
                'topP' => 0.95,
                'maxOutputTokens' => 2048
            ]
        ];

        $response = $this->httpClient->request('POST', $this->geminiApiUrl . '?key=' . $this->geminiApiKey, [
            'json' => $data,
            'headers' => [
                'Content-Type' => 'application/json'
            ],
            'timeout' => 30
        ]);

        if ($response->getStatusCode() !== 200) {
            throw new \Exception('Gemini API request failed with code: ' . $response->getStatusCode());
        }

        $responseData = $response->toArray();
        if (!isset($responseData['candidates'][0]['content']['parts'][0]['text'])) {
            throw new \Exception('Invalid Gemini API response format');
        }

        return $responseData['candidates'][0]['content']['parts'][0]['text'];
    }

    private function getCampaignMetrics(int $campaignId): array
    {
        // This would typically query your marketing database
        return [
            'sent' => 1000,
            'delivered' => 950,
            'opened' => 190,
            'clicked' => 38,
            'converted' => 5,
            'unsubscribed' => 2,
            'bounced' => 50
        ];
    }

    private function getAudienceSegments(int $campaignId): array
    {
        // This would typically query your marketing database
        return [
            ['name' => 'Enterprise', 'size' => 300, 'engagement' => 'high'],
            ['name' => 'SMB', 'size' => 500, 'engagement' => 'medium'],
            ['name' => 'Prospects', 'size' => 200, 'engagement' => 'low']
        ];
    }

    private function getContactEngagementHistory(int $contactId): array
    {
        // This would typically query your marketing database
        return [
            'emails_opened' => 15,
            'emails_clicked' => 5,
            'last_engagement' => '2024-01-15',
            'preferred_content' => 'educational'
        ];
    }

    private function getCampaignResponses(int $campaignId): array
    {
        // This would typically query your marketing database
        return [
            'replies' => ['Great content!', 'Very helpful', 'Not interested'],
            'clicks' => 45,
            'forwards' => 8
        ];
    }

    private function getCampaignFeedback(int $campaignId): array
    {
        // This would typically query your marketing database
        return [
            'surveys' => ['Excellent', 'Good', 'Poor'],
            'comments' => ['Love the design', 'Too frequent', 'Very relevant']
        ];
    }

    // Parse methods for different response types
    private function parseCampaignContent(string $response): array
    {
        try {
            return json_decode($response, true) ?: [];
        } catch (\Exception $e) {
            return [
                'subject_lines' => ['Campaign Subject'],
                'email_body' => 'Campaign content',
                'call_to_action' => 'Learn More',
                'confidence' => 0
            ];
        }
    }

    private function parseCampaignOptimization(string $response): array
    {
        try {
            return json_decode($response, true) ?: [];
        } catch (\Exception $e) {
            return [
                'recommendations' => ['Manual review required'],
                'predicted_improvement' => 0
            ];
        }
    }

    private function parseAudienceSegmentation(string $response): array
    {
        try {
            return json_decode($response, true) ?: [];
        } catch (\Exception $e) {
            return [
                'segments' => [['name' => 'General', 'size' => 100, 'characteristics' => []]]
            ];
        }
    }

    private function parsePerformancePrediction(string $response): array
    {
        try {
            return json_decode($response, true) ?: [];
        } catch (\Exception $e) {
            return [
                'predicted_open_rate' => 20,
                'predicted_click_rate' => 3,
                'confidence' => 0
            ];
        }
    }

    private function parsePersonalizedContent(string $response): array
    {
        try {
            return json_decode($response, true) ?: [];
        } catch (\Exception $e) {
            return [
                'personalized_content' => 'Personalized content',
                'personalization_score' => 0
            ];
        }
    }

    private function parseSentimentAnalysis(string $response): array
    {
        try {
            return json_decode($response, true) ?: [];
        } catch (\Exception $e) {
            return [
                'overall_sentiment' => 'neutral',
                'sentiment_score' => 0
            ];
        }
    }

    private function parseAbTestVariations(string $response): array
    {
        try {
            return json_decode($response, true) ?: [];
        } catch (\Exception $e) {
            return [
                'variations' => [],
                'test_hypotheses' => []
            ];
        }
    }
}
