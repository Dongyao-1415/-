import React from 'react';
import { Message, MessageSender } from '../types';

interface ChatMessageProps {
  message: Message;
}

export const ChatMessage: React.FC<ChatMessageProps> = ({ message }) => {
  const isUser = message.sender === MessageSender.User;
  const isSystem = message.sender === MessageSender.System;

  // 系統訊息：保持置中，設計更輕量化
  if (isSystem) {
    return (
      <div className="flex justify-center my-6 animate-fade-in px-4">
        <div className="bg-slate-800/60 border border-slate-700/50 backdrop-blur-md text-slate-300 text-xs py-1.5 px-4 rounded-full shadow-lg text-center max-w-full">
          {message.text}
        </div>
      </div>
    );
  }

  return (
    <div className={`flex w-full mb-6 ${isUser ? 'justify-end' : 'justify-start'} animate-slide-up group`}>
      
      {/* AI Avatar (Left) */}
      {!isUser && (
        <div className="flex flex-col items-center mr-3 space-y-1">
          <div className="w-10 h-10 rounded-2xl bg-slate-800 flex items-center justify-center shadow-xl border border-slate-700 relative overflow-hidden group-hover:border-slate-600 transition-colors">
            <div className="absolute inset-0 bg-gradient-to-tr from-emerald-500/10 to-transparent"></div>
            <span className="text-xl relative z-10">🐢</span>
          </div>
        </div>
      )}

      {/* Message Bubble */}
      <div className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} max-w-[80%] md:max-w-[70%]`}>
        {/* Name Label (Optional, adds context) */}
        <span className={`text-[10px] mb-1 px-1 text-slate-500 font-medium ${isUser ? 'mr-1' : 'ml-1'}`}>
          {isUser ? 'You' : 'AI Judge'}
        </span>

        <div
          className={`
            px-5 py-3.5 text-[15px] leading-relaxed shadow-lg backdrop-blur-md border relative transition-all duration-200
            ${isUser 
              ? 'bg-gradient-to-br from-purple-600 to-indigo-600 text-white rounded-2xl rounded-tr-sm border-white/10 shadow-purple-900/20' 
              : 'bg-slate-800/80 text-slate-200 rounded-2xl rounded-tl-sm border-white/5 shadow-black/20 hover:bg-slate-800/90'
            }
          `}
        >
          {message.text}
        </div>
        
        {/* Timestamp */}
        <div className={`text-[10px] mt-1.5 px-1 opacity-40 font-medium ${isUser ? 'text-slate-300' : 'text-slate-500'}`}>
          {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </div>
      </div>

      {/* User Avatar (Right) */}
      {isUser && (
        <div className="flex flex-col items-center ml-3 space-y-1">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-xl border border-white/10 relative overflow-hidden">
            <span className="text-xl text-white relative z-10">👤</span>
          </div>
        </div>
      )}
    </div>
  );
};