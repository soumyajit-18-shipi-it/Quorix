"use client";

import React, { useState, useRef, useEffect } from 'react';
import { useStore, Message } from '@/store/useStore';
import { 
  Send, Square, RotateCcw, AlertTriangle, User, Bot, 
  Copy, Check, FileText, Sparkles, CornerDownLeft
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { buttonClick, fadeIn, itemSlide } from '@/animations';

interface ChatWindowProps {
  activeDocumentId: string;
}

export default function ChatWindow({ activeDocumentId }: ChatWindowProps) {
  const [input, setInput] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  
  const messages = useStore((state) => state.messages);
  const isGenerating = useStore((state) => state.isGenerating);
  const streamingText = useStore((state) => state.streamingText);
  const sendMessage = useStore((state) => state.sendMessage);
  const stopGeneration = useStore((state) => state.stopGeneration);
  const systemStats = useStore((state) => state.systemStats);
  const currentConversationId = useStore((state) => state.currentConversationId);
  const selectConversation = useStore((state) => state.selectConversation);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll on new messages or streaming updates
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, streamingText, isGenerating]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isGenerating) return;
    
    const query = input;
    setInput('');
    await sendMessage(activeDocumentId, query);
  };

  const handleRegenerate = async () => {
    // Find the last user message
    const userMsgs = messages.filter(m => m.role === 'user');
    if (userMsgs.length === 0) return;
    const lastUserQuery = userMsgs[userMsgs.length - 1].content;
    
    // Call send message again
    await sendMessage(activeDocumentId, lastUserQuery);
  };

  const handleCopyCode = (code: string, id: string) => {
    navigator.clipboard.writeText(code);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Simple Markdown & Code Block renderer
  const renderMessageContent = (content: string, msgId: string) => {
    if (!content) return null;
    
    const parts = content.split(/(```[\s\S]*?```)/g);
    
    return parts.map((part, index) => {
      // Check if it's a code block
      if (part.startsWith('```')) {
        const lines = part.split('\n');
        const firstLine = lines[0].replace('```', '').trim();
        const language = firstLine || 'code';
        const codeContent = lines.slice(1, -1).join('\n');
        const blockId = `${msgId}-code-${index}`;
        
        return (
          <div key={index} className="my-4 rounded-xl overflow-hidden border border-[#2C2E39] bg-[#121318] max-w-full">
            <div className="flex justify-between items-center bg-[#1c1d26] px-4 py-1.5 text-[10px] font-semibold text-[#B7BBC7] border-b border-[#2C2E39]">
              <span className="uppercase">{language}</span>
              <button
                onClick={() => handleCopyCode(codeContent, blockId)}
                className="flex items-center gap-1 hover:text-white transition-colors cursor-pointer"
              >
                {copiedId === blockId ? (
                  <>
                    <Check size={11} className="text-green-400" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy size={11} />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
            <pre className="p-4 overflow-x-auto text-xs font-mono text-white/90 leading-relaxed">
              <code>{codeContent}</code>
            </pre>
          </div>
        );
      }
      
      // Inline Markdown replacement (bold, code tags, bullet points)
      let parsed = part;
      // 1. Bullet list items
      parsed = parsed.replace(/^\s*[-*+]\s+(.+)$/gm, '<li class="ml-4 list-disc pl-1 my-1 text-white/90">$1</li>');
      // Wrap consecutive <li> in <ul>
      parsed = parsed.replace(/(<li.*?>[\s\S]*?<\/li>)/g, '<ul class="my-2">$1</ul>');
      
      // 2. Bold tags
      parsed = parsed.replace(/\*\*(.*?)\*\*/g, '<strong class="text-white font-bold">$1</strong>');
      
      // 3. Inline code
      parsed = parsed.replace(/`(.*?)`/g, '<code class="bg-[#121318] text-fuchsia-300 px-1 py-0.5 rounded font-mono text-[11px] border border-[#2C2E39]/40">$1</code>');
      
      return (
        <span 
          key={index} 
          className="text-sm text-[#FFFFFF]/90 leading-relaxed font-sans block whitespace-pre-wrap"
          dangerouslySetInnerHTML={{ __html: parsed }}
        />
      );
    });
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden h-full bg-[#17181F] relative">
      
      {/* 1. Chat Header Info */}
      {!systemStats?.is_model_loaded && (
        <div className="bg-yellow-500/10 border-b border-yellow-500/20 px-6 py-2.5 flex items-center gap-2.5 text-xs text-yellow-200 shrink-0">
          <AlertTriangle size={14} className="text-yellow-500" />
          <span>
            No local LLM model loaded. Please go to <strong>Settings</strong> to load a model before querying.
          </span>
        </div>
      )}

      {/* 2. Messages List */}
      <div className="flex-1 overflow-y-auto px-6 py-6 flex flex-col gap-6">
        {messages.length === 0 && !streamingText && (
          <div className="flex-1 flex flex-col items-center justify-center text-center text-[#B7BBC7] max-w-md mx-auto py-12">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, duration: 15, ease: 'linear' }}
              className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#D8125B]/20 to-purple-600/10 border border-[#D8125B]/30 flex items-center justify-center mb-4 text-[#D8125B]"
            >
              <Sparkles size={22} className="text-[#D8125B]" />
            </motion.div>
            <h3 className="text-base font-bold text-white mb-2">Local Document Assistant</h3>
            <p className="text-xs text-[#B7BBC7]/80 leading-relaxed">
              Ask any question about the document. Quorix will extract section titles, prompt the lightweight LLM to identify the target chapter, retrieve its content, and formulate a localized answer without embeddings.
            </p>
          </div>
        )}

        {/* Render flat messages list */}
        {messages.map((msg) => (
          <motion.div
            key={msg.id}
            variants={itemSlide}
            initial="hidden"
            animate="visible"
            className={`flex gap-4 max-w-3xl ${msg.role === 'user' ? 'self-end flex-row-reverse' : 'self-start'}`}
          >
            {/* Avatar */}
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
              msg.role === 'user'
                ? 'bg-[#23252E] border-[#2C2E39] text-fuchsia-400'
                : 'bg-gradient-to-tr from-[#D8125B]/20 to-purple-800/10 border-[#D8125B]/30 text-[#D8125B]'
            }`}>
              {msg.role === 'user' ? <User size={15} /> : <Bot size={15} />}
            </div>
            
            {/* Message bubble */}
            <div className={`flex flex-col gap-1.5 p-4 rounded-3xl max-w-[85%] md:max-w-[90%] border ${
              msg.role === 'user'
                ? 'bg-[#23252E] border-[#2C2E39] text-white rounded-tr-sm'
                : 'bg-[#23252E]/30 border-[#2C2E39] text-[#FFFFFF]/90 rounded-tl-sm shadow-[0_4px_12px_rgba(0,0,0,0.1)]'
            }`}>
              <div className="flex items-center justify-between gap-4 mb-1">
                <span className="text-[10px] font-bold text-[#B7BBC7]/60 tracking-wide uppercase">
                  {msg.role === 'user' ? 'You' : msg.model_name || 'Assistant'}
                </span>
                <span className="text-[9px] text-[#B7BBC7]/40 font-mono">
                  {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
              
              {renderMessageContent(msg.content, msg.id)}

              {/* Show retrieved section reference if AI message has metadata */}
              {msg.role === 'assistant' && msg.selected_section_title && (
                <div className="mt-3 pt-3 border-t border-[#2C2E39] flex items-center gap-1.5 text-[10px] text-fuchsia-400 font-mono">
                  <FileText size={10} />
                  <span>Based on: {msg.selected_section_title} (Score: {msg.confidence_score})</span>
                </div>
              )}
            </div>
          </motion.div>
        ))}

        {/* Rendering current token stream */}
        {streamingText && (
          <motion.div
            variants={itemSlide}
            initial="hidden"
            animate="visible"
            className="flex gap-4 max-w-3xl self-start"
          >
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-[#D8125B]/20 to-purple-800/10 border-[#D8125B]/30 text-[#D8125B] flex items-center justify-center shrink-0">
              <Bot size={15} />
            </div>
            
            <div className="flex flex-col gap-1.5 p-4 rounded-3xl rounded-tl-sm bg-[#23252E]/30 border-[#2C2E39] text-[#FFFFFF]/90 shadow-[0_4px_12px_rgba(0,0,0,0.1)]">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] font-bold text-[#B7BBC7]/60 uppercase tracking-wide">
                  Streaming LLM Response
                </span>
                <span className="w-1.5 h-1.5 bg-fuchsia-500 rounded-full animate-ping" />
              </div>
              
              {renderMessageContent(streamingText, 'streaming')}
            </div>
          </motion.div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* 3. Message Input Form */}
      <div className="p-4 border-t border-[#2C2E39] bg-[#17181F] shrink-0">
        <form onSubmit={handleSend} className="max-w-3xl mx-auto flex flex-col gap-2">
          <div className="relative flex items-center bg-[#23252E] rounded-2xl border border-[#2C2E39] focus-within:border-[#D8125B]/60 transition-all p-1.5 pr-2.5">
            <input
              type="text"
              placeholder={isGenerating ? "AI is generating a response..." : "Ask about document content..."}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={isGenerating || !systemStats?.is_model_loaded}
              className="bg-transparent text-white placeholder-[#B7BBC7]/60 text-sm outline-none px-4 py-2.5 flex-1 disabled:opacity-50"
            />
            
            <div className="flex items-center gap-2">
              <AnimatePresence>
                {isGenerating ? (
                  <motion.button
                    type="button"
                    key="stop"
                    variants={fadeIn}
                    initial="hidden"
                    animate="visible"
                    exit="exit"
                    onClick={() => stopGeneration()}
                    className="p-2.5 bg-red-600 hover:bg-red-500 text-white rounded-xl cursor-pointer border border-red-500/20"
                    title="Stop generation"
                  >
                    <Square size={14} className="fill-white" />
                  </motion.button>
                ) : (
                  <>
                    {messages.length > 0 && (
                      <motion.button
                        type="button"
                        key="regenerate"
                        variants={fadeIn}
                        initial="hidden"
                        animate="visible"
                        exit="exit"
                        onClick={handleRegenerate}
                        className="p-2.5 bg-[#17181F] border border-[#2C2E39] hover:border-[#D8125B]/30 hover:text-white rounded-xl cursor-pointer text-[#B7BBC7] transition-all"
                        title="Regenerate last response"
                      >
                        <RotateCcw size={14} />
                      </motion.button>
                    )}
                    <motion.button
                      type="submit"
                      disabled={!input.trim() || !systemStats?.is_model_loaded}
                      {...buttonClick}
                      className="p-2.5 bg-[#D8125B] disabled:bg-[#2C2E39] disabled:text-[#B7BBC7]/40 text-white rounded-xl shadow-[0_0_15px_rgba(216,18,91,0.3)] disabled:shadow-none cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Send size={14} />
                    </motion.button>
                  </>
                )}
              </AnimatePresence>
            </div>
          </div>
          <div className="flex justify-between px-3 text-[10px] text-[#B7BBC7]/60">
            <span>Query runs fully locally</span>
            <span className="flex items-center gap-1">
              <CornerDownLeft size={8} /> Enter to send
            </span>
          </div>
        </form>
      </div>
    </div>
  );
}
