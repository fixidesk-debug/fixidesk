const { GoogleGenerativeAI } = require('@google/generative-ai');
const axios = require('axios');

class GeminiMarketingService {
  constructor(apiKey) {
    this.genAI = new GoogleGenerativeAI(apiKey);
    this.model = this.genAI.getGenerativeModel({ model: 'gemini-pro' });
  }

  async analyzeMarketingData(marketingData, context = {}) {
    try {
      const prompt = `
        Analyze the following marketing data and provide insights:
        ${JSON.stringify(marketingData, null, 2)}
        
        Context: ${JSON.stringify(context, null, 2)}
        
        Please provide:
        1. Campaign performance analysis
        2. Audience engagement insights
        3. Conversion optimization recommendations
        4. Content strategy suggestions
      `;

      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      
      return {
        success: true,
        insights: response.text(),
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      console.error('Gemini Marketing analysis error:', error);
      return {
        success: false,
        error: error.message,
        fallback: 'Marketing analysis temporarily unavailable'
      };
    }
  }

  async generateMarketingRecommendations(campaignData) {
    try {
      const prompt = `
        Based on this marketing campaign data, generate actionable recommendations:
        ${JSON.stringify(campaignData, null, 2)}
        
        Focus on:
        - Campaign optimization strategies
        - Audience targeting improvements
        - Content personalization
        - ROI enhancement
      `;

      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      
      return {
        success: true,
        recommendations: response.text(),
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      console.error('Gemini Marketing recommendations error:', error);
      return {
        success: false,
        error: error.message,
        fallback: []
      };
    }
  }
}

module.exports = GeminiMarketingService;
