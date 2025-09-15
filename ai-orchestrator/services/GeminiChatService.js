const { GoogleGenerativeAI } = require('@google/generative-ai');
const axios = require('axios');

class GeminiChatService {
  constructor(apiKey) {
    this.genAI = new GoogleGenerativeAI(apiKey);
    this.model = this.genAI.getGenerativeModel({ model: 'gemini-pro' });
  }

  async analyzeChatData(chatData, context = {}) {
    try {
      const prompt = `
        Analyze the following chat conversation data and provide insights:
        ${JSON.stringify(chatData, null, 2)}
        
        Context: ${JSON.stringify(context, null, 2)}
        
        Please provide:
        1. Conversation sentiment analysis
        2. Customer satisfaction indicators
        3. Issue resolution effectiveness
        4. Agent performance insights
      `;

      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      
      return {
        success: true,
        insights: response.text(),
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      console.error('Gemini Chat analysis error:', error);
      return {
        success: false,
        error: error.message,
        fallback: 'Chat analysis temporarily unavailable'
      };
    }
  }

  async generateChatRecommendations(conversationData) {
    try {
      const prompt = `
        Based on this chat conversation data, generate actionable recommendations:
        ${JSON.stringify(conversationData, null, 2)}
        
        Focus on:
        - Response optimization strategies
        - Customer experience improvements
        - Agent training recommendations
        - Escalation prevention
      `;

      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      
      return {
        success: true,
        recommendations: response.text(),
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      console.error('Gemini Chat recommendations error:', error);
      return {
        success: false,
        error: error.message,
        fallback: []
      };
    }
  }
}

module.exports = GeminiChatService;
