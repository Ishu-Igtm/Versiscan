import express from 'express';
import { GoogleGenAI, Type } from '@google/genai';
import 'dotenv/config';

const app = express();
app.use(express.json({ limit: '10mb' }));
app.use(express.static('public'));

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error('Missing GEMINI_API_KEY environment variable.');
  process.exit(1);
}

const ai = new GoogleGenAI({ apiKey });

app.post('/api/authenticate', async (req, res) => {
  try {
    const { imageBase64, mimeType, hint } = req.body;
    if (!imageBase64) {
      return res.status(400).json({ error: 'Please capture or upload an image first.' });
    }

    const prompt = `You are a careful product authentication inspector. Examine this image for signs of authenticity or counterfeiting.
${hint ? `The user says this item may be: "${hint}".` : 'Identify the brand and item first.'}
Check logo shape and spacing, text/font quality, stitching or build finish, labels, and packaging details.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: [
        prompt,
        {
          inlineData: {
            data: imageBase64,
            mimeType: mimeType || 'image/jpeg'
          }
        }
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            productName: { type: Type.STRING },
            verdict: {
              type: Type.STRING,
              enum: ['AUTHENTIC', 'SUSPICIOUS', 'COUNTERFEIT']
            },
            confidencePercent: { type: Type.INTEGER },
            summary: { type: Type.STRING },
            inspectionPoints: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            }
          },
          required: ['productName', 'verdict', 'confidencePercent', 'summary', 'inspectionPoints']
        }
      }
    });

    res.json(JSON.parse(response.text));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Server running on port ${port}`));
