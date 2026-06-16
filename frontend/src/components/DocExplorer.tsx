"use client";

import React, { useState, useEffect, useRef } from 'react';
import { useStore, Section } from '@/store/useStore';
import { 
  ChevronDown, ChevronRight, FileText, BookOpen, MessageSquare, 
  Settings as SettingsIcon, Layers, Play, Cpu, RefreshCw, BarChart2,
  Calendar, Info, AlertTriangle, Eye, Gauge, Hash, PlayCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { slideUp, fadeIn } from '@/animations';
import ChatWindow from './ChatWindow';
import ExplainabilityPanel from './ExplainabilityPanel';

export default function DocExplorer() {
  const currentDocument = useStore((state) => state.currentDocument);
  const currentDocTree = useStore((state) => state.currentDocTree);
  const currentDocSections = useStore((state) => state.currentDocSections);
  const fetchDocumentDetails = useStore((state) => state.fetchDocumentDetails);

  const [selectedSection, setSelectedSection] = useState<Section | null>(null);
  const [activeTab, setActiveTab] = useState<'preview' | 'chat'>('preview');

  // Listen to search-triggered section focus
  useEffect(() => {
    const handleStoreChange = () => {
      const activeSectionId = (useStore.getState() as any).activeSectionId;
      if (activeSectionId && currentDocSections.length > 0) {
        const found = currentDocSections.find(s => s.id === activeSectionId);
        if (found) {
          setSelectedSection(found);
          setActiveTab('preview');
          // Clear it
          useStore.setState({ activeSectionId: null } as any);
        }
      }
    };
    
    const unsubscribe = useStore.subscribe(handleStoreChange);
    return () => unsubscribe();
  }, [currentDocSections]);

  // Set default selected section on load
  useEffect(() => {
    if (currentDocTree.length > 0 && !selectedSection) {
      setSelectedSection(currentDocTree[0]);
    }
  }, [currentDocTree]);

  if (!currentDocument) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-[#B7BBC7]">
        <BookOpen size={48} className="text-[#2C2E39] mb-4" />
        <p className="text-sm font-semibold">Select a document from the sidebar to explore.</p>
      </div>
    );
  }

  return (
    <div className="flex-1 flex overflow-hidden bg-[#17181F] h-full">
      {/* 1. Left explorer panel: Section hierarchy tree */}
      <div className="w-72 border-r border-[#2C2E39] flex flex-col bg-[#1c1d26] h-full select-none">
        <div className="p-4 border-b border-[#2C2E39] shrink-0">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#B7BBC7] mb-1">
            Section Explorer
          </h3>
          <p className="text-[10px] text-[#B7BBC7]/60 truncate">
            {currentDocSections.length} headings extracted
          </p>
        </div>
        
        {/* Tree Container */}
        <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-1">
          {currentDocTree.map((node) => (
            <SectionTreeNode
              key={node.id}
              node={node}
              level={0}
              selectedId={selectedSection?.id || null}
              onSelect={(sec) => setSelectedSection(sec)}
            />
          ))}
        </div>
        
        {/* Document Stats Card */}
        <div className="p-3 border-t border-[#2C2E39] bg-[#17181F]/50 shrink-0">
          <div className="rounded-xl bg-[#23252E]/40 border border-[#2C2E39] p-3 text-xs flex flex-col gap-1.5 text-[#B7BBC7]">
            <div className="flex items-center gap-1.5 font-semibold text-white mb-0.5">
              <Info size={13} className="text-[#D8125B]" />
              <span>Document Metadata</span>
            </div>
            <div className="flex justify-between">
              <span>Word count:</span>
              <span className="text-white font-mono">{currentDocument.word_count.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span>Pages:</span>
              <span className="text-white font-mono">{currentDocument.pages}</span>
            </div>
            <div className="flex justify-between">
              <span>Size:</span>
              <span className="text-white font-mono">
                {roundBytes(currentDocument.file_size)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Right Workspace: Split layout for Preview & Chat */}
      <div className="flex-1 flex overflow-hidden h-full">
        {/* Workspace content */}
        <div className="flex-1 flex flex-col overflow-hidden h-full">
          {/* Header tabs */}
          <div className="h-12 border-b border-[#2C2E39] bg-[#17181F] flex items-center justify-between px-6 shrink-0 z-10">
            <div className="flex gap-4">
              <button
                onClick={() => setActiveTab('preview')}
                className={`flex items-center gap-2 h-12 text-xs font-semibold px-2 border-b-2 transition-all ${
                  activeTab === 'preview'
                    ? 'border-[#D8125B] text-white'
                    : 'border-transparent text-[#B7BBC7] hover:text-white'
                }`}
              >
                <Eye size={13} />
                <span>Section Content</span>
              </button>
              <button
                onClick={() => setActiveTab('chat')}
                className={`flex items-center gap-2 h-12 text-xs font-semibold px-2 border-b-2 transition-all ${
                  activeTab === 'chat'
                    ? 'border-[#D8125B] text-white'
                    : 'border-transparent text-[#B7BBC7] hover:text-white'
                }`}
              >
                <MessageSquare size={13} />
                <span>Interactive Q&A Chat</span>
              </button>
            </div>
            {selectedSection && (
              <span className="text-[10px] text-fuchsia-400 font-mono bg-[#D8125B]/10 px-2 py-0.5 rounded border border-[#D8125B]/20">
                Active Section: Page {selectedSection.page_number}
              </span>
            )}
          </div>

          {/* Active view */}
          <div className="flex-1 flex overflow-hidden h-full bg-[#17181F]">
            <AnimatePresence mode="wait">
              {activeTab === 'preview' ? (
                <motion.div
                  key="preview"
                  variants={fadeIn}
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  className="flex-1 overflow-y-auto p-8 flex flex-col gap-6"
                >
                  {selectedSection ? (
                    <article className="max-w-3xl mx-auto w-full">
                      <header className="mb-6 pb-6 border-b border-[#2C2E39] flex flex-col gap-2">
                        {selectedSection.parent_title && (
                          <span className="text-xs text-[#B7BBC7] font-medium flex items-center gap-1.5">
                            {selectedSection.parent_title}
                            <ChevronRight size={10} />
                          </span>
                        )}
                        <h2 className="text-2xl font-bold text-white tracking-wide">
                          {selectedSection.title}
                        </h2>
                        <div className="flex gap-2 mt-2">
                          <span className="text-[10px] font-semibold bg-[#23252E] border border-[#2C2E39] text-[#B7BBC7] px-2.5 py-0.5 rounded-full">
                            PDF Page: {selectedSection.page_number}
                          </span>
                          <span className="text-[10px] font-semibold bg-[#23252E] border border-[#2C2E39] text-[#B7BBC7] px-2.5 py-0.5 rounded-full">
                            Words: {selectedSection.content.split(/\s+/).filter(Boolean).length}
                          </span>
                        </div>
                      </header>
                      
                      <div className="prose prose-invert max-w-none text-[#FFFFFF]/90 leading-relaxed text-sm whitespace-pre-wrap font-sans">
                        {selectedSection.content}
                      </div>
                    </article>
                  ) : (
                    <div className="flex flex-col items-center justify-center flex-1 text-[#B7BBC7] py-24">
                      <FileText size={32} className="text-[#2C2E39] mb-2" />
                      <p className="text-xs">No section selected</p>
                    </div>
                  )}
                </motion.div>
              ) : (
                <motion.div
                  key="chat"
                  variants={fadeIn}
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  className="flex-1 flex overflow-hidden h-full"
                >
                  <div className="flex-1 flex flex-col overflow-hidden h-full border-r border-[#2C2E39]">
                    <ChatWindow activeDocumentId={currentDocument.id} />
                  </div>
                  <div className="w-80 overflow-y-auto bg-[#1c1d26] h-full shrink-0 flex flex-col">
                    <ExplainabilityPanel />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}

// Helper: recursive section tree node rendering
interface SectionTreeNodeProps {
  node: Section;
  level: number;
  selectedId: string | null;
  onSelect: (section: Section) => void;
}

function SectionTreeNode({ node, level, selectedId, onSelect }: SectionTreeNodeProps) {
  const [isOpen, setIsOpen] = useState(true);
  const hasChildren = node.children && node.children.length > 0;
  const isSelected = selectedId === node.id;

  return (
    <div className="flex flex-col">
      <div
        onClick={() => onSelect(node)}
        className={`flex items-center gap-1.5 py-2 px-2.5 rounded-xl cursor-pointer transition-all text-xs font-medium ${
          isSelected
            ? 'bg-gradient-to-r from-[#D8125B]/20 to-purple-900/10 text-white border border-[#D8125B]/40 shadow-[0_0_15px_rgba(216,18,91,0.08)]'
            : 'hover:bg-[#23252E]/60 text-[#B7BBC7] hover:text-white'
        }`}
        style={{ paddingLeft: `${level * 14 + 10}px` }}
      >
        {hasChildren ? (
          <button
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen(!isOpen);
            }}
            className="p-1 hover:bg-[#2C2E39] rounded transition-colors text-[#B7BBC7]"
          >
            {isOpen ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
          </button>
        ) : (
          <span className="w-5" />
        )}
        <FileText size={14} className={isSelected ? 'text-[#D8125B]' : 'text-[#B7BBC7]/60'} />
        <span className="truncate flex-1 pr-1">{node.title}</span>
        <span className="text-[9px] text-[#B7BBC7]/50 font-mono bg-[#17181F]/70 border border-[#2C2E39]/50 px-1.5 py-0.5 rounded">
          P{node.page_number}
        </span>
      </div>

      {hasChildren && isOpen && (
        <div className="flex flex-col mt-0.5">
          {node.children!.map((child) => (
            <SectionTreeNode
              key={child.id}
              node={child}
              level={level + 1}
              selectedId={selectedId}
              onSelect={onSelect}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// Utility bytes format
function roundBytes(bytes: number) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}
