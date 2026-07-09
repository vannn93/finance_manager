const { GoogleGenerativeAI } = require('@google/generative-ai');
const fs = require('fs');

// Initialize Gemini with the API key from environment variables
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

const processImageForOCR = async (imagePath) => {
    try {
        if (!process.env.GEMINI_API_KEY) {
            console.warn("WARNING: GEMINI_API_KEY is not configured in .env!");
            return null;
        }

        const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
        
        // Helper to convert file to GoogleGenAI.Part object
        const fileToGenerativePart = (path, mimeType) => {
            return {
                inlineData: {
                    data: Buffer.from(fs.readFileSync(path)).toString("base64"),
                    mimeType
                },
            };
        };

        // Determine mime type based on file extension
        let mimeType = 'image/jpeg';
        if (imagePath.toLowerCase().endsWith('.png')) {
            mimeType = 'image/png';
        }

        const imagePart = fileToGenerativePart(imagePath, mimeType);

        const prompt = `You are an expert financial receipt OCR scanner. 
Analyze this Indonesian bank transfer or transaction receipt image (e.g. from BCA, Mandiri, BNI, BRI, GoPay, OVO, DANA, ShopeePay, LinkAja, etc.).
Accurately extract:
1. The EXACT transaction/transfer nominal amount (clean numeric integer only, no dots, decimals, or reference codes).
2. A friendly transaction description or note (e.g., "Transfer ke Budi", "Top Up DANA", "Makan siang").
3. The transaction type: "expense" (money sent/transferred) or "income" (money received/top up). Default to "expense".

Response MUST be a single parseable JSON object with this exact structure (do not wrap in markdown \`\`\`json):
{
  "nominal": 50000,
  "note": "Transfer ke Budi",
  "type": "expense"
}

If extraction is impossible or it is not a receipt, return:
{
  "nominal": null,
  "note": "",
  "type": "expense"
}`;

        console.log(`[Gemini OCR] Processing receipt: ${imagePath}`);
        const result = await model.generateContent([prompt, imagePart]);
        const responseText = result.response.text().trim();
        console.log("[Gemini OCR] Raw Response:", responseText);

        // Safe JSON cleaning (strip markdown code blocks if any)
        const cleanJson = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
        const parsed = JSON.parse(cleanJson);

        return parsed;
    } catch (error) {
        console.error("[Gemini OCR] Error parsing receipt:", error);
        return null;
    }
};

module.exports = { processImageForOCR };
