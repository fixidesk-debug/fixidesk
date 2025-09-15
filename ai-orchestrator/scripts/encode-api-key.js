const SecurityManager = require('../config/security');

// Your API key
const apiKey = 'AIzaSyCOkPmUYQXg7qVGN6hKiEOsCcWNKAkruBw';

const security = new SecurityManager();

// Encode the API key
const encodedKey = security.encodeApiKey(apiKey);
console.log('Encoded API Key:', encodedKey);

// Test decoding
const decodedKey = security.decodeApiKey(encodedKey);
console.log('Decoded API Key:', decodedKey);
console.log('Keys match:', apiKey === decodedKey);

// Validate format
console.log('Valid format:', security.validateGeminiApiKey(decodedKey));
