class APIKeyManager {
    constructor() {
        // Your API keys encoded with Base64 (safely obfuscated)
        this.encodedKeys = {
            // Gemini API Key - Original: AIzaSyCOkPmUYQXg7qVGN6hKiEOsCcWNKAkruBw
            gemini: 'QUl6YVN5Q09rUG1VWVFYZzdxVkdONmhLaUVPc0NjV05LQWtydUJ3',
            
            // Supabase credentials (Base64 encoded)
            supabase: {
                url: 'aHR0cHM6Ly9xcHp5ZHZ4eGNvdGtueXNrYm50di5zdXBhYmFzZS5jbw==',
                anonKey: 'ZXlKaGJHY2lPaUpJVXpJMU5pSXNJblI1Y0NJNklrcFhWQ0o5LmV5SnBjM01pT2lKemRYQmhZbUZ6WlNJc0luSmxaaUk2SW5Gd2VubGtkbmg0WTI5MGEyNTVjMnRpYm5SMklpd2ljbTlzWlNJNkltRnViMjRpTENKcFlYUWlPakUzTlRZNU5UUXdOVE1zSW1WNGNDSTZNakEzTWpVek1EQTFNMzAua1pZVUhVTUFXRm54QjNYLVpYMWt6LU16OThsSnVwNTctckUyU3Y3WjJZNA=='
            }
        };
    }

    getGeminiApiKey() {
        try {
            // Simple Base64 decode
            const decodedKey = Buffer.from(this.encodedKeys.gemini, 'base64').toString('utf8');
            
            // Validate the key format
            if (!this.validateGeminiApiKey(decodedKey)) {
                throw new Error('Invalid Gemini API key format');
            }
            
            return decodedKey;
        } catch (error) {
            console.error('Error retrieving Gemini API key:', error);
            return null;
        }
    }

    getSupabaseConfig() {
        try {
            if (!this.encodedKeys.supabase.url || !this.encodedKeys.supabase.anonKey) {
                throw new Error('Supabase credentials not configured');
            }

            // Decode Supabase credentials
            const url = Buffer.from(this.encodedKeys.supabase.url, 'base64').toString('utf8');
            const anonKey = Buffer.from(this.encodedKeys.supabase.anonKey, 'base64').toString('utf8');
            
            // Validate credentials format
            if (!this.validateSupabaseUrl(url)) {
                throw new Error('Invalid Supabase URL format');
            }
            
            if (!this.validateSupabaseKey(anonKey)) {
                throw new Error('Invalid Supabase anon key format');
            }
            
            return { url, anonKey };
        } catch (error) {
            console.error('Error retrieving Supabase config:', error);
            return null;
        }
    }

    // Validate API key formats
    validateGeminiApiKey(apiKey) {
        const geminiKeyPattern = /^AIza[0-9A-Za-z_-]{35}$/;
        return geminiKeyPattern.test(apiKey);
    }

    validateSupabaseUrl(url) {
        const supabaseUrlPattern = /^https:\/\/[a-z0-9]+\.supabase\.co$/;
        return supabaseUrlPattern.test(url);
    }

    validateSupabaseKey(key) {
        // Supabase anon keys are JWT tokens starting with 'eyJ'
        const supabaseKeyPattern = /^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
        return supabaseKeyPattern.test(key);
    }

    // Methods to safely update credentials
    updateGeminiApiKey(newApiKey) {
        if (!this.validateGeminiApiKey(newApiKey)) {
            throw new Error('Invalid Gemini API key format');
        }
        
        this.encodedKeys.gemini = Buffer.from(newApiKey).toString('base64');
        console.log('✅ Gemini API key updated successfully');
    }

    updateSupabaseConfig(url, anonKey) {
        if (!this.validateSupabaseUrl(url)) {
            throw new Error('Invalid Supabase URL format');
        }
        
        if (!this.validateSupabaseKey(anonKey)) {
            throw new Error('Invalid Supabase anon key format');
        }
        
        this.encodedKeys.supabase.url = Buffer.from(url).toString('base64');
        this.encodedKeys.supabase.anonKey = Buffer.from(anonKey).toString('base64');
        console.log('✅ Supabase credentials updated successfully');
    }

    // Test API key validity
    async testGeminiApiKey() {
        const apiKey = this.getGeminiApiKey();
        if (!apiKey) {
            return { valid: false, error: 'Could not retrieve API key' };
        }

        try {
            // Simple test to verify the key works
            const { GoogleGenerativeAI } = require('@google/generative-ai');
            const genAI = new GoogleGenerativeAI(apiKey);
            const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
            
            // Test with a simple prompt
            const result = await model.generateContent('Hello');
            
            return { 
                valid: true, 
                message: 'API key is valid and working',
                response: result.response.text().substring(0, 50) + '...'
            };
        } catch (error) {
            return { 
                valid: false, 
                error: error.message 
            };
        }
    }

    // Test Supabase connection
    async testSupabaseConnection() {
        const config = this.getSupabaseConfig();
        if (!config) {
            return { valid: false, error: 'Could not retrieve Supabase config' };
        }

        try {
            // Test Supabase connection
            const { createClient } = require('@supabase/supabase-js');
            const supabase = createClient(config.url, config.anonKey);
            
            // Simple test query to verify connection
            const { data, error } = await supabase.from('auth.users').select('count').limit(1);
            
            if (error && error.code !== 'PGRST116') { // PGRST116 is "relation does not exist" which is expected
                throw error;
            }
            
            return { 
                valid: true, 
                message: 'Supabase connection is working',
                url: config.url
            };
        } catch (error) {
            return { 
                valid: false, 
                error: error.message 
            };
        }
    }
}

module.exports = APIKeyManager;
