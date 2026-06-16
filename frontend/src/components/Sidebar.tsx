"use client";

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore } from '@/store/useStore';
import { 
  FileText, MessageSquare, Settings, ChevronLeft, ChevronRight, 
  Trash2, Pin, Database, Plus, Home, Cpu, BarChart2
} from 'lucide-react';
import { sidebarTransition } from '@/animations';

export default function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const [editingChatId, setEditingChatId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  
  const documents = useStore((state) => state.documents);
  const currentDocument = useStore((state) => state.currentDocument);
  const conversations = useStore((state) => state.conversations);
  const currentConversationId = useStore((state) => state.currentConversationId);
  const systemStats = useStore((state) => state.systemStats);
  const fetchDocuments = useStore((state) => state.fetchDocuments);
  const fetchConversations = useStore((state) => state.fetchConversations);
  const fetchStats = useStore((state) => state.fetchStats);
  const deleteDocument = useStore((state) => state.deleteDocument);
  const deleteConversation = useStore((state) => state.deleteConversation);
  const renameConversation = useStore((state) => state.renameConversation);
  const pinConversation = useStore((state) => state.pinConversation);
  const selectConversation = useStore((state) => state.selectConversation);
  const createConversation = useStore((state) => state.createConversation);
  const activeSettingsTab = useStore((state) => state.activeSettingsTab);
  const setStore = (val: any) => useStore.setState(val);

  // Initial fetch
  useEffect(() => {
    fetchDocuments();
    fetchConversations();
    fetchStats();
    
    // Poll stats every 5 seconds
    const interval = setInterval(() => {
      fetchStats();
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleCreateChat = async () => {
    const id = await createConversation();
    if (id) {
      setStore({ activeSettingsTab: 'chat' });
    }
  };

  const handleStartRename = (id: string, title: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingChatId(id);
    setEditTitle(title);
  };

  const handleSaveRename = async (id: string) => {
    if (editTitle.trim()) {
      await renameConversation(id, editTitle);
    }
    setEditingChatId(null);
  };

  const handleKeyDown = (id: string, e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSaveRename(id);
    } else if (e.key === 'Escape') {
      setEditingChatId(null);
    }
  };

  return (
    <motion.aside
      animate={{ width: collapsed ? 76 : 280 }}
      transition={sidebarTransition}
      className="h-screen bg-[#17181F] border-r border-[#2C2E39] flex flex-col relative z-20 overflow-hidden"
    >
      {/* Sidebar Header */}
      <div className="p-5 flex items-center justify-between border-b border-[#2C2E39] h-16 shrink-0">
        <AnimatePresence mode="wait">
          {!collapsed && (
            <motion.div
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              className="flex items-center gap-3 cursor-pointer"
              onClick={() => setStore({ currentDocument: null, activeSettingsTab: 'general' })}
            >
              <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-[#D8125B] to-purple-600 flex items-center justify-center font-bold text-white shadow-[0_0_15px_rgba(216,18,91,0.5)]">
                Q
              </div>
              <span className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white via-white to-[#D8125B] tracking-wider text-glow">
                QUORIX
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {collapsed && (
          <div 
            className="w-8 h-8 rounded-lg bg-gradient-to-tr from-[#D8125B] to-purple-600 flex items-center justify-center font-bold text-white shadow-[0_0_10px_rgba(216,18,91,0.5)] cursor-pointer"
            onClick={() => setCollapsed(false)}
          >
            Q
          </div>
        )}

        <button 
          onClick={() => setCollapsed(!collapsed)}
          className="w-6 h-6 rounded-full bg-[#23252E] hover:bg-[#2C2E39] flex items-center justify-center border border-[#2C2E39] text-[#B7BBC7] hover:text-white transition-colors absolute -right-3 top-5"
        >
          {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>
      </div>

      {/* Sidebar Menu / Core Navigation */}
      <div className="px-3 py-4 flex flex-col gap-1 border-b border-[#2C2E39] shrink-0">
        <button
          onClick={() => setStore({ currentDocument: null, activeSettingsTab: 'general' })}
          className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all ${
            currentDocument === null && activeSettingsTab === 'general'
              ? 'bg-[#23252E] text-white border border-l-2 border-[#D8125B]'
              : 'text-[#B7BBC7] hover:text-white hover:bg-[#23252E]/40'
          }`}
        >
          <Home size={18} className="text-[#D8125B]" />
          {!collapsed && <span className="text-sm font-medium">Dashboard</span>}
        </button>

        <button
          onClick={() => handleCreateChat()}
          className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-[#B7BBC7] hover:text-white hover:bg-[#23252E]/40 transition-all"
        >
          <Plus size={18} className="text-fuchsia-400" />
          {!collapsed && <span className="text-sm font-medium">New Chat</span>}
        </button>
      </div>

      {/* Main Content Area: Documents and Chats */}
      <div className="flex-1 overflow-y-auto px-3 py-4 flex flex-col gap-6">
        
        {/* Document section */}
        <div>
          {!collapsed && (
            <div className="px-3 mb-2 flex items-center justify-between text-xs font-semibold text-[#B7BBC7] uppercase tracking-wider">
              <span>Documents</span>
              <span className="bg-[#2C2E39] text-white px-1.5 py-0.5 rounded-full text-[10px]">
                {documents.length}
              </span>
            </div>
          )}
          
          <div className="flex flex-col gap-1">
            {documents.map((doc) => (
              <div
                key={doc.id}
                onClick={async () => {
                  await selectConversation('');
                  // Fetch doc details to open Explorer
                  useStore.setState({ currentDocument: doc, activeSettingsTab: 'explorer' });
                  const res = await fetch(`http://127.0.0.1:8000/document/${doc.id}`);
                  const data = await res.json();
                  useStore.setState({
                    currentDocSections: data.sections,
                    currentDocTree: data.tree
                  });
                }}
                className={`group flex items-center justify-between px-3 py-2 rounded-xl text-left cursor-pointer transition-all ${
                  currentDocument?.id === doc.id
                    ? 'bg-[#23252E] text-white border border-[#D8125B]/30'
                    : 'text-[#B7BBC7] hover:bg-[#23252E]/50 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5 overflow-hidden">
                  <FileText size={16} className={currentDocument?.id === doc.id ? 'text-[#D8125B]' : 'text-[#B7BBC7]'} />
                  {!collapsed && (
                    <div className="overflow-hidden">
                      <p className="text-sm font-medium truncate">{doc.filename}</p>
                      <p className="text-[10px] text-[#B7BBC7]/70 truncate">{doc.pages} pages</p>
                    </div>
                  )}
                </div>
                {!collapsed && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (confirm('Delete this document and all extracted sections?')) {
                        deleteDocument(doc.id);
                      }
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1 hover:bg-[#2C2E39] rounded text-red-400 hover:text-red-300 transition-all"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            ))}
            {documents.length === 0 && !collapsed && (
              <p className="text-xs text-[#B7BBC7]/50 px-3 py-2 italic">No PDFs uploaded.</p>
            )}
          </div>
        </div>

        {/* Chats section */}
        <div>
          {!collapsed && (
            <div className="px-3 mb-2 flex items-center justify-between text-xs font-semibold text-[#B7BBC7] uppercase tracking-wider">
              <span>Chats History</span>
            </div>
          )}
          
          <div className="flex flex-col gap-1">
            {conversations.map((chat) => (
              <div
                key={chat.id}
                onClick={async () => {
                  await selectConversation(chat.id);
                  useStore.setState({ activeSettingsTab: 'chat' });
                }}
                className={`group flex items-center justify-between px-3 py-2 rounded-xl text-left cursor-pointer transition-all ${
                  currentConversationId === chat.id
                    ? 'bg-[#23252E] text-white border border-l-2 border-fuchsia-600'
                    : 'text-[#B7BBC7] hover:bg-[#23252E]/50 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5 overflow-hidden flex-1">
                  <MessageSquare size={16} className={currentConversationId === chat.id ? 'text-fuchsia-400' : 'text-[#B7BBC7]'} />
                  {!collapsed && (
                    <div className="overflow-hidden flex-1">
                      {editingChatId === chat.id ? (
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          onBlur={() => handleSaveRename(chat.id)}
                          onKeyDown={(e) => handleKeyDown(chat.id, e)}
                          className="bg-[#17181F] text-sm text-white px-1.5 py-0.5 rounded border border-[#D8125B] focus:outline-none w-full"
                          autoFocus
                          onClick={(e) => e.stopPropagation()}
                        />
                      ) : (
                        <p className="text-sm font-medium truncate">{chat.title}</p>
                      )}
                    </div>
                  )}
                </div>
                
                {!collapsed && editingChatId !== chat.id && (
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        pinConversation(chat.id, !chat.is_pinned);
                      }}
                      className={`p-1 hover:bg-[#2C2E39] rounded ${chat.is_pinned ? 'text-yellow-500' : 'text-[#B7BBC7] hover:text-white'}`}
                    >
                      <Pin size={13} className={chat.is_pinned ? 'fill-yellow-500' : ''} />
                    </button>
                    <button
                      onClick={(e) => handleStartRename(chat.id, chat.title, e)}
                      className="p-1 hover:bg-[#2C2E39] rounded text-[#B7BBC7] hover:text-white"
                    >
                      <Database size={13} />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (confirm('Delete this conversation?')) {
                          deleteConversation(chat.id);
                        }
                      }}
                      className="p-1 hover:bg-[#2C2E39] rounded text-red-400 hover:text-red-300"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                )}
                {chat.is_pinned === 1 && collapsed && (
                  <Pin size={10} className="text-yellow-500 fill-yellow-500 shrink-0" />
                )}
              </div>
            ))}
            {conversations.length === 0 && !collapsed && (
              <p className="text-xs text-[#B7BBC7]/50 px-3 py-2 italic">No chat history.</p>
            )}
          </div>
        </div>
      </div>

      {/* Footer Area: Stats & Model loading */}
      <div className="p-4 border-t border-[#2C2E39] bg-[#1a1b24] shrink-0">
        <AnimatePresence mode="wait">
          {!collapsed ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col gap-3"
            >
              {/* RAM Usage Indicator */}
              {systemStats && (
                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-xs text-[#B7BBC7]">
                    <div className="flex items-center gap-1">
                      <Cpu size={13} className="text-[#D8125B]" />
                      <span>Local RAM Usage</span>
                    </div>
                    <span>{systemStats.ram.used_gb} / {systemStats.ram.total_gb} GB</span>
                  </div>
                  <div className="h-2 w-full bg-[#23252E] rounded-full overflow-hidden border border-[#2C2E39]">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${systemStats.ram.percent}%` }}
                      className={`h-full rounded-full ${
                        systemStats.ram.percent > 85 
                          ? 'bg-red-500' 
                          : systemStats.ram.percent > 65 
                          ? 'bg-yellow-500' 
                          : 'bg-gradient-to-r from-fuchsia-600 to-[#D8125B]'
                      }`}
                    />
                  </div>
                </div>
              )}

              {/* Settings navigation */}
              <button
                onClick={() => setStore({ currentDocument: null, activeSettingsTab: 'settings' })}
                className={`flex items-center justify-between w-full px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                  activeSettingsTab === 'settings'
                    ? 'bg-[#23252E] text-white border border-[#D8125B]/20'
                    : 'text-[#B7BBC7] hover:bg-[#23252E]/60 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Settings size={16} />
                  <span>Settings & LLMs</span>
                </div>
                {systemStats?.is_model_loaded && (
                  <span className="w-2.5 h-2.5 bg-green-500 rounded-full glow-primary animate-pulse" />
                )}
              </button>
            </motion.div>
          ) : (
            <div className="flex flex-col gap-4 items-center">
              {systemStats && (
                <div 
                  className="w-8 h-8 rounded-full border-2 border-fuchsia-600/30 flex items-center justify-center relative cursor-help"
                  title={`RAM: ${systemStats.ram.percent}% Used`}
                >
                  <span className="text-[9px] font-bold text-fuchsia-400">{systemStats.ram.percent}%</span>
                </div>
              )}
              <button
                onClick={() => setStore({ currentDocument: null, activeSettingsTab: 'settings' })}
                className={`p-2 rounded-lg ${
                  activeSettingsTab === 'settings' ? 'bg-[#23252E] text-white' : 'text-[#B7BBC7] hover:bg-[#23252E]'
                }`}
              >
                <Settings size={18} />
              </button>
            </div>
          )}
        </AnimatePresence>
      </div>
    </motion.aside>
  );
}
