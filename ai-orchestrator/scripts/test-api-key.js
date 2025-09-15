const ConfigManager = require('../config/config');

async function testApiKey() {
    console.log('🔑 Testing Gemini API Key Configuration...\n');
    
    try {
        const configManager = new ConfigManager();
        
        // Validate configuration
        console.log('📋 Validating configuration...');
        const validation = await configManager.validateConfiguration();
        
        if (validation.valid) {
            console.log('✅ Configuration is valid!');
            
            if (validation.warnings.length > 0) {
                console.log('\n📢 Status:');
                validation.warnings.forEach(warning => {
                    console.log(`   ✓ ${warning}`);
                });
            }
        } else {
            console.log('❌ Configuration validation failed!');
            validation.errors.forEach(error => {
                console.log(`   ✗ ${error}`);
            });
        }
        
        // Test API key retrieval
        console.log('\n🔐 Testing API key retrieval...');
        const apiKey = configManager.getGeminiApiKey();
        
        if (apiKey) {
            console.log('✅ API key retrieved successfully');
            console.log(`   Key format: ${apiKey.substring(0, 8)}...${apiKey.substring(apiKey.length - 4)}`);
        } else {
            console.log('❌ Failed to retrieve API key');
        }
        
    } catch (error) {
        console.error('❌ Error testing API key:', error.message);
    }
}

// Run the test
testApiKey();
