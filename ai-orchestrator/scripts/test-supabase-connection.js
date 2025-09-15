const APIKeyManager = require('../config/apiKeys');

async function testConnection() {
    console.log('🔍 Testing Supabase connection...');
    
    try {
        const apiKeyManager = new APIKeyManager();
        await apiKeyManager.testSupabaseConnection();
        console.log('✅ Supabase connection test completed successfully!');
    } catch (error) {
        console.error('❌ Supabase connection test failed:', error.message);
        process.exit(1);
    }
}

testConnection();
