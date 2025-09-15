<?php

namespace Espo\Services;

use Espo\Core\Exceptions\Error;
use Espo\Core\Utils\Config;
use Espo\Core\Utils\Log;
use Espo\ORM\EntityManager;

class GeminiAiService
{
    private $config;
    private $log;
    private $entityManager;
    private $geminiApiKey;
    private $geminiApiUrl = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent';

    public function __construct(Config $config, Log $log, EntityManager $entityManager)
    {
        $this->config = $config;
        $this->log = $log;
        $this->entityManager = $entityManager;
        $this->geminiApiKey = $config->get('geminiApiKey') ?? $_ENV['GEMINI_API_KEY'] ?? null;
    }

    /**
     * Score a lead based on various factors using AI analysis
     */
    public function scoreContact($contactId)
    {
        try {
            $contact = $this->entityManager->getEntity('Contact', $contactId);
            if (!$contact) {
                throw new Error('Contact not found');
            }

            // Gather contact data for analysis
            $contactData = [
                'name' => $contact->get('name'),
                'title' => $contact->get('title'),
                'company' => $contact->get('accountName'),
                'industry' => $contact->get('industry'),
                'email' => $contact->get('emailAddress'),
                'phone' => $contact->get('phoneNumber'),
                'source' => $contact->get('source'),
                'description' => $contact->get('description'),
                'website' => $contact->get('website'),
                'employees' => $contact->get('sicCode'),
                'revenue' => $contact->get('annualRevenue')
            ];

            // Get interaction history
            $opportunities = $this->entityManager->getRepository('Opportunity')
                ->where(['contactId' => $contactId])
                ->find();

            $calls = $this->entityManager->getRepository('Call')
                ->where(['parentId' => $contactId, 'parentType' => 'Contact'])
                ->find();

            $meetings = $this->entityManager->getRepository('Meeting')
                ->where(['parentId' => $contactId, 'parentType' => 'Contact'])
                ->find();

            $interactionData = [
                'opportunities_count' => count($opportunities),
                'calls_count' => count($calls),
                'meetings_count' => count($meetings),
                'last_interaction' => $contact->get('modifiedAt')
            ];

            $prompt = $this->buildLeadScoringPrompt($contactData, $interactionData);
            $response = $this->callGeminiApi($prompt);

            return $this->parseLeadScore($response);

        } catch (\Exception $e) {
            $this->log->error('Gemini AI Lead Scoring Error: ' . $e->getMessage());
            return [
                'score' => 50, // Default neutral score
                'confidence' => 0,
                'factors' => ['Error in AI analysis'],
                'recommendations' => ['Manual review required']
            ];
        }
    }

    /**
     * Generate insights for an account
     */
    public function generateAccountInsights($accountId)
    {
        try {
            $account = $this->entityManager->getEntity('Account', $accountId);
            if (!$account) {
                throw new Error('Account not found');
            }

            // Gather comprehensive account data
            $accountData = [
                'name' => $account->get('name'),
                'industry' => $account->get('industry'),
                'type' => $account->get('type'),
                'website' => $account->get('website'),
                'employees' => $account->get('employees'),
                'revenue' => $account->get('annualRevenue'),
                'description' => $account->get('description'),
                'billing_address' => $account->get('billingAddress'),
                'shipping_address' => $account->get('shippingAddress')
            ];

            // Get related contacts
            $contacts = $this->entityManager->getRepository('Contact')
                ->where(['accountId' => $accountId])
                ->find();

            // Get opportunities
            $opportunities = $this->entityManager->getRepository('Opportunity')
                ->where(['accountId' => $accountId])
                ->find();

            // Calculate metrics
            $totalOpportunityValue = 0;
            $wonOpportunities = 0;
            $lostOpportunities = 0;

            foreach ($opportunities as $opp) {
                $totalOpportunityValue += $opp->get('amount') ?? 0;
                if ($opp->get('stage') === 'Closed Won') {
                    $wonOpportunities++;
                } elseif ($opp->get('stage') === 'Closed Lost') {
                    $lostOpportunities++;
                }
            }

            $relationshipData = [
                'contacts_count' => count($contacts),
                'opportunities_count' => count($opportunities),
                'total_opportunity_value' => $totalOpportunityValue,
                'won_opportunities' => $wonOpportunities,
                'lost_opportunities' => $lostOpportunities,
                'win_rate' => count($opportunities) > 0 ? ($wonOpportunities / count($opportunities)) * 100 : 0
            ];

            $prompt = $this->buildAccountInsightsPrompt($accountData, $relationshipData);
            $response = $this->callGeminiApi($prompt);

            return $this->parseAccountInsights($response);

        } catch (\Exception $e) {
            $this->log->error('Gemini AI Account Insights Error: ' . $e->getMessage());
            return [
                'health_score' => 50,
                'growth_potential' => 'Medium',
                'risk_factors' => ['Analysis unavailable'],
                'opportunities' => ['Manual review recommended'],
                'next_actions' => ['Schedule account review']
            ];
        }
    }

