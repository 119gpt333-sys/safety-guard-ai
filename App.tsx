
import React, { useState, useRef, useEffect } from 'react';
import { analyzeSafetyImage, editSafetyImage, startSafetyChat } from './geminiService';
import { AppState, ChatMessage, SafetyAnalysis } from './types';

// Declare window.aistudio for TypeScript
declare global {
  interface Window {
    aistudio: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}

// Components
const Header: React.FC = () => (
  <header className="bg-slate-900 text-white p-4 sticky top-0 z-50 shadow-md">
    <div className="max-w-6xl mx-auto flex items-center justify-between">
      <div className="flex items-center gap-2">
        <i className="fas fa-fire-extinguisher text-orange-500 text-2xl"></i>
        <h1 className="text-xl font-bold tracking-tight">SafetyGuard AI</h1>
      </div>
      <div className="hidden md:block text-sm text-slate-400 font-medium">
        소방 및 안전 리스크 자동 평가 시스템
      </div>
    </div>
  </header>
);

const ApiKeyGuard: React.FC<{ onKeySelected: () => void }> = ({ onKeySelected }) => {
  const handleOpenKeyDialog = async () => {
    try {
      await window.aistudio.openSelectKey();
      onKeySelected();
    } catch (err) {
      console.error("Failed to open key dialog", err);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl overflow-hidden">
        <div className="bg-blue-600 p-8 text-center">
          <div className="w-20 h-20 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4 backdrop-blur-sm">
            <i className="fas fa-key text-white text-3xl"></i>
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">API 키 연결 필요</h2>
          <p className="text-blue-100 text-sm">
            공유된 앱을 사용하려면 본인의 Gemini API 키가 필요합니다.
          </p>
        </div>
        <div className="p-8">
          <div className="space-y-4 mb-8">
            <div className="flex items-start gap-3">
              <div className="w-6 h-6 bg-blue-50 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                <span className="text-blue-600 text-xs font-bold">1</span>
              </div>
              <p className="text-slate-600 text-sm">
                Google AI Studio에서 발급받은 API 키를 사용합니다.
              </p>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-6 h-6 bg-blue-50 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                <span className="text-blue-600 text-xs font-bold">2</span>
              </div>
              <p className="text-slate-600 text-sm">
                유료 프로젝트(Billing 설정됨)의 키가 권장됩니다.
              </p>
            </div>
          </div>
          
          <button 
            onClick={handleOpenKeyDialog}
            className="w-full bg-blue-600 text-white py-4 rounded-xl font-bold hover:bg-blue-700 transition shadow-lg shadow-blue-200 flex items-center justify-center gap-2"
          >
            <i className="fas fa-plug"></i>
            API 키 선택 및 연결하기
          </button>
          
          <p className="mt-6 text-center text-xs text-slate-400">
            연결된 키는 브라우저 세션 동안만 유지되며 안전하게 관리됩니다.
          </p>
          <a 
            href="https://ai.google.dev/gemini-api/docs/billing" 
            target="_blank" 
            rel="noopener noreferrer"
            className="block mt-4 text-center text-xs text-blue-500 hover:underline"
          >
            결제 및 API 키 관련 문서 보기
          </a>
        </div>
      </div>
    </div>
  );
};

const RiskBadge: React.FC<{ level?: 'Low' | 'Medium' | 'High' }> = ({ level }) => {
  const styles = {
    Low: "bg-emerald-100 text-emerald-700 border-emerald-200",
    Medium: "bg-amber-100 text-amber-700 border-amber-200",
    High: "bg-rose-100 text-rose-700 border-rose-200"
  };
  const label = { Low: "낮음", Medium: "보통", High: "높음" };
  const currentLevel = level || 'Low';

  return (
    <span className={`px-3 py-1 rounded-full text-sm font-bold border ${styles[currentLevel]}`}>
      위험도: {label[currentLevel]}
    </span>
  );
};

const ChatSection: React.FC<{ analysis: SafetyAnalysis | null; history: ChatMessage[]; onSend: (text: string) => void }> = ({ analysis, history, onSend }) => {
  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [history]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim()) {
      onSend(input);
      setInput('');
    }
  };

  return (
    <div className="flex flex-col h-[500px] bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden">
      <div className="bg-slate-800 text-white p-4 font-bold flex items-center gap-2">
        <i className="fas fa-robot text-blue-400"></i>
        전문가 AI 요약 보고서
      </div>
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50">
        {history.length === 0 && (
          <div className="text-center text-slate-400 mt-10">
            <i className="fas fa-file-alt text-3xl mb-2"></i>
            <p>질문을 하시면 간결한 보고서 형식으로 답변합니다.</p>
          </div>
        )}
        {history.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[90%] p-3 rounded-2xl text-sm whitespace-pre-wrap ${
              msg.role === 'user' 
                ? 'bg-blue-600 text-white rounded-br-none shadow-md' 
                : 'bg-white text-slate-800 border border-slate-200 rounded-bl-none shadow-sm font-mono'
            }`}>
              {msg.text}
            </div>
          </div>
        ))}
      </div>
      <form onSubmit={handleSubmit} className="p-3 border-t border-slate-200 bg-white flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="추가 질문을 입력하세요..."
          className="flex-1 px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
        />
        <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition">
          <i className="fas fa-paper-plane"></i>
        </button>
      </form>
    </div>
  );
};

export default function App() {
  const [hasApiKey, setHasApiKey] = useState<boolean | null>(null);
  const [state, setState] = useState<AppState>({
    image: null,
    analysis: null,
    loading: false,
    editing: false,
    chatHistory: [],
  });
  
  const chatRef = useRef<any>(null);
  const [editPrompt, setEditPrompt] = useState('');

  useEffect(() => {
    const checkApiKey = async () => {
      if (window.aistudio) {
        const selected = await window.aistudio.hasSelectedApiKey();
        setHasApiKey(selected);
      } else {
        setHasApiKey(true);
      }
    };
    checkApiKey();
  }, []);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = async (event) => {
        const base64 = event.target?.result as string;
        setState(prev => ({ ...prev, image: base64, loading: true, analysis: null, chatHistory: [] }));
        
        try {
          const result = await analyzeSafetyImage(base64);
          setState(prev => ({ ...prev, analysis: result, loading: false }));
          
          chatRef.current = startSafetyChat(`분석 결과: ${JSON.stringify(result)}`);
        } catch (err: any) {
          console.error("Analysis failed", err);
          setState(prev => ({ ...prev, loading: false }));
          
          if (err.message?.includes("entity was not found") || err.message?.includes("API key")) {
            setHasApiKey(false);
            alert("API 키가 유효하지 않거나 만료되었습니다. 다시 연결해주세요.");
          } else {
            alert("이미지 분석 중 오류가 발생했습니다.");
          }
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSendMessage = async (text: string) => {
    if (!chatRef.current) {
        alert("먼저 이미지를 업로드하여 분석을 완료해주세요.");
        return;
    }
    
    const newUserMsg: ChatMessage = { role: 'user', text };
    setState(prev => ({ ...prev, chatHistory: [...prev.chatHistory, newUserMsg] }));

    try {
      const response = await chatRef.current.sendMessage({ message: text });
      const modelMsg: ChatMessage = { role: 'model', text: response.text || "응답을 생성할 수 없습니다." };
      setState(prev => ({ ...prev, chatHistory: [...prev.chatHistory, modelMsg] }));
    } catch (err: any) {
      console.error("Chat failed", err);
      const errorMsg: ChatMessage = { role: 'model', text: "죄송합니다. 메시지 처리 중 오류가 발생했습니다." };
      setState(prev => ({ ...prev, chatHistory: [...prev.chatHistory, errorMsg] }));
      
      if (err.message?.includes("entity was not found")) {
        setHasApiKey(false);
      }
    }
  };

  const handleEditImage = async () => {
    if (!state.image || !editPrompt) return;
    setState(prev => ({ ...prev, editing: true }));
    try {
      const newImage = await editSafetyImage(state.image, editPrompt);
      if (newImage) {
        setState(prev => ({ ...prev, image: newImage, editing: false }));
        setEditPrompt('');
        alert("이미지가 성공적으로 수정되었습니다.");
      }
    } catch (err: any) {
      console.error("Image editing failed", err);
      setState(prev => ({ ...prev, editing: false }));
      alert("이미지 수정 중 오류가 발생했습니다.");
      
      if (err.message?.includes("entity was not found")) {
        setHasApiKey(false);
      }
    }
  };

  if (hasApiKey === null) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (hasApiKey === false) {
    return <ApiKeyGuard onKeySelected={() => setHasApiKey(true)} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Header />
      
      <main className="flex-1 p-4 md:p-8 max-w-7xl mx-auto w-full">
        {!state.image ? (
          <div className="flex flex-col items-center justify-center h-[70vh] text-center">
            <div className="bg-white p-12 rounded-3xl shadow-xl border border-dashed border-slate-300 max-w-md w-full">
              <i className="fas fa-cloud-upload-alt text-6xl text-blue-500 mb-6"></i>
              <h2 className="text-2xl font-bold text-slate-800 mb-2">이미지 업로드</h2>
              <p className="text-slate-500 mb-8">안전 점검이 필요한 현장 사진을 업로드하세요. AI가 실시간으로 위험을 감지합니다.</p>
              <label className="bg-blue-600 text-white px-8 py-3 rounded-xl font-bold cursor-pointer hover:bg-blue-700 transition block shadow-lg shadow-blue-200 text-center">
                파일 선택하기
                <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
              </label>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-6">
              <div className="bg-white p-2 rounded-2xl shadow-lg border border-slate-200 relative group">
                <img 
                  src={state.image} 
                  alt="Uploaded target" 
                  className="w-full h-auto rounded-xl object-contain max-h-[600px] bg-slate-100" 
                />
                {state.loading && (
                  <div className="absolute inset-0 bg-white/80 flex flex-col items-center justify-center rounded-xl z-10">
                    <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-4"></div>
                    <p className="font-bold text-blue-800">AI가 현장을 정밀 분석 중입니다...</p>
                  </div>
                )}
                <button 
                  onClick={() => setState(prev => ({ ...prev, image: null, analysis: null, chatHistory: [] }))}
                  className="absolute top-4 right-4 bg-white/90 hover:bg-white text-slate-800 p-2 rounded-full shadow-md transition opacity-0 group-hover:opacity-100"
                  title="이미지 삭제"
                >
                  <i className="fas fa-times"></i>
                </button>
              </div>

              <div className="bg-white p-6 rounded-2xl shadow-lg border border-slate-200">
                <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                  <i className="fas fa-magic text-purple-500"></i>
                  안전 시뮬레이션 (이미지 수정)
                </h3>
                <div className="flex gap-2">
                  <input 
                    type="text" 
                    value={editPrompt}
                    onChange={(e) => setEditPrompt(e.target.value)}
                    placeholder="예: 화재 발생 상황 추가, 소화기 비치 등..."
                    className="flex-1 px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                  <button 
                    onClick={handleEditImage}
                    disabled={state.editing || !editPrompt}
                    className="bg-purple-600 text-white px-6 py-2 rounded-lg hover:bg-purple-700 transition disabled:opacity-50 flex items-center gap-2"
                  >
                    {state.editing ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    ) : (
                      <i className="fas fa-wand-sparkles"></i>
                    )}
                    수정
                  </button>
                </div>
                <p className="text-xs text-slate-400 mt-2">
                  * 교육용 시뮬레이션을 위해 이미지에 위험 요소를 추가하거나 제거할 수 있습니다.
                </p>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-6">
              {state.analysis && (
                <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden">
                  <div className="bg-slate-800 p-4 flex items-center justify-between">
                    <h3 className="text-white font-bold flex items-center gap-2">
                      <i className="fas fa-clipboard-check text-emerald-400"></i>
                      실시간 분석 리포트
                    </h3>
                    <RiskBadge level={state.analysis.riskLevel} />
                  </div>
                  
                  <div className="p-6 space-y-6">
                    <section>
                      <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">위험 요소 식별</h4>
                      <p className="text-slate-800 font-medium">{state.analysis.hazardIdentification}</p>
                    </section>

                    <section>
                      <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">전문가 평가</h4>
                      <p className="text-slate-600 text-sm leading-relaxed">{state.analysis.riskDescription}</p>
                    </section>

                    <section>
                      <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">권장 안전 대책</h4>
                      <ul className="space-y-2">
                        {state.analysis.safetyMeasures.map((measure, i) => (
                          <li key={i} className="flex items-start gap-2 text-sm text-slate-700">
                            <i className="fas fa-check-circle text-blue-500 mt-1"></i>
                            {measure}
                          </li>
                        ))}
                      </ul>
                    </section>

                    <section className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                      <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">필수 구비 장비</h4>
                      <div className="flex flex-wrap gap-2">
                        {state.analysis.equipmentNeeded.map((eq, i) => (
                          <span key={i} className="bg-white px-3 py-1 rounded-lg text-xs font-bold text-slate-600 border border-slate-200 shadow-sm">
                            {eq}
                          </span>
                        ))}
                      </div>
                    </section>
                  </div>
                </div>
              )}

              <ChatSection 
                analysis={state.analysis} 
                history={state.chatHistory} 
                onSend={handleSendMessage} 
              />
            </div>
          </div>
        )}
      </main>

      <footer className="bg-white border-t border-slate-200 p-6 mt-auto">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="text-slate-400 text-sm">
            © 2024 SafetyGuard AI. All rights reserved.
          </div>
          <div className="flex items-center gap-6 text-slate-400">
            <a href="#" className="hover:text-blue-600 transition text-sm">이용약관</a>
            <a href="#" className="hover:text-blue-600 transition text-sm">개인정보처리방침</a>
            <a href="#" className="hover:text-blue-600 transition text-sm">고객센터</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
