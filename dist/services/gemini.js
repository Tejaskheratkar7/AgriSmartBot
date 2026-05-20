import { GoogleGenerativeAI } from "@google/generative-ai";
// Simple delay helper
const sleep = (ms) => new Promise(res => setTimeout(res, ms));
export const getGeminiAdvice = async (userQuery, lat, lon, contextData) => {
    const maxRetries = 3;
    let delay = 2000; // Start with 2 seconds
    for (let i = 0; i < maxRetries; i++) {
        try {
            const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");
            const model = genAI.getGenerativeModel({
                model: "gemini-2.0-flash",
                systemInstruction: "You are AgriSmart, an expert Indian Agriculture Assistant."
            });
            const result = await model.generateContent(userQuery);
            return result.response.text();
        }
        catch (error) {
            if (error.status === 429 && i < maxRetries - 1) {
                console.log(`⚠️ Quota hit. Retrying in ${delay / 1000}s... (Attempt ${i + 1})`);
                await sleep(delay);
                delay *= 2; // Double the wait time for the next try
                continue;
            }
            console.error("❌ Gemini Error:", error.message);
            return "I'm a bit overwhelmed with questions right now. Please try again in a minute!";
        }
    }
};
