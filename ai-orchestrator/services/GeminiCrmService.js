const { GoogleGenerativeAI } = require('@google/generative-ai');
const axios = require('axios');

class GeminiCrmService {
  constructor(apiKey) {
    this.genAI = new GoogleGenerativeAI(apiKey);
    this.model = this.genAI.getGenerativeModel({ model: 'gemini-pro' });
  }

  async analyzeCrmData(crmData, context = {}) {
    try {
      const prompt = `
        Analyze the following CRM data and provide insights:
        ${JSON.stringify(crmData, null, 2)}
        
        Context: ${JSON.stringify(context, null, 2)}
        
        Please provide:
        1. Key insights about customer behavior
        2. Recommendations for engagement
        3. Risk assessment
        4. Next best actions
      `;

      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      
      return {
        success: true,
        insights: response.text(),
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      console.error('Gemini CRM analysis error:', error);
      return {
        success: false,
        error: error.message,
        fallback: 'CRM analysis temporarily unavailable'
      };
    }
  }

  async generateCrmRecommendations(customerData) {
    try {
      const prompt = `
        Based on this customer data, generate actionable CRM recommendations:
        ${JSON.stringify(customerData, null, 2)}
        
        Focus on:
        - Customer retention strategies
        - Upselling opportunities
        - Communication preferences
        - Risk mitigation
      `;

      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      
      return {
        success: true,
        recommendations: response.text(),
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      console.error('Gemini CRM recommendations error:', error);
      return {
        success: false,
        error: error.message,
        fallback: []
      };
    }
  }
}

module.exports = GeminiCrmService;
