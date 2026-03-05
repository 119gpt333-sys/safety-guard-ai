
import { GoogleGenAI, Type, Chat } from "@google/genai";
import { SafetyAnalysis } from "./types";

export const analyzeSafetyImage = async (base64Image: string): Promise<SafetyAnalysis> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  const prompt = `
    당신은 전문 소방 및 산업 안전 관리 전문가입니다. 
    업로드된 사진을 분석하여 소방 및 안전 관점에서 다음 정보를 JSON 형식으로 상세히 제공하세요:
    1. hazardIdentification: 사진에서 발견된 주요 화재 또는 안전 위험 요소 (핵심 요소 위주)
    2. riskLevel: 위험 수준 (Low, Medium, High 중 하나)
    3. riskDescription: 해당 현장의 위험성에 대한 전문적인 평가 및 분석 결과
    4. safetyMeasures: 해당 상황을 개선하거나 사고를 예방하기 위한 3-5가지 구체적인 '활동 안전 대책' (현장 실천 위주)
    5. equipmentNeeded: 반드시 갖추어야 할 필수 소방/안전 장비 리스트
    
    모든 텍스트는 한국어로 전문적이고 신뢰감 있게 작성하세요.
  `;

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: {
      parts: [
        { inlineData: { data: base64Image.split(',')[1], mimeType: 'image/jpeg' } },
        { text: prompt }
      ]
    },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          hazardIdentification: { type: Type.STRING },
          riskLevel: { type: Type.STRING, enum: ['Low', 'Medium', 'High'] },
          riskDescription: { type: Type.STRING },
          safetyMeasures: {
            type: Type.ARRAY,
            items: { type: Type.STRING }
          },
          equipmentNeeded: {
            type: Type.ARRAY,
            items: { type: Type.STRING }
          }
        },
        required: ["hazardIdentification", "riskLevel", "riskDescription", "safetyMeasures", "equipmentNeeded"]
      }
    }
  });

  return JSON.parse(response.text || "{}") as SafetyAnalysis;
};

export const startSafetyChat = (systemInstruction: string): Chat => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  return ai.chats.create({
    model: 'gemini-3-flash-preview',
    config: {
      systemInstruction: `당신은 소방 및 안전 전문가입니다. 답변은 반드시 다음의 '요약 보고서' 형식을 따르세요:
      
      ■ 핵심 요약: (한 줄 요약)
      ■ 상세 분석: (주요 포인트 2-3가지, 불렛포인트 사용)
      ■ 조치 권고: (즉각적인 안전 활동 조치)
      
      답변은 최대한 간결하고 전문적이어야 하며, 불필요한 인삿말이나 수식어는 생략하십시오. 빠른 정보 전달을 위해 텍스트 양을 최소화하세요. 
      분석된 보고서 내용을 바탕으로 답변하세요: ${systemInstruction}`,
    },
  });
};

export const editSafetyImage = async (originalBase64: string, editPrompt: string): Promise<string | null> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash-image',
    contents: {
      parts: [
        { inlineData: { data: originalBase64.split(',')[1], mimeType: 'image/jpeg' } },
        { text: `Edit this safety image: ${editPrompt}. Focus on fire safety training or risk visualization.` }
      ]
    }
  });

  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      return `data:image/png;base64,${part.inlineData.data}`;
    }
  }
  return null;
};
