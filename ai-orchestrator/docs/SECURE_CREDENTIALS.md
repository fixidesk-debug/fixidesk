# Secure Credential Management

This document outlines the secure management of API keys and credentials in the FixiDesk AI Orchestrator.

## Overview

All sensitive credentials (API keys, database URLs, etc.) are stored in an encoded format in the `apiKeys.js` file. This provides a basic level of obfuscation to prevent accidental exposure.

## Stored Credentials

1. **Gemini AI API Key**
   - Encoded using Base64
   - Validated against pattern: `^AIza[0-9A-Za-z_-]{35}$`

2. **Supabase Credentials**
   - URL: Base64 encoded
   - Anon Key: Base64 encoded
   - Validated against expected formats

## Adding or Updating Credentials

### For Gemini AI Key:

1. Run the encoding script:
   ```bash
   node scripts/encode-api-key.js
   ```
2. Follow the prompts to enter and encode your API key
3. The script will output the encoded key to copy into `apiKeys.js`

### For Supabase Credentials:

1. Edit `scripts/encode-supabase.js` and add your credentials
2. Run the encoding script:
   ```bash
   node scripts/encode-supabase.js
   ```
3. Copy the encoded values into `apiKeys.js`

## Security Notes

- Never commit unencoded credentials to version control
- The current implementation uses Base64 encoding which is not secure against determined attackers
- For production, consider using environment variables or a secret management service
- Rotate API keys and credentials regularly
- Restrict API key permissions to only what's necessary

## Testing Connections

To verify that your credentials are working:

```bash
# Test Gemini AI connection
node scripts/test-api-key.js

# Test Supabase connection
node scripts/test-supabase-connection.js
```