    /**
     * Predict opportunity outcome
     */
    public function predictOpportunityOutcome($opportunityId)
    {
        try {
            $opportunity = $this->entityManager->getEntity('Opportunity', $opportunityId);
            if (!$opportunity) {
                throw new Error('Opportunity not found');
            }

            // Gather opportunity data
            $oppData = [
                'name' => $opportunity->get('name'),
                'stage' => $opportunity->get('stage'),
                'amount' => $opportunity->get('amount'),
                'probability' => $opportunity->get('probability'),
                'close_date' => $opportunity->get('closeDate'),
                'source' => $opportunity->get('source'),
                'description' => $opportunity->get('description'),
                'next_step' => $opportunity->get('nextStep')
            ];

            // Get account data
            $account = null;
            if ($opportunity->get('accountId')) {
                $account = $this->entityManager->getEntity('Account', $opportunity->get('accountId'));
            }

            $accountData = $account ? [
                'name' => $account->get('name'),
                'industry' => $account->get('industry'),
                'employees' => $account->get('employees'),
                'revenue' => $account->get('annualRevenue')
            ] : [];

            // Get historical data for similar opportunities
            $similarOpps = $this->entityManager->getRepository('Opportunity')
                ->where([
                    'stage' => ['Closed Won', 'Closed Lost'],
                    'amount>=' => ($oppData['amount'] ?? 0) * 0.5,
                    'amount<=' => ($oppData['amount'] ?? 0) * 2
                ])
                ->limit(0, 10)
                ->find();

            $historicalData = [];
            foreach ($similarOpps as $simOpp) {
                $historicalData[] = [
                    'amount' => $simOpp->get('amount'),
                    'stage' => $simOpp->get('stage'),
                    'probability' => $simOpp->get('probability'),
                    'outcome' => $simOpp->get('stage') === 'Closed Won' ? 'won' : 'lost'
                ];
            }

            $prompt = $this->buildOpportunityPredictionPrompt($oppData, $accountData, $historicalData);
            $response = $this->callGeminiApi($prompt);

            return $this->parseOpportunityPrediction($response);

        } catch (\Exception $e) {
            $this->log->error('Gemini AI Opportunity Prediction Error: ' . $e->getMessage());
            return [
                'win_probability' => 50,
                'confidence' => 0,
                'key_factors' => ['Analysis unavailable'],
                'recommendations' => ['Manual review required'],
                'risk_factors' => ['AI analysis failed']
            ];
        }
    }

    /**
     * Generate personalized email content
     */
    public function generatePersonalizedEmail($contactId, $purpose, $context = [])
    {
        try {
            $contact = $this->entityManager->getEntity('Contact', $contactId);
            if (!$contact) {
                throw new Error('Contact not found');
            }

            $contactData = [
                'name' => $contact->get('name'),
                'title' => $contact->get('title'),
                'company' => $contact->get('accountName'),
                'industry' => $contact->get('industry')
            ];

            $prompt = $this->buildEmailGenerationPrompt($contactData, $purpose, $context);
            $response = $this->callGeminiApi($prompt);

            return $this->parseEmailContent($response);

        } catch (\Exception $e) {
            $this->log->error('Gemini AI Email Generation Error: ' . $e->getMessage());
            return [
                'subject' => 'Follow-up',
                'body' => 'Hi ' . ($contact->get('name') ?? 'there') . ',\n\nI wanted to follow up with you.\n\nBest regards',
                'tone' => 'professional',
                'confidence' => 0
            ];
        }
    }

    private function buildLeadScoringPrompt($contactData, $interactionData)
    {
        return "You are an expert CRM analyst. Analyze this lead and provide a score from 0-100 based on their likelihood to convert.

Contact Information:
" . json_encode($contactData, JSON_PRETTY_PRINT) . "

Interaction History:
" . json_encode($interactionData, JSON_PRETTY_PRINT) . "

Please provide your analysis in this JSON format:
{
    \"score\": <number 0-100>,
    \"confidence\": <number 0-1>,
    \"factors\": [\"list of key factors that influenced the score\"],
    \"recommendations\": [\"specific actions to take with this lead\"],
    \"priority\": \"high|medium|low\"
}

Consider factors like:
- Company size and industry
- Job title and decision-making authority
- Engagement level and interaction frequency
- Lead source quality
- Completeness of contact information
- Market timing and business needs";
    }

    private function buildAccountInsightsPrompt($accountData, $relationshipData)
    {
        return "You are a strategic account manager. Analyze this account and provide comprehensive insights.

Account Information:
" . json_encode($accountData, JSON_PRETTY_PRINT) . "

Relationship Data:
" . json_encode($relationshipData, JSON_PRETTY_PRINT) . "

Please provide your analysis in this JSON format:
{
    \"health_score\": <number 0-100>,
    \"growth_potential\": \"high|medium|low\",
    \"risk_factors\": [\"potential risks or concerns\"],
    \"opportunities\": [\"growth and expansion opportunities\"],
    \"next_actions\": [\"recommended next steps\"],
    \"relationship_strength\": \"strong|moderate|weak\",
    \"competitive_threats\": [\"potential competitive risks\"]
}

Consider:
- Account size and growth trajectory
- Relationship depth and breadth
- Win/loss patterns
- Industry trends and market position
- Engagement levels and communication frequency";
    }

