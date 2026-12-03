import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const MUG_TEPA_COORDS = {
  latitude: 39.9142,
  longitude: 69.0031,
};

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json());

  // Google Search Grounded Historical Research for Mug-Tepa & Ustrushana
  app.post('/api/grounding/history', async (req, res) => {
    try {
      const lang = req.body?.lang === 'tj' ? 'tj' : 'ru';
      const topic = typeof req.body?.topic === 'string' && req.body.topic.trim()
        ? req.body.topic.trim()
        : 'Mug-Tepa Fortress (Qalai Mugteppa) in Istaravshan, Tajikistan and its 2018 reconstruction and ancient Ustrushana history';

      const ai = getAiClient();
      const languageInstruction =
        lang === 'tj'
          ? 'Answer in Tajik (Тоҷикӣ, Cyrillic script) with accurate historical and architectural terminology.'
          : 'Answer in Russian (Русский язык) with accurate historical and architectural terminology.';

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Provide a concise, historically accurate architectural and archaeological brief about: ${topic}. Focus on Mug-Tepa (Қалъаи Муғтеппа) in Istaravshan (ancient Ustrushana / Cyropolis), the 2018 restoration with its peshtak portal, turquoise dome, brick walls, and the 5,000-seat amphitheater inside the citadel. ${languageInstruction}`,
        config: {
          systemInstruction:
            'You are an architectural historian specializing in Central Asian and Tajik heritage monuments. Keep the response concise (3–4 short paragraphs or bulleted highlights), strictly factual, and grounded in search results.',
          tools: [{ googleSearch: {} }],
        },
      });

      const rawChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const sources = rawChunks
        .filter((c: { web?: { uri?: string; title?: string } }) => Boolean(c.web?.uri))
        .map((c: { web?: { uri?: string; title?: string } }) => ({
          uri: c.web?.uri ?? '',
          title: c.web?.title ?? 'Web Source',
        }));

      res.json({
        text: response.text ?? '',
        sources,
      });
    } catch (error) {
      console.error('Search grounding error:', error);
      const message = error instanceof Error ? error.message : 'Failed to fetch historical grounding.';
      res.status(500).json({ error: message });
    }
  });

  // Google Maps Grounded Geographic Context for Mug-Tepa (39.9142 N, 69.0031 E)
  app.post('/api/grounding/location', async (req, res) => {
    try {
      const lang = req.body?.lang === 'tj' ? 'tj' : 'ru';
      const ai = getAiClient();
      const languageInstruction =
        lang === 'tj'
          ? 'Respond in Tajik (Тоҷикӣ, Cyrillic script).'
          : 'Respond in Russian (Русский язык).';

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Describe the exact geographic setting of Mug-Tepa Fortress (Qalai Mugteppa) at 39.9142° N, 69.0031° E in Istaravshan, Sughd Region, Tajikistan, and list notable nearby cultural landmarks, mosques, or historic sites in Istaravshan within walking or short driving distance. ${languageInstruction}`,
        config: {
          tools: [{ googleMaps: {} }],
          toolConfig: {
            retrievalConfig: {
              latLng: MUG_TEPA_COORDS,
            },
          },
        },
      });

      const rawChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const places = rawChunks
        .filter((c: { maps?: { uri?: string; title?: string } }) => Boolean(c.maps?.uri || c.maps?.title))
        .map((c: {
          maps?: {
            uri?: string;
            title?: string;
            placeAnswerSources?: {
              reviewSnippets?: Array<{ uri?: string; title?: string }>;
            };
          };
        }) => ({
          uri: c.maps?.uri ?? '',
          title: c.maps?.title ?? 'Google Maps Place',
          reviewSnippets: c.maps?.placeAnswerSources?.reviewSnippets ?? [],
        }));

      res.json({
        text: response.text ?? '',
        places,
      });
    } catch (error) {
      console.error('Maps grounding error:', error);
      const message = error instanceof Error ? error.message : 'Failed to fetch Google Maps grounding.';
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Mug-Tepa Digital Twin server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
