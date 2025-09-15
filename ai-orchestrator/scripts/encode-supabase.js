const APIKeyManager = require('../config/apiKeys');

console.log('🔐 Supabase Credential Encoder');
console.log('Please provide your Supabase credentials:\n');

// This script will help you encode your Supabase credentials
// Replace these with your actual Supabase credentials
const SUPABASE_URL = "https://qpzydvxxcotknyskbntv.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFwenlkdnh4Y290a255c2tibnR2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTY5NTQwNTMsImV4cCI6MjA3MjUzMDA1M30.kZYUHUMAWFnxB3X-ZX1kz-Mz98lJup57-rE2Sv7Z2Y4"; 

function encodeSupabaseCredentials(url, anonKey) {
    const apiKeyManager = new APIKeyManager();
    
    try {
        // Validate credentials
        if (!apiKeyManager.validateSupabaseUrl(url)) {
            console.log('❌ Invalid Supabase URL format');
            console.log('Expected format: https://your-project.supabase.co');
            return;
        }
        
        if (!apiKeyManager.validateSupabaseKey(anonKey)) {
            console.log('❌ Invalid Supabase anon key format');
            console.log('Expected format: JWT token starting with "eyJ"');
            return;
        }
        
        // Encode credentials
        const encodedUrl = Buffer.from(url).toString('base64');
        const encodedKey = Buffer.from(anonKey).toString('base64');
        
        console.log('✅ Supabase credentials encoded successfully!\n');
        console.log('Encoded URL:', encodedUrl);
        console.log('Encoded Anon Key:', encodedKey);
        
        console.log('\n📋 Copy these values to your apiKeys.js file:');
        console.log(`supabase: {`);
        console.log(`    url: '${encodedUrl}',`);
        console.log(`    anonKey: '${encodedKey}'`);
        console.log(`}`);
        
        // Test decoding
        const decodedUrl = Buffer.from(encodedUrl, 'base64').toString('utf8');
        const decodedKey = Buffer.from(encodedKey, 'base64').toString('utf8');
        
        console.log('\n🔍 Verification:');
        console.log('URL matches:', url === decodedUrl);
        console.log('Key matches:', anonKey === decodedKey);
        
    } catch (error) {
        console.error('❌ Error encoding credentials:', error.message);
    }
}

// Instructions for the user
console.log('📝 Instructions:');
console.log('1. Replace SUPABASE_URL with your actual Supabase project URL');
console.log('2. Replace SUPABASE_ANON_KEY with your actual Supabase anon key');
console.log('3. Run this script again to encode your credentials');
console.log('\nExample:');
console.log('const SUPABASE_URL = "https://your-project.supabase.co";');
console.log('const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...";');

// Only encode if actual credentials are provided
if (SUPABASE_URL !== 'YOUR_SUPABASE_URL_HERE' && SUPABASE_ANON_KEY !== 'YOUR_SUPABASE_ANON_KEY_HERE') {
    console.log('\n🔄 Encoding your credentials...\n');
    encodeSupabaseCredentials(SUPABASE_URL, SUPABASE_ANON_KEY);
} else {
    console.log('\n⚠️  Please update the credentials in this script and run again.');
}
