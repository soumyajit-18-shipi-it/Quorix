"use client";

import React, { useState, useEffect, useRef } from 'react';
import { Search, Cpu, Database, X, FileText, ArrowRight } from 'lucide-react';
import { useStore } from '@/store/useStore';
import { motion, AnimatePresence } from 'framer-motion';
import { fadeIn, slideUp } from '@/animations';

export default function Header() {
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);
  
  const currentDocument = useStore((state) => state.currentDocument);
  const systemStats = useStore((state) => state.systemStats);
  const models = useStore((state) => state.models);
  const searchResults = useStore((state) => state.searchResults);
  const activeSettingsTab = useStore((state) => state.activeSettingsTab);
  const search = useStore((state) => state.search);
  const clearSearch = useStore((state) => state.clearSearch);
  const fetchStats = useStore((state) => state.fetchStats);
  const fetchModels = useStore((state) => state.fetchModels);
  const selectConversation = useStore((state) => state.selectConversation);

  useEffect(() => {
    fetchStats();
    fetchModels();
  }, []);

  // Get current active model name
  const activeModel = models.find(m => m.id === systemStats?.active_model_id);

  // Trigger search on query change
  useEffect(() => {
    if (query.trim()) {
      const delay = setTimeout(() => {
        search(query);
      }, 300);
      return () => clearTimeout(delay);
    } else {
      clearSearch();
    }
  }, [query]);

  // Focus input when modal opens
  useEffect(() => {
    if (searchOpen && searchInputRef.current) {
      setTimeout(() => searchInputRef.current?.focus(), 100);
    }
  }, [searchOpen]);

  // Shortcut key (Ctrl + K) to open search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleResultClick = async (result: any) => {
    setSearchOpen(false);
    setQuery('');
    clearSearch();
    
    // Select document and navigate
    useStore.setState({ activeSettingsTab: 'explorer' });
    
    const docRes = await fetch(`http://127.0.0.1:8000/document/${result.document_id}`);
    const docData = await docRes.json();
    
    useStore.setState({
      currentDocument: docData.metadata,
      currentDocSections: docData.sections,
      currentDocTree: docData.tree
    });
    
    // Select conversation context empty
    await selectConversation('');
    
    // We can also trigger UI focus on the specific section
    // by setting an active section ID state
    // Let's set a custom key in store for selected section ID
    useStore.setState({ activeSectionId: result.section_id });
  };

  const getPageTitle = () => {
    if (activeSettingsTab === 'settings') return 'Settings & Model Management';
    if (activeSettingsTab === 'chat' && !currentDocument) return 'AI Chat Assistant';
    if (currentDocument) return currentDocument.filename;
    return 'Dashboard';
  };

  return (
    <>
      <header className="h-16 border-b border-[#2C2E39] bg-[#17181F]/80 backdrop-blur-md flex items-center justify-between px-6 shrink-0 relative z-10">
        <div className="flex items-center gap-4">
          <h1 className="text-lg font-bold text-white tracking-wide truncate max-w-[300px] md:max-w-[450px]">
            {getPageTitle()}
          </h1>
          {currentDocument && activeSettingsTab === 'explorer' && (
            <span className="text-xs bg-[#23252E] px-2.5 py-1 rounded-full text-[#B7BBC7] border border-[#2C2E39]">
              Explorer
            </span>
          )}
        </div>

        <div className="flex items-center gap-4">
          {/* Global Search Trigger */}
          <button
            onClick={() => setSearchOpen(true)}
            className="flex items-center gap-3 bg-[#23252E] border border-[#2C2E39] hover:border-[#D8125B]/40 px-3 py-1.5 rounded-full text-sm text-[#B7BBC7] hover:text-white transition-all cursor-pointer w-48 md:w-64"
          >
            <Search size={15} className="text-[#D8125B]" />
            <span className="text-left flex-1 text-xs">Search documents...</span>
            <kbd className="hidden md:inline-block bg-[#17181F] px-1.5 py-0.5 rounded text-[10px] border border-[#2C2E39] font-mono">
              Ctrl+K
            </kbd>
          </button>

          {/* Model Status Indicator */}
          <div className="flex items-center gap-2.5 bg-[#23252E] px-3.5 py-1.5 rounded-full border border-[#2C2E39] text-xs">
            <Cpu size={14} className={systemStats?.is_model_loaded ? 'text-[#D8125B] animate-pulse' : 'text-[#B7BBC7]'} />
            <span className="text-[#B7BBC7] font-medium hidden sm:inline">Model:</span>
            <span className="text-white font-semibold truncate max-w-[120px]">
              {systemStats?.is_model_loaded && activeModel 
                ? activeModel.name 
                : 'No LLM Loaded'}
            </span>
            <span className={`w-2 h-2 rounded-full ${systemStats?.is_model_loaded ? 'bg-green-500 shadow-[0_0_8px_#22c55e]' : 'bg-red-500'}`} />
          </div>
        </div>
      </header>

      {/* Global Search Dialog Modal */}
      <AnimatePresence>
        {searchOpen && (
          <motion.div
            variants={fadeIn}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="fixed inset-0 bg-black/60 backdrop-blur-md z-50 flex items-start justify-center pt-24 px-4"
            onClick={() => {
              setSearchOpen(false);
              setQuery('');
              clearSearch();
            }}
          >
            <motion.div
              variants={slideUp}
              className="bg-[#23252E] w-full max-w-2xl rounded-3xl border border-[#2C2E39] overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.5)] flex flex-col max-h-[500px]"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Input */}
              <div className="flex items-center gap-3 px-5 py-4 border-b border-[#2C2E39]">
                <Search size={18} className="text-[#D8125B]" />
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Search across documents, headings, and sections..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="bg-transparent text-white placeholder-[#B7BBC7]/60 text-base outline-none flex-1"
                />
                <button
                  onClick={() => {
                    setSearchOpen(false);
                    setQuery('');
                    clearSearch();
                  }}
                  className="p-1.5 hover:bg-[#2C2E39] rounded-lg text-[#B7BBC7] hover:text-white transition-colors"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Modal Results */}
              <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-2">
                {searchResults.map((result) => (
                  <div
                    key={result.section_id}
                    onClick={() => handleResultClick(result)}
                    className="flex flex-col gap-1 p-3 rounded-2xl bg-[#17181F]/40 hover:bg-[#17181F]/90 border border-transparent hover:border-[#D8125B]/30 cursor-pointer transition-all group"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs font-semibold text-fuchsia-400">
                        <FileText size={12} />
                        <span dangerouslySetInnerHTML={{ __html: result.highlighted_document }} />
                      </div>
                      <span className="text-[10px] text-[#B7BBC7] bg-[#2C2E39] px-2 py-0.5 rounded-full">
                        Page {result.page_number}
                      </span>
                    </div>
                    
                    <h4 
                      className="text-sm font-bold text-white group-hover:text-fuchsia-300 transition-colors"
                      dangerouslySetInnerHTML={{ __html: result.highlighted_title }}
                    />
                    
                    <p 
                      className="text-xs text-[#B7BBC7] leading-relaxed line-clamp-2"
                      dangerouslySetInnerHTML={{ __html: result.snippet }}
                    />
                  </div>
                ))}

                {query.trim() && searchResults.length === 0 && (
                  <div className="flex flex-col items-center justify-center py-12 text-[#B7BBC7]">
                    <p className="text-sm">No results match "{query}"</p>
                    <p className="text-xs opacity-75">Try checking spelling or typing other keywords.</p>
                  </div>
                )}

                {!query.trim() && (
                  <div className="flex flex-col items-center justify-center py-16 text-[#B7BBC7]/60">
                    <Database size={32} className="mb-2 text-[#2C2E39]" />
                    <p className="text-sm font-medium">Global Indexed Search</p>
                    <p className="text-xs max-w-xs text-center mt-1">
                      Search is fully local. It runs keyword indexing queries over all database documents and section content instantly.
                    </p>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
