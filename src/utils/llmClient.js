/**
 * LLM Client - Supports OpenAI, Google Gemini, and Ollama (local)
 */

import OpenAI from 'openai';
import { GoogleGenerativeAI } from '@google/generative-ai';
import config from '../config/index.js';

let openaiInstance = null;
let geminiInstance = null;

// OpenAI Client
function getOpenAIClient() {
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

// Gemini Client
function getGeminiClient() {
  if (!geminiInstance) {
    if (!config.gemini.apiKey) {
      throw new Error('Gemini API key is not configured. Please set GEMINI_API_KEY in your .env file.');
    }
    geminiInstance = new GoogleGenerativeAI(config.gemini.apiKey);
  }
  return geminiInstance;
}

// Generate completion using OpenAI
async function generateOpenAICompletion(systemPrompt, userPrompt, options = {}) {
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

// Generate completion using Gemini
async function generateGeminiCompletion(systemPrompt, userPrompt, options = {}) {
  const client = getGeminiClient();
  const model = client.getGenerativeModel({ 
    model: options.model || config.gemini.model,
  });

  // Combine system prompt and user prompt for Gemini
  const fullPrompt = `${systemPrompt}\n\n---\n\nUser Request:\n${userPrompt}`;

  const result = await model.generateContent({
    contents: [{ role: 'user', parts: [{ text: fullPrompt }] }],
    generationConfig: {
      temperature: options.temperature || 0.3,
      maxOutputTokens: options.maxTokens || 4096,
    },
  });

  const response = await result.response;
  return response.text();
}

// Generate completion using Ollama (local)
async function generateOllamaCompletion(systemPrompt, userPrompt, options = {}) {
  const baseUrl = config.ollama.baseUrl;
  const model = options.model || config.ollama.model;

  const response = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      stream: false,
      options: {
        temperature: options.temperature || 0.3,
        num_predict: options.maxTokens || 4096,
      },
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    if (response.status === 404 || errorText.includes('model')) {
      throw new Error(`Ollama model '${model}' not found. Run: ollama pull ${model}`);
    }
    if (errorText.includes('connection refused') || errorText.includes('ECONNREFUSED')) {
      throw new Error('Ollama server not running. Start it with: ollama serve');
    }
    throw new Error(`Ollama error: ${errorText}`);
  }

  const data = await response.json();
  return data.message?.content || '';
}

// Retry logic for LLM calls
async function retryWithBackoff(fn, maxRetries = 3, baseDelay = 1000) {
  let lastError;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      
      // Don't retry on certain errors
      if (error.message?.includes('API key') || 
          error.message?.includes('not found') ||
          error.message?.includes('not running')) {
        throw error;
      }
      
      // If last attempt, throw the error
      if (attempt === maxRetries) {
        break;
      }
      
      // Exponential backoff: 1s, 2s, 4s
      const delay = baseDelay * Math.pow(2, attempt - 1);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  
  throw lastError;
}

// Main function - routes to appropriate provider
export async function generateCompletion(systemPrompt, userPrompt, options = {}) {
  const provider = options.provider || config.llmProvider;
  const maxRetries = options.maxRetries ?? 3;

  const generate = async () => {
    if (provider === 'ollama') {
      return await generateOllamaCompletion(systemPrompt, userPrompt, options);
    } else if (provider === 'gemini') {
      return await generateGeminiCompletion(systemPrompt, userPrompt, options);
    } else {
      return await generateOpenAICompletion(systemPrompt, userPrompt, options);
    }
  };

  try {
    return await retryWithBackoff(generate, maxRetries);
  } catch (error) {
    // Add helpful context to common errors
    if (error.cause?.code === 'ECONNREFUSED' || error.message?.includes('connection refused')) {
      throw new Error('Ollama server not running. Start it with: ollama serve');
    }
    if (error.message?.includes('API key')) {
      throw new Error(`${provider} API key is missing or invalid. Check your .env file.`);
    }
    throw error;
  }
}

export function getCurrentProvider() {
  return config.llmProvider;
}

export default {
  generateCompletion,
  getCurrentProvider,
  getOpenAIClient,
  getGeminiClient,
};
