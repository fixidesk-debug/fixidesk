const crypto = require('crypto');

class EnvironmentEncryption {
  constructor() {
    // Use a master key from environment or generate one for development
    this.masterKey = process.env.MASTER_ENCRYPTION_KEY || this.generateMasterKey();
    this.algorithm = 'aes-256-gcm';
    this.keyLength = 32;
    this.ivLength = 16;
    this.tagLength = 16;
  }

  generateMasterKey() {
    // Generate a secure master key for encryption
    return crypto.randomBytes(32).toString('base64');
  }

  encrypt(text) {
    try {
      const iv = crypto.randomBytes(this.ivLength);
      const key = Buffer.from(this.masterKey, 'base64');
      
      const cipher = crypto.createCipher(this.algorithm, key, iv);
      
      let encrypted = cipher.update(text, 'utf8', 'hex');
      encrypted += cipher.final('hex');
      
      const tag = cipher.getAuthTag();
      
      // Combine iv, tag, and encrypted data
      const result = {
        iv: iv.toString('hex'),
        tag: tag.toString('hex'),
        encrypted: encrypted
      };
      
      return Buffer.from(JSON.stringify(result)).toString('base64');
    } catch (error) {
      console.error('Encryption error:', error);
      return text; // Return original text if encryption fails
    }
  }

  decrypt(encryptedData) {
    try {
      const data = JSON.parse(Buffer.from(encryptedData, 'base64').toString('utf8'));
      const key = Buffer.from(this.masterKey, 'base64');
      
      const decipher = crypto.createDecipher(this.algorithm, key, Buffer.from(data.iv, 'hex'));
      decipher.setAuthTag(Buffer.from(data.tag, 'hex'));
      
      let decrypted = decipher.update(data.encrypted, 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      
      return decrypted;
    } catch (error) {
      console.error('Decryption error:', error);
      return encryptedData; // Return original data if decryption fails
    }
  }

  // Secure environment variable loader
  getSecureEnvVar(key, encrypted = false) {
    const value = process.env[key];
    if (!value) return null;
    
    if (encrypted && value.startsWith('ENC:')) {
      return this.decrypt(value.substring(4));
    }
    
    return value;
  }

  // Encrypt sensitive environment variables
  encryptEnvVars() {
    const sensitiveKeys = [
      'SUPABASE_SERVICE_ROLE_KEY',
      'JWT_SECRET',
      'POSTGRES_PASSWORD',
      'REDIS_PASSWORD',
      'OPENAI_API_KEY',
      'GEMINI_API_KEY',
      'TWILIO_AUTH_TOKEN',
      'TWILIO_ACCOUNT_SID'
    ];

    const encrypted = {};
    
    sensitiveKeys.forEach(key => {
      const value = process.env[key];
      if (value) {
        encrypted[key] = 'ENC:' + this.encrypt(value);
      }
    });

    return encrypted;
  }

  // Validate JWT secret strength
  validateJWTSecret(secret) {
    if (!secret) return { valid: false, message: 'JWT secret is required' };
    if (secret.length < 32) return { valid: false, message: 'JWT secret must be at least 32 characters' };
    
    // Check for entropy (basic check)
    const uniqueChars = new Set(secret).size;
    if (uniqueChars < 10) return { valid: false, message: 'JWT secret lacks sufficient entropy' };
    
    return { valid: true, message: 'JWT secret is strong' };
  }

  // Generate secure JWT secret
  generateJWTSecret() {
    return crypto.randomBytes(64).toString('base64');
  }
}

// Export singleton instance
module.exports = new EnvironmentEncryption();
