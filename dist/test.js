import dotenv from 'dotenv';
import { getWeatherAlerts } from './services/weather.js';
import { getLiveMandiPrice } from './services/market.js';
import { initializeRAG, handleQuery } from './services/ragService.js';
dotenv.config();
async function test() {
    try {
        console.log("🔧 Initializing RAG...");
        await initializeRAG();
        console.log("\n🌤️ Testing Weather...");
        const weather = await getWeatherAlerts(28.6139, 77.2090);
        console.log(weather);
        console.log("\n💰 Testing Market Price...");
        const price = await getLiveMandiPrice("Wheat");
        console.log(price);
        console.log("\n🤖 Testing RAG Query...");
        const response = await handleQuery("What is the best time to sow wheat?");
        console.log(response);
    }
    catch (error) {
        console.error("❌ Test failed:", error);
    }
}
test();
