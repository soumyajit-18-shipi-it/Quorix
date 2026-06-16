"use client";

import React, { useEffect } from 'react';
import Sidebar from '@/components/Sidebar';
import Header from '@/components/Header';
import PdfUpload from '@/components/PdfUpload';
import DocExplorer from '@/components/DocExplorer';
import ChatWindow from '@/components/ChatWindow';
import SettingsPanel from '@/components/SettingsPanel';
import ExplainabilityPanel from '@/components/ExplainabilityPanel';
import { useStore } from '@/store/useStore';
import { motion, AnimatePresence } from 'framer-motion';
import { fadeIn, slideUp, floatCard } from '@/animations';
import { 
  FileText, Database, ShieldAlert, Sparkles, Clock, 
  ArrowRight, Layers, HelpCircle, HardDrive, Play, Cpu
} from 'lucide-react';

export default function Home() {
  const documents = useStore((state) => state.documents);
  const currentDocument = useStore((state) => state.currentDocument);
  const activeSettingsTab = useStore((state) => state.activeSettingsTab);
  const fetchDocuments = useStore((state) => state.fetchDocuments);
  const fetchStats = useStore((state) => state.fetchStats);
  const fetchModels = useStore((state) => state.fetchModels);
  const fetchConversations = useStore((state) => state.fetchConversations);
  const selectConversation = useStore((state) => state.selectConversation);
  const systemStats = useStore((state) => state.systemStats);
  const models = useStore((state) => state.models);

  useEffect(() => {
    fetchDocuments();
    fetchStats();
    fetchModels();
    fetchConversations();
  }, []);

  const totalSections = documents.reduce((acc, doc) => acc + doc.section_count, 0);
  const totalWords = documents.reduce((acc, doc) => acc + doc.word_count, 0);
  
  // Find current active model name
  const activeModel = models.find(m => m.id === systemStats?.active_model_id);

  // Helper format file sizes
  const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const handleOpenDoc = async (doc: any) => {
    await selectConversation('');
    useStore.setState({ currentDocument: doc, activeSettingsTab: 'explorer' });
    const res = await fetch(`http://127.0.0.1:8000/document/${doc.id}`);
    const data = await res.json();
    useStore.setState({
      currentDocSections: data.sections,
      currentDocTree: data.tree
    });
  };

  const renderActiveView = () => {
    if (activeSettingsTab === 'settings') {
      return <SettingsPanel key="settings" />;
    }
    
    if (activeSettingsTab === 'chat') {
      return (
        <motion.div
          key="chat-history-view"
          variants={fadeIn}
          initial="hidden"
          animate="visible"
          className="flex-1 flex overflow-hidden h-full"
        >
          <div className="flex-1 flex flex-col overflow-hidden h-full border-r border-[#2C2E39]">
            {/* If a document is selected, chat with it, otherwise chat with the first document or show message */}
            {documents.length > 0 ? (
              <ChatWindow activeDocumentId={currentDocument?.id || documents[0].id} />
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-[#B7BBC7] p-8 text-center max-w-sm mx-auto">
                <ShieldAlert size={40} className="text-[#2C2E39] mb-3" />
                <h4 className="text-sm font-semibold text-white">No PDF Documents Available</h4>
                <p className="text-xs mt-1 leading-relaxed">
                  Please upload a PDF document on the Dashboard before starting a Chat session, so the system can retrieve contextual answers.
                </p>
                <button
                  onClick={() => useStore.setState({ activeSettingsTab: 'general' })}
                  className="mt-4 px-4 py-2 bg-[#D8125B] text-white text-xs font-semibold rounded-xl hover:bg-fuchsia-600 transition-colors"
                >
                  Go to Dashboard
                </button>
              </div>
            )}
          </div>
          <div className="w-80 overflow-y-auto bg-[#1c1d26] h-full shrink-0 flex flex-col">
            <ExplainabilityPanel />
          </div>
        </motion.div>
      );
    }
    
    if (activeSettingsTab === 'explorer' && currentDocument) {
      return <DocExplorer key="explorer" />;
    }

    // Default: Dashboard view
    return (
      <motion.div
        key="dashboard"
        variants={fadeIn}
        initial="hidden"
        animate="visible"
        exit="exit"
        className="flex-1 overflow-y-auto p-8 flex flex-col gap-8 relative z-10"
      >
        {/* Welcome Section */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h2 className="text-2xl font-bold text-white tracking-wide flex items-center gap-2">
              Welcome to Quorix <Sparkles size={20} className="text-fuchsia-400 animate-pulse" />
            </h2>
            <p className="text-xs text-[#B7BBC7]">
              Local-first document extraction and Q&A engine. Embeddings-free, privacy-preserving, hierarchical semantic parsing.
            </p>
          </div>
        </div>

        {/* Statistics cards grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {/* Card 1: Documents count */}
          <motion.div
            variants={floatCard}
            whileHover="whileHover"
            className="rounded-3xl border border-[#2C2E39] bg-[#23252E]/30 backdrop-blur-md p-5 flex flex-col gap-2 transition-all cursor-default"
          >
            <div className="w-9 h-9 rounded-xl bg-[#23252E] flex items-center justify-center text-fuchsia-400 border border-[#2C2E39]">
              <FileText size={16} />
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] text-[#B7BBC7] uppercase font-bold tracking-wider">Total Documents</span>
              <span className="text-2xl font-bold text-white font-mono mt-0.5">{documents.length}</span>
            </div>
          </motion.div>

          {/* Card 2: Sections count */}
          <motion.div
            variants={floatCard}
            whileHover="whileHover"
            className="rounded-3xl border border-[#2C2E39] bg-[#23252E]/30 backdrop-blur-md p-5 flex flex-col gap-2 transition-all cursor-default"
          >
            <div className="w-9 h-9 rounded-xl bg-[#23252E] flex items-center justify-center text-blue-400 border border-[#2C2E39]">
              <Layers size={16} />
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] text-[#B7BBC7] uppercase font-bold tracking-wider">Extracted Sections</span>
              <span className="text-2xl font-bold text-white font-mono mt-0.5">{totalSections}</span>
            </div>
          </motion.div>

          {/* Card 3: Words count */}
          <motion.div
            variants={floatCard}
            whileHover="whileHover"
            className="rounded-3xl border border-[#2C2E39] bg-[#23252E]/30 backdrop-blur-md p-5 flex flex-col gap-2 transition-all cursor-default"
          >
            <div className="w-9 h-9 rounded-xl bg-[#23252E] flex items-center justify-center text-green-400 border border-[#2C2E39]">
              <Database size={16} />
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] text-[#B7BBC7] uppercase font-bold tracking-wider">Words Indexed</span>
              <span className="text-2xl font-bold text-white font-mono mt-0.5">{totalWords.toLocaleString()}</span>
            </div>
          </motion.div>

          {/* Card 4: Model loading stats */}
          <motion.div
            variants={floatCard}
            whileHover="whileHover"
            onClick={() => useStore.setState({ activeSettingsTab: 'settings' })}
            className="rounded-3xl border border-[#2C2E39] bg-[#23252E]/30 backdrop-blur-md p-5 flex flex-col gap-2 transition-all cursor-pointer group"
          >
            <div className="w-9 h-9 rounded-xl bg-[#23252E] flex items-center justify-center text-[#D8125B] border border-[#2C2E39] group-hover:bg-[#D8125B]/20 transition-all">
              <Cpu size={16} />
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] text-[#B7BBC7] uppercase font-bold tracking-wider">Active LLM Model</span>
              <span className="text-sm font-bold text-white truncate mt-1">
                {systemStats?.is_model_loaded && activeModel ? activeModel.name : 'No model loaded'}
              </span>
            </div>
          </motion.div>
        </div>

        {/* Main Content Dashboard Split */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Left: PDF Upload Zone */}
          <div className="lg:col-span-1 flex flex-col gap-4">
            <h3 className="text-xs font-bold text-[#B7BBC7] uppercase tracking-wider">
              Upload PDF File
            </h3>
            <PdfUpload />
          </div>

          {/* Right: Recent Documents Table */}
          <div className="lg:col-span-2 flex flex-col gap-4">
            <h3 className="text-xs font-bold text-[#B7BBC7] uppercase tracking-wider">
              Recent Indexed Documents
            </h3>
            
            <div className="rounded-3xl border border-[#2C2E39] bg-[#23252E]/20 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#2C2E39] bg-[#23252E]/40 text-[#B7BBC7] text-xs font-semibold uppercase tracking-wider">
                      <th className="py-4 px-5">Filename</th>
                      <th className="py-4 px-5">Pages</th>
                      <th className="py-4 px-5">Size</th>
                      <th className="py-4 px-5">Indexed Sections</th>
                      <th className="py-4 px-5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {documents.map((doc) => (
                      <tr 
                        key={doc.id}
                        className="border-b border-[#2C2E39]/40 hover:bg-[#23252E]/30 text-sm text-[#FFFFFF]/90 transition-all group"
                      >
                        <td className="py-3.5 px-5 font-medium truncate max-w-[180px] md:max-w-[280px]">
                          <div className="flex items-center gap-2.5">
                            <FileText size={15} className="text-[#D8125B]" />
                            <span className="truncate">{doc.filename}</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-5 font-mono text-xs">{doc.pages}</td>
                        <td className="py-3.5 px-5 font-mono text-xs">{formatSize(doc.file_size)}</td>
                        <td className="py-3.5 px-5 font-mono text-xs">{doc.section_count}</td>
                        <td className="py-3.5 px-5 text-right">
                          <button
                            onClick={() => handleOpenDoc(doc)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#23252E] hover:bg-[#D8125B] text-xs font-semibold text-white rounded-xl border border-[#2C2E39] hover:border-transparent transition-all cursor-pointer glow-primary-hover"
                          >
                            <span>Open</span>
                            <ArrowRight size={12} className="group-hover:translate-x-0.5 transition-transform" />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {documents.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-12 text-center text-sm text-[#B7BBC7] italic">
                          No document index found. Drag and drop a PDF on the left to start.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

      </motion.div>
    );
  };

  return (
    <main className="h-screen w-screen flex overflow-hidden bg-[#17181F] text-white">
      {/* Background Animated Blobs */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-[450px] h-[450px] rounded-full bg-gradient-to-tr from-[#D8125B] to-purple-800 blur-[120px] opacity-10 blob-1" />
        <div className="absolute bottom-1/4 right-1/4 w-[500px] h-[500px] rounded-full bg-gradient-to-br from-indigo-800 to-[#D8125B] blur-[150px] opacity-[0.08] blob-2" />
      </div>

      {/* Sidebar Component */}
      <Sidebar />

      {/* Main Container */}
      <div className="flex-1 flex flex-col overflow-hidden h-full z-10">
        <Header />
        
        {/* Active Content view */}
        <div className="flex-1 flex overflow-hidden h-full">
          <AnimatePresence mode="wait">
            {renderActiveView()}
          </AnimatePresence>
        </div>
      </div>
    </main>
  );
}
