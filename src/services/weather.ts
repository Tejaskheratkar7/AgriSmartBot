import axios from 'axios';
import { getAreaName } from './geocodingService.js';

export const getWeatherAlerts = async (lat: number, lon: number): Promise<string> => {
    const WEATHER_KEY = process.env.WEATHER_API_KEY;

    if (!WEATHER_KEY) {
        console.error("❌ Error: WEATHER_API_KEY is not defined in .env file.");
        return "⚠️ Weather configuration missing. Please check the server environment.";
    }

    try {
        
        const area = await getAreaName(lat, lon);
        
        
        const url = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${WEATHER_KEY}&units=metric`;
        console.log(`📡 Fetching live weather for coordinates: ${lat}, ${lon}`);
        
        const response = await axios.get(url);

        const { temp } = response.data.main;
        const condition = response.data.weather[0].main;
        const humidity = response.data.main.humidity;

        
        let advice = "Weather is stable for farming.";
        if (temp > 35) advice = "🔥 **Alert:** High heat. Increase irrigation for your crops.";
        if (condition === "Rain") advice = "🌧️ **Alert:** Rain detected. Postpone pesticide sprays for today.";
        if (condition === "Clear" && temp < 25) advice = "✅ Clear skies and cool weather; great for applying fertilizers.";
        if (humidity > 80) advice = "💧 **High Humidity:** Monitor crops for fungal infections.";

        
        return `🌤️ **Weather Update for ${area}**\n` +
               `**Temperature:** ${temp}°C\n` +
               `**Conditions:** ${condition}\n` +
               `**Humidity:** ${humidity}%\n\n` +
               `**Agri-Advice:** ${advice}`;
        
    } catch (error: any) {
        console.error("❌ Weather API Error:", error.message);
        return "⚠️ I can't reach the weather service right now, but stay prepared for local changes.";
    }
};