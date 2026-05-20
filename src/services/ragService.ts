import { Document } from '@langchain/core/documents';
import { getWeatherAlerts } from './weather.js';
import { getLiveMandiPrice } from './market.js';
import { agriculturalKnowledge } from '../data/agriculturalData.js';
import { 
    generateEmbedding, 
    generateChatCompletion, 
    checkOllamaStatus, 
    isImageAgricultural 
} from './ollamaClient.js';
import { isAgriQuery } from '../utils/validator.js'; 

class OllamaVectorStore {
    private docs: Document[] = [];
    private embeddings: number[][] = [];

    async addDocuments(documents: Document[]) {
        this.docs = documents;
        for (let doc of documents) {
            const emb = await generateEmbedding(doc.pageContent);
            this.embeddings.push(emb);
        }
    }

    async similaritySearch(query: string, k: number = 3): Promise<Document[]> {
        if (this.embeddings.length === 0) return [];
        const qEmb = await generateEmbedding(query);
        
        return this.embeddings
            .map((emb, i) => ({ idx: i, sim: this.cosine(qEmb, emb) }))
            .sort((a, b) => b.sim - a.sim)
            .slice(0, k)
            .map(item => this.docs[item.idx]);
    }

    private cosine(a: number[], b: number[]): number {
        const dotProduct = a.reduce((s, v, i) => s + v * b[i], 0);
        const magnitudeA = Math.sqrt(a.reduce((s, v) => s + v * v, 0));
        const magnitudeB = Math.sqrt(b.reduce((s, v) => s + v * v, 0));
        return dotProduct / (magnitudeA * magnitudeB);
    }
}

let vectorStore: OllamaVectorStore = new OllamaVectorStore();

export async function initializeRAG() {
    const status = await checkOllamaStatus();
    if (!status.running) {
        console.error("Ollama is not running. RAG initialization failed.");
        return;
    }
    const documents = agriculturalKnowledge.map(item => new Document({
        pageContent: item.text,
        metadata: { source: item.source }
    }));
    await vectorStore.addDocuments(documents);
    console.log("RAG System Initialized with", documents.length, "knowledge points.");
}

async function detectIntentAndEntity(query: string): Promise<{intent: string, entity: string}> {
    const prompt = `
    Analyze this query: "${query}"
    1. Classify into ONE tag: [WEATHER], [MARKET], [ADVICE].
    2. Identify the crop/commodity (e.g., "Wheat", "Paddy"). 
    Return ONLY in this format: TAG | ENTITY
    Example: [MARKET] | Wheat
    `;

    const stream = generateChatCompletion([{ role: 'user', content: prompt }], { temperature: 0 });
    let result = "";
    for await (const chunk of stream) { result += chunk; }
    
    const [intent, entity] = result.split('|').map(s => s.trim());
    return { intent: intent || "[ADVICE]", entity: entity || "" };
}

interface QueryOptions {
    location?: { lat?: number, lon?: number };
    image?: string | null;
    context?: string;
}

export async function* handleQuery(query: string, options: QueryOptions) {
    const { location, image, context: weatherContext } = options;

    // 1. VISION FLOW (Unrestricted)
    if (image) {
        console.log("📸 Image received. Processing with Vision Model...");
        try {
            // We removed the isImageAgricultural check to allow ALL images (selfies, etc.)

            const visionStream = generateChatCompletion([
                { 
                    role: 'system', 
                    // Updated the system prompt to be a general assistant that excels in agriculture
                    content: `You are AgriSmartBot, a helpful AI assistant. 
                    While you are an expert in agriculture, you are also happy to help the user with any image they provide (including selfies, objects, or landscapes).
                    Current Context: ${weatherContext || 'Weather data unavailable'}.
                    If the image is agricultural, provide expert advice. If it is not, simply describe the image and assist the user friendly way.` 
                },
                { 
                    role: 'user', 
                    content: query || "Please analyze this image and chat with me about it.",
                    images: [image] 
                }
            ]);

            for await (const chunk of visionStream) { 
                yield chunk; 
            }
            return; 
        } catch (e) {
            console.error("Vision Error:", e);
            yield "I had trouble processing the image. Please try again.";
            return;
        }
    }

    // 2. GATEKEEPER & VALIDATION
    const lowerQuery = query.toLowerCase();
    const offTopicKeywords = ['flight', 'hotel', 'movie', 'song', 'book a', 'order a', 'ticket', 'travel'];
    const isHardOffTopic = offTopicKeywords.some(k => lowerQuery.includes(k));

    if (isHardOffTopic) {
        yield "I am sorry, but I am specifically developed for agricultural queries only. I cannot assist with travel or bookings. How can I help with your crops or farm today?";
        return;
    }

    if (!query || !isAgriQuery(query)) {
        yield "I am your AgriSmart Assistant. 🌾 I specialize in farming advice, weather, and market prices. How can I help your farm today?";
        return;
    }

    // 3. INTENT DETECTION
    const { intent, entity } = await detectIntentAndEntity(query);

    // 4. WEATHER BRANCH
    if (intent.includes('[WEATHER]')) {
        if (location?.lat && location?.lon) {
            yield await getWeatherAlerts(location.lat, location.lon);
        } else {
            yield "I'd love to give you a forecast! Please share your location so I can check the weather for your area.";
        }
        return;
    }
    
    // 5. MARKET BRANCH
    if (intent.includes('[MARKET]')) {
        let commodity = entity || query.replace(/price|mandi|rate|cost|of|for|the/gi, '').trim().split(' ')[0];
        if (commodity && commodity.toLowerCase() !== "none") {
            const formattedCommodity = commodity.charAt(0).toUpperCase() + commodity.slice(1).toLowerCase();
            yield await getLiveMandiPrice(formattedCommodity);
        } else {
            yield "Which crop's price would you like to know? Try asking 'Wheat mandi rate'.";
        }
        return;
    }
    
    // 6. RAG ADVICE BRANCH
    try {
        const docs = await vectorStore.similaritySearch(query, 3);
        const ragContext = docs.length > 0 
            ? docs.map(d => d.pageContent).join('\n\n')
            : "General agricultural knowledge base.";

        const uniqueSources = [...new Set(docs.map(d => d.metadata.source))];
        const sourceLabel = uniqueSources.length > 0 
            ? `\n\n📚 **Verified Sources:** ${uniqueSources.join(', ')}` 
            : "";

        const systemPrompt = `
        You are an expert Agricultural Extension Officer. 
        Answer the farmer's question using the provided KNOWLEDGE and WEATHER context.

        ### RESPONSE RULE:
        1. **Overview**: A brief explanation.
        2. **Pre-Requisites**: Soil type, tools, etc.
        3. **Actionable Steps**: Numbered list with bolded verbs.
        4. **Maintenance/Tip**: One tip for success.
        5. **Weather Alignment**: Mention how current conditions (${weatherContext || 'Stable'}) affect this.

        KNOWLEDGE CONTEXT: ${ragContext}
        WEATHER CONTEXT: ${weatherContext || 'Current location weather unavailable'}
        `;

        const stream = generateChatCompletion([
            { role: 'system', content: systemPrompt },
            { role: 'user', content: query }
        ], { temperature: 0.6 }); 

        for await (const chunk of stream) { yield chunk; }
        if (sourceLabel) yield sourceLabel; 

    } catch (e) {
        console.error("RAG Error:", e);
        yield "I encountered an error accessing my knowledge base. Please try again.";
    }
}