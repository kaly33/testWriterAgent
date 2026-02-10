import OpenAI from 'openai';
import config from '../config/index.js';

let openaiInstance = null;

export function getOpenAIClient() {
  if (!openaiInstance) {
    if (!config.openai.apiKey) {
      throw new Error('OpenAI API key is not configured. Please set OPENAI_API_KEY in your .env file.');
    }
    openaiInstance = new OpenAI({
      apiKey: config.openai.apiKey,
    });
  }
  return openaiInstance;
}

export async function generateCompletion(systemPrompt, userPrompt, options = {}) {
  const client = getOpenAIClient();
  
  const response = await client.chat.completions.create({
    model: options.model || config.openai.model,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    temperature: options.temperature || 0.3,
    max_tokens: options.maxTokens || 4096,
  });

  return response.choices[0].message.content;
}

export default {
  getOpenAIClient,
  generateCompletion,
};

