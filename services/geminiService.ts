import { GoogleGenAI, Type } from "@google/genai";
import { FieldType, FormConfig, FormField } from "../types";

// Helper to generate a unique ID
const generateId = () => Math.random().toString(36).substr(2, 9);

export const generateFormStructure = async (
  prompt: string, 
  currentPhone: string
): Promise<Partial<FormConfig>> => {
  if (!process.env.API_KEY) {
    throw new Error("API Key not found");
  }

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  const systemPrompt = `
    You are an expert form builder. Your task is to generate a JSON structure for a web form based on the user's description.
    The form is designed to send data via WhatsApp.
    
    Interpret the user's intent (e.g., "Registration for soccer club", "Order form for Bakso").
    Generate appropriate fields.
    
    Available Field Types:
    - TEXT: Short text
    - TEXTAREA: Long text
    - NUMBER: Numeric input
    - DATE: Date picker
    - DROPDOWN: Select one from list
    - RADIO: Select one from list (visible)
    - CHECKBOX: Select multiple
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING, description: "Title of the form" },
            description: { type: Type.STRING, description: "Short description/instruction" },
            fields: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  label: { type: Type.STRING },
                  type: { type: Type.STRING, enum: Object.values(FieldType) },
                  required: { type: Type.BOOLEAN },
                  options: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Required for dropdown/radio/checkbox" },
                  placeholder: { type: Type.STRING }
                },
                required: ["label", "type", "required"]
              }
            }
          },
          required: ["title", "description", "fields"]
        }
      }
    });

    const text = response.text;
    if (!text) throw new Error("No response from AI");

    const parsed = JSON.parse(text);

    // Hydrate with IDs since AI output won't have internal app IDs
    const hydratedFields: FormField[] = parsed.fields.map((f: any) => ({
      ...f,
      id: generateId(),
      options: f.options || []
    }));

    return {
      title: parsed.title,
      description: parsed.description,
      targetPhone: currentPhone,
      fields: hydratedFields
    };

  } catch (error) {
    console.error("Gemini Error:", error);
    throw error;
  }
};