
export interface SafetyAnalysis {
  hazardIdentification: string;
  riskLevel: 'Low' | 'Medium' | 'High';
  riskDescription: string;
  safetyMeasures: string[];
  equipmentNeeded: string[];
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

export interface AppState {
  image: string | null;
  analysis: SafetyAnalysis | null;
  loading: boolean;
  editing: boolean;
  chatHistory: ChatMessage[];
}
