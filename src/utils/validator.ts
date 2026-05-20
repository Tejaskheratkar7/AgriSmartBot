const AGRI_KEYWORDS = [
  'crop', 'price', 'mandi', 'weather', 'grow', 'soil', 'paddy', 'wheat', 
  'fertilizer', 'pesticide', 'farming', 'agriculture', 'harvest', 'irrigation',
  'seeds', 'market', 'rain', 'temperature', 'humidity', 'plant', 'field', 'pest',
  'urea', 'dap', 'moisture', 'sowing', 'cultivation', 'rice', 'tomato', 'potato', 'onion'
];

const OFF_TOPIC_KEYWORDS = ['flight', 'hotel', 'movie', 'song', 'book a', 'order a', 'ticket', 'travel'];

export function isAgriQuery(query: string): boolean {
    const lowerQuery = query.toLowerCase();
    
    // 1. If they mention a "banned" topic, immediately return false
    const isOffTopic = OFF_TOPIC_KEYWORDS.some(keyword => lowerQuery.includes(keyword));
    if (isOffTopic) return false;

    // 2. If it's a short greeting or general talk, we allow it (return true) 
    // so the AI can say "Hello! How can I help with your farm?"
    if (lowerQuery.length < 10) return true;

    // 3. Check for agri-keywords
    const hasAgriKeyword = AGRI_KEYWORDS.some(keyword => lowerQuery.includes(keyword));
    
    // 4. Default to true to let the AI decide, UNLESS it's clearly off-topic
    return hasAgriKeyword || !isOffTopic;
}