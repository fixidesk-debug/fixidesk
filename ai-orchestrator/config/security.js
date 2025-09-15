const crypto = require('crypto');

class SecurityManager {
    constructor() {
        // Generate a unique encryption key for this installation
        this.encryptionKey = this.generateEncryptionKey();
        this.algorithm = 'aes-256-gcm';
    }

    generateEncryptionKey() {
        // Use system-specific data to generate a consistent key
        const systemData = process.platform + process.arch + __dirname;
        return crypto.createHash('sha256').update(systemData).digest();
    }

    encryptApiKey(apiKey) {
        try {
            const iv = crypto.randomBytes(16);
            const cipher = crypto.createCipher(this.algorithm, this.encryptionKey);
            
            let encrypted = cipher.update(apiKey, 'utf8', 'hex');
            encrypted += cipher.final('hex');
            
            const authTag = cipher.getAuthTag();
            
            return {
                encrypted: encrypted,
                iv: iv.toString('hex'),
                authTag: authTag.toString('hex')
            };
        } catch (error) {
            console.error('Error encrypting API key:', error);
            return null;
        }
    }

    decryptApiKey(encryptedData) {
        try {
            const decipher = crypto.createDecipher(this.algorithm, this.encryptionKey);
            decipher.setAuthTag(Buffer.from(encryptedData.authTag, 'hex'));
            
            let decrypted = decipher.update(encryptedData.encrypted, 'hex', 'utf8');
            decrypted += decipher.final('utf8');
            
            return decrypted;
        } catch (error) {
            console.error('Error decrypting API key:', error);
            return null;
        }
    }

    // Encode API key with Base64 and simple obfuscation
    encodeApiKey(apiKey) {
        // Simple encoding with Base64 and character shifting
        const base64 = Buffer.from(apiKey).toString('base64');
        const shifted = base64.split('').map(char => 
            String.fromCharCode(char.charCodeAt(0) + 5)
        ).join('');
        return shifted;
    }

    decodeApiKey(encodedKey) {
        // Reverse the encoding process
        const unshifted = encodedKey.split('').map(char => 
            String.fromCharCode(char.charCodeAt(0) - 5)
        ).join('');
        return Buffer.from(unshifted, 'base64').toString('utf8');
    }

    // Validate API key format
    validateGeminiApiKey(apiKey) {
        const geminiKeyPattern = /^AIza[0-9A-Za-z_-]{35}$/;
        return geminiKeyPattern.test(apiKey);
    }
}

module.exports = SecurityManager;
