import { GoogleGenAI, Type, Modality } from "@google/genai";
import { Language, DictionaryEntry } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// --- Audio Handling (Raw PCM) ---
let audioContext: AudioContext | null = null;

const getAudioContext = () => {
  if (!audioContext) {
    audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
  }
  return audioContext;
};

// Helper to decode Base64 to Uint8Array
const decodeBase64 = (base64: string): Uint8Array => {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
};

// Helper to play raw PCM audio
export const playAudio = async (base64String: string) => {
  try {
    const ctx = getAudioContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    const pcmData = decodeBase64(base64String);
    
    // Gemini TTS returns raw 16-bit little-endian PCM at 24kHz
    const dataInt16 = new Int16Array(pcmData.buffer);
    const float32Array = new Float32Array(dataInt16.length);
    
    for (let i = 0; i < dataInt16.length; i++) {
      float32Array[i] = dataInt16[i] / 32768.0;
    }

    const buffer = ctx.createBuffer(1, float32Array.length, 24000);
    buffer.copyToChannel(float32Array, 0);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start();
  } catch (e) {
    console.error("Audio playback failed", e);
  }
};

// 1. Dictionary Lookup (Text + Logic)
export const lookupTerm = async (
  term: string,
  nativeLang: Language,
  targetLang: Language
): Promise<Partial<DictionaryEntry> & { shouldVisualize?: boolean, grammarTip?: string, extractedWords?: { term: string, translation: string }[] }> => {
  
  // Optimized prompt for speed: Direct instructions, less scaffolding.
  const prompt = `
    Analyze input: "${term}" (Target: ${targetLang}, User Native: ${nativeLang}).
    Return JSON.
    
    Rules:
    1. "isSentence": true if complete thought/phrase, false if single word/idiom.
    2. "shouldVisualize": true if concrete/visual noun/verb, false if abstract/functional.
    
    Content:
    - definition: Meaning or Sentence Translation in ${nativeLang}.
    - examples: IF isSentence=false, provide 2 (target+native). Else empty [].
    - extractedWords: IF isSentence=true, extract max 3 key lemmas (term+translation). Else empty [].
    - usageNote: Short, fun, friend-like context/nuance note in ${nativeLang}.
    - grammarTip: IF shouldVisualize=false AND isSentence=false, provide brief tip. Else null.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          isSentence: { type: Type.BOOLEAN },
          definition: { type: Type.STRING },
          examples: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                text: { type: Type.STRING },
                translation: { type: Type.STRING },
              }
            }
          },
          extractedWords: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                term: { type: Type.STRING },
                translation: { type: Type.STRING }
              }
            }
          },
          usageNote: { type: Type.STRING },
          shouldVisualize: { type: Type.BOOLEAN },
          grammarTip: { type: Type.STRING }
        }
      }
    }
  });

  const textData = JSON.parse(response.text || "{}");
  return textData;
};

// 2. Image Generation
export const generateConceptImage = async (term: string, targetLang: Language): Promise<string | undefined> => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-image",
      contents: {
        parts: [{
          text: `Vector-art icon: "${term}" (${targetLang}). Bright colors, simple shapes, white background.`
        }]
      }
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
  } catch (e) {
    console.error("Image generation failed", e);
    return undefined;
  }
  return undefined;
};

// 3. TTS Generation
export const generateTTS = async (text: string): Promise<string | undefined> => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: text }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    return base64Audio;
  } catch (e) {
    console.error("TTS failed", e);
    return undefined;
  }
};

// 4. Chat Functionality
export const createChatSession = (term: string, nativeLang: Language, targetLang: Language) => {
  return ai.chats.create({
    model: "gemini-2.5-flash",
    config: {
      systemInstruction: `You are a helpful language tutor. The user is learning "${term}" (Target: ${targetLang}, Native: ${nativeLang}). Answer their follow-up questions clearly, concisely, and with a friendly tone. Keep answers short.`,
    }
  });
};

// 5. Story Generation
export const generateStoryFromList = async (terms: string[], nativeLang: Language, targetLang: Language): Promise<string> => {
  if (terms.length === 0) return "Your notebook is empty!";
  
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: `Write a short, creative, and funny story (max 150 words) in ${targetLang} that includes the following words: ${terms.join(', ')}. Then, provide a brief summary in ${nativeLang}. Mark the keywords in bold if possible.`
  });

  return response.text || "Could not generate story.";
};