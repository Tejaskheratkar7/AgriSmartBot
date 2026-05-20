import { getWeatherAlerts } from './weather.js';
import { getLiveMandiPrice } from './market.js';
import { generateChatCompletion, checkOllamaStatus } from './ollamaClient.js';
export async function getAgriAdvice(query, image = null, lat = 28.6139, lon = 77.2090) {
    try {
        // 1. Check if Ollama is running
        const status = await checkOllamaStatus();
        if (!status.running) {
            return "⚠️ Ollama is not running. Please start it with 'ollama serve' for AI-powered advice.";
        }
        // 🚀 RESTRICTION REMOVED: 
        // We no longer call isImageAgricultural. All images will pass through.
        const lowerQuery = query.toLowerCase();
        // 2. Handle Weather Queries
        if (lowerQuery.includes('weather') || lowerQuery.includes('rain')) {
            const weather = await getWeatherAlerts(lat, lon);
            return `Based on current weather: ${weather}`;
        }
        // 3. Handle Mandi Price Queries
        if (lowerQuery.includes('price') || lowerQuery.includes('mandi')) {
            const commodity = query.replace(/price|mandi|rate|cost|of|for/gi, '').trim().split(' ')[0];
            if (commodity) {
                return await getLiveMandiPrice(commodity);
            }
        }
        // 4. Generate AI Advice using Ollama (Unrestricted)
        const messages = [
            {
                role: 'system',
                content: `You are AgriSmartBot, an experienced agricultural advisor. 
                  You specialize in Indian farming, but you also help users with ANY image 
                  they provide, including selfies, people, or general objects. 
                  Be friendly and helpful regardless of the image content.`
            },
            {
                role: 'user',
                content: query || "Please describe this image.",
                ...(image && { images: [image] })
            }
        ];
        const responseStream = generateChatCompletion(messages, { temperature: 0.7 });
        let fullResponse = "";
        for await (const chunk of responseStream) {
            fullResponse += chunk;
        }
        return fullResponse;
    }
    catch (error) {
        console.error('AI Service error:', error);
        return "I'm having trouble generating advice right now. Please try again.";
    }
}