    private function buildOpportunityPredictionPrompt($oppData, $accountData, $historicalData)
    {
        return "You are a sales forecasting expert. Predict the outcome of this opportunity.

Opportunity Details:
" . json_encode($oppData, JSON_PRETTY_PRINT) . "

Account Context:
" . json_encode($accountData, JSON_PRETTY_PRINT) . "

Historical Similar Opportunities:
" . json_encode($historicalData, JSON_PRETTY_PRINT) . "

Please provide your prediction in this JSON format:
{
    \"win_probability\": <number 0-100>,
    \"confidence\": <number 0-1>,
    \"key_factors\": [\"factors that most influence the outcome\"],
    \"recommendations\": [\"actions to improve win probability\"],
    \"risk_factors\": [\"potential obstacles or concerns\"],
    \"timeline_prediction\": \"expected close timeframe\",
    \"deal_size_accuracy\": \"assessment of deal size realism\"
}

Consider:
- Deal stage and progression
- Account relationship strength
- Competitive landscape
- Budget and decision-making process
- Timeline and urgency
- Historical patterns from similar deals";
    }

    private function buildEmailGenerationPrompt($contactData, $purpose, $context)
    {
        return "You are a professional sales communication expert. Generate a personalized email.

Contact Information:
" . json_encode($contactData, JSON_PRETTY_PRINT) . "

Email Purpose: {$purpose}

Additional Context:
" . json_encode($context, JSON_PRETTY_PRINT) . "

Please generate an email in this JSON format:
{
    \"subject\": \"compelling subject line\",
    \"body\": \"personalized email body\",
    \"tone\": \"professional|friendly|formal\",
    \"call_to_action\": \"specific next step\",
    \"confidence\": <number 0-1>
}

Guidelines:
- Keep it concise and relevant
- Personalize based on contact's role and company
- Include a clear call-to-action
- Match the appropriate tone for the relationship stage
- Avoid overly sales-y language
- Focus on value proposition";
    }

    private function callGeminiApi($prompt)
    {
        if (!$this->geminiApiKey) {
            throw new Error('Gemini API key not configured');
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
                'temperature' => 0.3,
                'topK' => 40,
                'topP' => 0.95,
                'maxOutputTokens' => 1024
            ]
        ];

        $ch = curl_init();
        curl_setopt($ch, CURLOPT_URL, $this->geminiApiUrl . '?key=' . $this->geminiApiKey);
        curl_setopt($ch, CURLOPT_POST, true);
        curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($data));
        curl_setopt($ch, CURLOPT_HTTPHEADER, [
            'Content-Type: application/json'
        ]);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_TIMEOUT, 30);

        $response = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($httpCode !== 200) {
            throw new Error('Gemini API request failed with code: ' . $httpCode);
        }

        $decoded = json_decode($response, true);
        if (!$decoded || !isset($decoded['candidates'][0]['content']['parts'][0]['text'])) {
            throw new Error('Invalid Gemini API response format');
        }

        return $decoded['candidates'][0]['content']['parts'][0]['text'];
    }

    private function parseLeadScore($response)
    {
        try {
            $data = json_decode($response, true);
            if (!$data) {
                throw new Error('Invalid JSON response');
            }
            return $data;
        } catch (\Exception $e) {
            return [
                'score' => 50,
                'confidence' => 0,
                'factors' => ['Parse error'],
                'recommendations' => ['Manual review required']
            ];
        }
    }

    private function parseAccountInsights($response)
    {
        try {
            $data = json_decode($response, true);
            if (!$data) {
                throw new Error('Invalid JSON response');
            }
            return $data;
        } catch (\Exception $e) {
            return [
                'health_score' => 50,
                'growth_potential' => 'Medium',
                'risk_factors' => ['Parse error'],
                'opportunities' => ['Manual review required'],
                'next_actions' => ['Review analysis']
            ];
        }
    }

    private function parseOpportunityPrediction($response)
    {
        try {
            $data = json_decode($response, true);
            if (!$data) {
                throw new Error('Invalid JSON response');
            }
            return $data;
        } catch (\Exception $e) {
            return [
                'win_probability' => 50,
                'confidence' => 0,
                'key_factors' => ['Parse error'],
                'recommendations' => ['Manual review required'],
                'risk_factors' => ['Analysis failed']
            ];
        }
    }

    private function parseEmailContent($response)
    {
        try {
            $data = json_decode($response, true);
            if (!$data) {
                throw new Error('Invalid JSON response');
            }
            return $data;
        } catch (\Exception $e) {
            return [
                'subject' => 'Follow-up',
                'body' => 'Professional follow-up message',
                'tone' => 'professional',
                'confidence' => 0
            ];
        }
    }
}
