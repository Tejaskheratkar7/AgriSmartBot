import 'dotenv/config';
import express from 'express';
import { initializeRAG, handleQuery } from './services/ragService.js';
import { getWeatherAlerts } from './services/weather.js';
import path from 'path';
import { fileURLToPath } from 'url';

const app = express();
const PORT = process.env.PORT || 3000;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Increase limits to handle base64 image strings
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use(express.static('public'));

app.get('/mandi.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'mandi.html'));
});

app.post('/ask', async (req, res) => {
    // image is expected to be a base64 string from the frontend
    const { message, image, lat, lon } = req.body;

    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Transfer-Encoding', 'chunked');

    try {
        const location = { lat, lon };
        
        // 1. Fetch live weather context
        let weatherContext = "Location data not provided.";
        if (lat && lon) {
            weatherContext = await getWeatherAlerts(lat, lon);
        }

        // 2. Prepare the payload for RAG/Ollama
        // We pass the image separately so handleQuery can decide to use Llama 3.2 Vision
        const queryOptions = {
            location,
            image: image || null, // Pass the base64 string here
            context: weatherContext
        };

        // 3. Update handleQuery to accept the image
        // Pass message and the options object
        const stream = handleQuery(message, queryOptions);
        
        for await (const chunk of stream) {
            res.write(chunk);
        }
        res.end();
    } catch (error) {
        console.error("Server Error:", error);
        res.status(500).write("Internal Server Error. Please try again later.");
        res.end();
    }
});

async function startServer() {
    try {
        await initializeRAG();
        app.listen(PORT, () => console.log(`🚀 AgriSmartBot running at http://localhost:${PORT}`));
    } catch (err) {
        console.error("Failed to start server:", err);
    }
}

startServer();