import axios from 'axios';

/**
 * Fetches Mandi prices with optional District filtering.
 * @param commodity - The name of the crop (e.g., "Rice", "Cotton")
 * @param state - Default is "Maharashtra", use "Overall" to skip state filter
 * @param district - Optional district name (e.g., "Nashik", "Pune")
 */
export const getLiveMandiPrice = async (commodity: string, state: string = "Maharashtra", district?: string) => {
    try {
        const apiKey = process.env.MARKET_API_KEY;
        const resourceId = "9ef84268-d588-465a-a308-a864a43d0070"; 
        
        // API often expects "Paddy" instead of "Rice"
        let cleanCommodity = commodity.charAt(0).toUpperCase() + commodity.slice(1).toLowerCase();
        if (cleanCommodity === "Rice") cleanCommodity = "Paddy"; 

        const cleanState = state !== "Overall" ? state : undefined;
        const cleanDistrict = district ? district : undefined;

        const params: any = {
            'api-key': apiKey,
            'format': 'json',
            'filters[commodity]': cleanCommodity,
            'limit': 10 
        };

        // Only add filters if they aren't "Overall"
        if (cleanState) params['filters[state]'] = cleanState;
        if (cleanDistrict) params['filters[district]'] = cleanDistrict;

        const response = await axios.get(`https://api.data.gov.in/resource/${resourceId}`, {
            params,
            headers: { 'User-Agent': 'AgriSmartBot/1.0' },
            timeout: 30000
        });

        const records = response.data?.records;

        if (records && records.length > 0) {
            const total = records.reduce((sum: number, data: any) => sum + (Number(data.modal_price) || 0), 0);
            const avgPrice = Math.round(total / records.length);
            
            const results = records.slice(0, 5).map((data: any) => 
                `📍 **${data.market}**: ₹${data.modal_price}/q`
            ).join('\n');

            return `📊 **Mandi Analysis**\n🌾 **Crop:** ${cleanCommodity}\n📈 **Avg Price:** ₹${avgPrice}/q\n\n**Top Markets:**\n${results}`;
        }

        // If no data, return a more helpful error
        return `No live data for "${cleanCommodity}" in ${state}. Tip: Try searching for "Paddy" or check "Overall" India prices.`;

    } catch (error: any) {
        console.error("❌ Market API Error:", error.response?.data || error.message);
        return "⚠️ Market service is currently unavailable.";
    }
};