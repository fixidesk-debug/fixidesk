const APIKeyManager = require('./apiKeys');

class ConfigManager {
    constructor() {
        this.apiKeyManager = new APIKeyManager();
        this.environment = process.env.NODE_ENV || 'development';
        
        // Configuration settings
        this.config = {
            ai: {
                gemini: {
                    model: 'gemini-pro',
                    temperature: 0.7,
                    maxTokens: 2048,
                    timeout: 30000
                }
            },
            orchestrator: {
                maxConcurrentDecisions: 100,
                decisionTimeout: 5000,
                batchSize: 10,
                retryAttempts: 3
            },
            channels: {
                chat: { enabled: true, timeout: 5000 },
                voice: { enabled: true, timeout: 10000 },
                email: { enabled: true, timeout: 30000 },
                sms: { enabled: true, timeout: 15000 },
                social: { enabled: true, timeout: 20000 },
                in_app: { enabled: true, timeout: 2000 }
            },
            monitoring: {
                healthCheckInterval: 30000,
                metricsUpdateInterval: 60000,
                cleanupInterval: 3600000
            }
        };
    }

    getGeminiApiKey() {
        return this.apiKeyManager.getGeminiApiKey();
    }

    getConfig(section = null) {
        if (section) {
            return this.config[section] || {};
        }
        return this.config;
    }

    async validateConfiguration() {
        const validation = {
            valid: true,
            errors: [],
            warnings: []
        };

        // Test Gemini API key
        const apiTest = await this.apiKeyManager.testGeminiApiKey();
        if (!apiTest.valid) {
            validation.valid = false;
            validation.errors.push(`Gemini API key validation failed: ${apiTest.error}`);
        } else {
            validation.warnings.push('Gemini API key is valid and working');
        }

        return validation;
    }
}

module.exports = ConfigManager;
