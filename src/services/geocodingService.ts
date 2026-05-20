// src/services/geocodingService.ts

export async function getAreaName(lat: number, lon: number): Promise<string> {
    try {
        // Nominatim reverse geocoding call
        const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&addressdetails=1`,
            { 
                headers: { 
                    'User-Agent': 'AgriSmartBot/1.0',
                    'Accept-Language': 'en' 
                } 
            }
        );

        if (!response.ok) throw new Error('Geocoding failed');
        
        const data = await response.json();
        const addr = data.address;

        // Mumbai-specific priority: Suburb -> Neighbourhood -> District
        return addr.suburb || 
               addr.neighbourhood || 
               addr.residential || 
               addr.city_district || 
               addr.town || 
               "Mumbai";

    } catch (error) {
        console.error("Geocoding Error:", error);
        return "Your Location"; 
    }
}