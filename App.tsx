import React, { useState, useEffect, useRef } from 'react';
import { STORIES } from './constants';
import { ChatMessage } from './components/ChatMessage';
import { Modal } from './components/Modal';
import { judgeQuestion, evaluateGuess, generateNewStory, STAMINA_DEPLETED_MSG } from './services/geminiService';
import { Message, MessageSender, GameState, Story } from './types';

const App: React.FC = () => {
  // State
  const [currentStory, setCurrentStory] = useState<Story>(STORIES[0]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputVal, setInputVal] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [gameState, setGameState] = useState<GameState>(GameState.Playing);
  
  // Modals
  const [isGuessModalOpen, setIsGuessModalOpen] = useState(false);
  const [guessInput, setGuessInput] = useState('');
  const [isRevealModalOpen, setIsRevealModalOpen] = useState(false);
  const [isStoryModeModalOpen, setIsStoryModeModalOpen] = useState(false);

  // Refs
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-scroll to bottom
  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [messages, isProcessing]);

  // Initialize game on load with a random classic story
  useEffect(() => {
    const randomStartStory = STORIES[Math.floor(Math.random() * STORIES.length)];
    initializeGame(randomStartStory);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addMessage = (text: string, sender: MessageSender) => {
    const newMessage: Message = {
      id: Date.now().toString() + Math.random().toString(),
      text,
      sender,
      timestamp: Date.now(),
    };
    setMessages(prev => [...prev, newMessage]);
  };

  const initializeGame = (story: Story) => {
    setCurrentStory(story);
    setGameState(GameState.Playing);
    setMessages([
      {
        id: 'init-1',
        text: `歡迎來到海龜湯！\n\n當前故事：【${story.title}】`,
        sender: MessageSender.System,
        timestamp: Date.now()
      },
      {
        id: 'init-2',
        text: story.content,
        sender: MessageSender.AI,
        timestamp: Date.now() + 100
      }
    ]);
    setInputVal('');
  };

  const handleSelectClassicStory = () => {
    // Pick random story different from current ID if possible
    const otherStories = STORIES.filter(s => s.id !== currentStory.id);
    const nextStory = otherStories.length > 0 
      ? otherStories[Math.floor(Math.random() * otherStories.length)] 
      : STORIES[0];
      
    initializeGame(nextStory);
    setIsStoryModeModalOpen(false);
  };

  const handleSelectAIStory = async () => {
    setIsStoryModeModalOpen(false);
    setIsProcessing(true);
    
    // Clear messages temporarily and show a system loading message
    setMessages([{
      id: 'loading',
      text: '👨‍🍳 AI 主廚正在廚房構思新的懸疑菜單...\n這需要一點時間，請稍候。',
      sender: MessageSender.System,
      timestamp: Date.now()
    }]);

    try {
      const newStory = await generateNewStory();
      initializeGame(newStory);
    } catch (error: any) {
      setMessages(prev => [...prev, {
        id: 'error',
        text: error.message || "生成失敗，請重試。",
        sender: MessageSender.System,
        timestamp: Date.now()
      }]);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSendMessage = async () => {
    if (!inputVal.trim() || isProcessing || gameState !== GameState.Playing) return;

    const userText = inputVal.trim();
    setInputVal('');
    addMessage(userText, MessageSender.User);
    setIsProcessing(true);

    try {
      const response = await judgeQuestion(currentStory, userText);
      if (response === STAMINA_DEPLETED_MSG) {
        addMessage(response, MessageSender.System);
      } else {
        addMessage(response, MessageSender.AI);
      }
    } catch (error) {
      addMessage("發生錯誤，請重試。", MessageSender.System);
    } finally {
      setIsProcessing(false);
      if (window.matchMedia('(min-width: 768px)').matches) {
        inputRef.current?.focus();
      }
    }
  };

  const handleGuessSubmit = async () => {
    if (!guessInput.trim()) return;
    
    setIsGuessModalOpen(false);
    addMessage(`(嘗試猜測) ${guessInput}`, MessageSender.User);
    setIsProcessing(true);
    
    try {
      const evaluation = await evaluateGuess(currentStory, guessInput);
      
      if (evaluation.complete) {
        addMessage(`🎉 恭喜破解！\n\nAI 評語：${evaluation.message}`, MessageSender.AI);
        addMessage(`完整真相：\n${currentStory.answer}`, MessageSender.System);
        setGameState(GameState.Solved);
      } else {
        addMessage(`🤔 還差一點...\n\n提示：${evaluation.message}`, MessageSender.AI);
      }
    } catch (error: any) {
        if (error.message === STAMINA_DEPLETED_MSG) {
          addMessage(STAMINA_DEPLETED_MSG, MessageSender.System);
        } else {
          addMessage("評估過程發生錯誤。", MessageSender.System);
        }
    } finally {
      setIsProcessing(false);
      setGuessInput('');
    }
  };

  const handleRevealAnswer = () => {
    setIsRevealModalOpen(false);
    setGameState(GameState.Revealed);
    addMessage(`真相揭曉：\n${currentStory.answer}`, MessageSender.System);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <div className="flex flex-col h-screen max-w-4xl mx-auto shadow-2xl relative font-sans overflow-hidden bg-slate-900/40 backdrop-blur-sm">
      
      {/* Header */}
      <header className="bg-slate-900/60 backdrop-blur-xl border-b border-white/5 p-4 z-10 flex justify-between items-center sticky top-0 shadow-lg">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2 drop-shadow-md">
            <span className="text-2xl">🐢</span> 海龜湯 AI
          </h1>
          <p className="text-xs text-slate-300 mt-1 max-w-[200px] md:max-w-full truncate flex items-center gap-2 font-medium">
            {currentStory.title} 
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
              currentStory.difficulty === 'Easy' ? 'border-emerald-500/30 text-emerald-300 bg-emerald-500/10' : 
              currentStory.difficulty === 'Medium' ? 'border-amber-500/30 text-amber-300 bg-amber-500/10' : 
              'border-rose-500/30 text-rose-300 bg-rose-500/10'
            }`}>
              {currentStory.difficulty}
            </span>
          </p>
        </div>
        <button 
          onClick={() => setIsStoryModeModalOpen(true)}
          className="text-sm bg-indigo-600/20 hover:bg-indigo-600/40 text-indigo-100 border border-indigo-500/30 px-4 py-2 rounded-full transition-all shadow-lg shadow-indigo-500/10 flex items-center gap-1.5 backdrop-blur-md"
        >
          <span className="text-xs">🥣</span> 換一碗湯
        </button>
      </header>

      {/* Chat Area */}
      <div 
        ref={chatContainerRef}
        className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6 scroll-smooth"
      >
        <div className="space-y-2 pb-4">
          {messages.map((msg) => (
            <ChatMessage key={msg.id} message={msg} />
          ))}
          
          {/* Typing Indicator */}
          {isProcessing && (
            <div className="flex w-full justify-start animate-fade-in mt-4 pl-1">
               <div className="w-10 h-10 rounded-2xl bg-slate-800 flex items-center justify-center mr-3 flex-shrink-0 shadow-lg border border-slate-700">
                 <span className="text-lg">🐢</span>
               </div>
              <div className="bg-slate-800/60 backdrop-blur-md text-slate-400 py-3 px-5 rounded-2xl rounded-tl-sm border border-white/5 flex items-center gap-1.5 h-[52px]">
                <div className="w-2 h-2 bg-emerald-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                <div className="w-2 h-2 bg-emerald-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                <div className="w-2 h-2 bg-emerald-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Controls Area - Sticky Bottom */}
      <div className="bg-slate-900/60 backdrop-blur-xl border-t border-white/5 p-3 md:p-5 z-10 pb-6 md:pb-8">
        
        {/* Action Buttons Row */}
        <div className="flex gap-3 mb-4 justify-center">
          <button
            onClick={() => setIsGuessModalOpen(true)}
            disabled={gameState !== GameState.Playing || isProcessing}
            className="flex-1 max-w-[180px] bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-50 disabled:cursor-not-allowed text-white py-2.5 px-4 rounded-xl font-bold text-sm transition-all shadow-lg hover:shadow-emerald-500/25 active:scale-95 flex items-center justify-center gap-2 border border-white/10"
          >
            <span>🕵️</span> 我知道答案了
          </button>
          <button
            onClick={() => setIsRevealModalOpen(true)}
            disabled={gameState !== GameState.Playing}
            className="flex-1 max-w-[140px] bg-slate-800/60 hover:bg-slate-700/60 disabled:opacity-50 text-slate-300 py-2.5 px-4 rounded-xl font-medium text-sm transition-all border border-white/5 hover:border-white/10 flex items-center justify-center gap-2"
          >
            <span>🔓</span> 看解答
          </button>
        </div>

        {/* Input Row */}
        <div className="relative flex items-center gap-2 max-w-3xl mx-auto">
          <input
            ref={inputRef}
            type="text"
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={gameState === GameState.Playing ? "問一個是非題 (例如：是意外嗎？)" : "本局已結束"}
            disabled={gameState !== GameState.Playing || isProcessing}
            className="w-full bg-slate-950/60 text-white border border-slate-700 rounded-full py-4 pl-6 pr-14 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500/50 transition-all disabled:opacity-50 placeholder-slate-500 backdrop-blur-sm shadow-inner"
          />
          <button
            onClick={handleSendMessage}
            disabled={!inputVal.trim() || isProcessing || gameState !== GameState.Playing}
            className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center bg-purple-600 hover:bg-purple-500 disabled:bg-slate-700/50 disabled:text-slate-500 text-white rounded-full transition-all shadow-lg shadow-purple-900/30"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 ml-0.5">
              <path d="M3.478 2.405a.75.75 0 00-.926.94l2.432 7.905H13.5a.75.75 0 010 1.5H4.984l-2.432 7.905a.75.75 0 00.926.94 60.519 60.519 0 0018.445-8.986.75.75 0 000-1.218A60.517 60.517 0 003.478 2.405z" />
            </svg>
          </button>
        </div>
      </div>

      {/* Guess Modal */}
      <Modal
        isOpen={isGuessModalOpen}
        onClose={() => setIsGuessModalOpen(false)}
        title="提交完整猜測"
      >
        <p className="text-slate-300 text-sm mb-4 leading-relaxed">
          請將您推理出的完整故事寫下來。<br/>
          AI 裁判會評估您的答案是否涵蓋了核心真相 (動機、手法、關鍵轉折)。
        </p>
        <textarea
          value={guessInput}
          onChange={(e) => setGuessInput(e.target.value)}
          placeholder="真相是..."
          className="w-full h-32 bg-slate-950/50 border border-slate-600 rounded-xl p-4 text-white focus:border-purple-500 focus:outline-none resize-none mb-4 shadow-inner"
        />
        <div className="flex justify-end gap-3">
          <button
            onClick={() => setIsGuessModalOpen(false)}
            className="px-4 py-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-colors"
          >
            再想想
          </button>
          <button
            onClick={handleGuessSubmit}
            disabled={!guessInput.trim()}
            className="px-5 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-medium disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-purple-500/20"
          >
            提交答案
          </button>
        </div>
      </Modal>

      {/* Reveal Modal */}
      <Modal
        isOpen={isRevealModalOpen}
        onClose={() => setIsRevealModalOpen(false)}
        title="確定要看解答嗎？"
      >
        <div className="flex flex-col items-center text-center space-y-4">
          <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center text-red-500 text-3xl mb-2 border border-red-500/20">
            ⚠️
          </div>
          <p className="text-slate-300">
            查看解答將會直接結束本回合遊戲。<br/>
            真相一旦揭曉，就無法回頭囉！
          </p>
          <div className="flex gap-3 w-full mt-4">
            <button
              onClick={() => setIsRevealModalOpen(false)}
              className="flex-1 px-4 py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white transition-colors border border-white/5"
            >
              繼續推理
            </button>
            <button
              onClick={handleRevealAnswer}
              className="flex-1 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-medium transition-colors shadow-lg shadow-red-900/20"
            >
              顯示真相
            </button>
          </div>
        </div>
      </Modal>

      {/* Story Mode Selection Modal */}
      <Modal
        isOpen={isStoryModeModalOpen}
        onClose={() => setIsStoryModeModalOpen(false)}
        title="選擇湯底來源"
      >
         <div className="grid grid-cols-1 gap-4">
            <button 
              onClick={handleSelectClassicStory}
              className="relative group p-4 rounded-2xl border border-slate-700 bg-slate-800/80 hover:bg-slate-700 transition-all text-left shadow-lg hover:shadow-xl"
            >
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-blue-500/20 flex items-center justify-center text-2xl border border-blue-500/30">
                  📖
                </div>
                <div>
                   <h4 className="text-white font-bold text-lg group-hover:text-blue-300 transition-colors">經典題庫</h4>
                   <p className="text-slate-400 text-xs mt-1 leading-relaxed">
                     從預設的精選海龜湯中隨機挑選。<br/>
                     <span className="text-emerald-400">✨ 不消耗 AI 額度 (省流)</span>
                   </p>
                </div>
              </div>
            </button>

            <button 
              onClick={handleSelectAIStory}
              className="relative group p-4 rounded-2xl border border-purple-500/40 bg-gradient-to-br from-purple-900/30 to-indigo-900/30 hover:from-purple-900/50 hover:to-indigo-900/50 transition-all text-left shadow-lg hover:shadow-purple-500/10"
            >
              <div className="absolute top-3 right-3 px-2 py-0.5 bg-gradient-to-r from-purple-600 to-indigo-600 text-white text-[10px] font-bold rounded-full uppercase tracking-wider shadow-md">
                AI Powered
              </div>
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-purple-500/20 flex items-center justify-center text-2xl border border-purple-500/30">
                  🤖
                </div>
                <div>
                   <h4 className="text-white font-bold text-lg group-hover:text-purple-300 transition-colors">AI 主廚特製</h4>
                   <p className="text-slate-400 text-xs mt-1 leading-relaxed">
                     由 Gemini AI 即時生成獨一無二的謎題。<br/>
                     <span className="text-purple-300">🎲 每次都是全新體驗</span>
                   </p>
                </div>
              </div>
            </button>
         </div>
      </Modal>

    </div>
  );
};

export default App;