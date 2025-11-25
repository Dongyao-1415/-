import { GoogleGenAI, Type } from "@google/genai";
import { SYSTEM_PROMPT_JUDGE, SYSTEM_PROMPT_EVALUATOR } from "../constants";
import { GuessEvaluation, Story } from "../types";

export const STAMINA_DEPLETED_MSG = "體力花完了，請幾小時後再回來";

const getAIClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    console.error("API Key is missing!");
    throw new Error("API Key not found in environment variables.");
  }
  return new GoogleGenAI({ apiKey });
};

const isQuotaError = (error: any): boolean => {
  const msg = (error?.message || error?.toString() || '').toLowerCase();
  return msg.includes('429') || msg.includes('resource has been exhausted') || msg.includes('quota');
};

export const judgeQuestion = async (
  story: Story,
  userQuestion: string
): Promise<string> => {
  try {
    const ai = getAIClient();
    const prompt = `
      故事情境: ${story.content}
      完整真相 (絕對保密): ${story.answer}
      
      玩家提問: ${userQuestion}
      
      請只回答「是」、「否」或「無關」。
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        systemInstruction: SYSTEM_PROMPT_JUDGE,
        temperature: 0.1, // Low temperature for strict Yes/No logic
      },
    });

    const text = response.text?.trim();
    if (!text) return "無法判斷";
    
    // Cleanup potential extra punctuation
    if (text.includes("是")) return "是";
    if (text.includes("無關")) return "無關";
    if (text.includes("否")) return "否";
    
    return text;

  } catch (error) {
    console.error("Gemini API Error (Judge):", error);
    if (isQuotaError(error)) {
      return STAMINA_DEPLETED_MSG;
    }
    return "AI 連線錯誤，請稍後再試。";
  }
};

export const evaluateGuess = async (
  story: Story,
  userGuess: string
): Promise<GuessEvaluation> => {
  try {
    const ai = getAIClient();
    const prompt = `
      故事情境: ${story.content}
      完整真相: ${story.answer}
      
      玩家的完整猜測: ${userGuess}
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        systemInstruction: SYSTEM_PROMPT_EVALUATOR,
        temperature: 0.4,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            complete: { type: Type.BOOLEAN },
            message: { type: Type.STRING, description: "給玩家的反饋或提示" },
          },
          required: ["complete", "message"],
        }
      },
    });

    const text = response.text;
    if (!text) {
      throw new Error("Empty response from AI");
    }
    
    const result = JSON.parse(text) as GuessEvaluation;
    return result;

  } catch (error) {
    if (isQuotaError(error)) {
      throw new Error(STAMINA_DEPLETED_MSG);
    }
    console.error("Gemini API Error (Evaluate):", error);
    return {
      complete: false,
      message: "系統發生錯誤，無法評估您的答案。請檢查網路連線或 API 設定。"
    };
  }
};

export const generateNewStory = async (): Promise<Story> => {
  try {
    const ai = getAIClient();
    const prompt = "請創作一個全新的「海龜湯」情境推理遊戲。故事必須懸疑、邏輯自洽，且具有挑戰性。請提供湯面（謎題）與湯底（真相）。";

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        temperature: 0.9, // Higher creative freedom
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING, description: "故事標題" },
            content: { type: Type.STRING, description: "湯面：給玩家看的謎題部分，通常簡短且令人費解" },
            answer: { type: Type.STRING, description: "湯底：完整的故事真相，解釋所有疑點" },
            difficulty: { type: Type.STRING, enum: ["Easy", "Medium", "Hard"] }
          },
          required: ["title", "content", "answer", "difficulty"],
        }
      }
    });

    const text = response.text;
    if (!text) throw new Error("No content generated");
    
    const data = JSON.parse(text);
    
    return {
      id: `ai-${Date.now()}`,
      title: data.title,
      content: data.content,
      answer: data.answer,
      difficulty: data.difficulty
    };

  } catch (error) {
    if (isQuotaError(error)) {
      throw new Error(STAMINA_DEPLETED_MSG);
    }
    console.error("Gemini API Error (Generate Story):", error);
    throw new Error("無法生成新故事，請稍後再試。");
  }
};