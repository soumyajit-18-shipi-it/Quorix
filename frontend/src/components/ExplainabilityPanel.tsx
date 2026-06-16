"use client";

import React, { useState } from 'react';
import { useStore } from '@/store/useStore';
import { 
  BarChart2, Info, ChevronDown, ChevronUp, Copy, Check, 
  Cpu, FileText, FileCode, Gauge, Clock, Zap, Hash
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function ExplainabilityPanel() {
  const explainability = useStore((state) => state.explainability);
  const [promptOpen, setPromptOpen] = useState(false);
  const [contextOpen, setContextOpen] = useState(false);
  const [copiedType, setCopiedType] = useState<'prompt' | 'context' | null>(null);

  const handleCopy = (text: string, type: 'prompt' | 'context') => {
    navigator.clipboard.writeText(text);
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 2000);
  };

  if (!explainability) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-[#B7BBC7]/60 h-full border-l border-[#2C2E39]">
        <BarChart2 size={28} className="text-[#2C2E39] mb-2" />
        <h4 className="text-xs font-semibold text-[#B7BBC7]">Explainability Panel</h4>
        <p className="text-[10px] mt-1 max-w-[200px]">
          Ask a question in chat to view local retrieval pipeline diagnostics, raw prompt contexts, and model inference statistics.
        </p>
      </div>
    );
  }

  // Calculate speed (tokens/sec)
  const tokens = explainability.tokens_generated || 0;
  const timeSec = explainability.response_time || 0;
  const tokensPerSec = timeSec > 0 ? (tokens / timeSec).toFixed(1) : '0';

  return (
    <div className="flex flex-col gap-5 p-5 border-l border-[#2C2E39] bg-[#1c1d26] h-full overflow-y-auto">
      <div className="flex items-center gap-2 border-b border-[#2C2E39] pb-3">
        <BarChart2 size={16} className="text-[#D8125B]" />
        <h3 className="text-xs font-bold uppercase tracking-wider text-white">
          Pipeline Explainability
        </h3>
      </div>

      {/* Diagnostics summary metrics */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-[#23252E] border border-[#2C2E39] p-3 flex flex-col gap-1">
          <span className="text-[9px] text-[#B7BBC7] font-semibold uppercase flex items-center gap-1">
            <Clock size={10} className="text-blue-400" />
            Response Time
          </span>
          <span className="text-sm font-bold text-white font-mono">{timeSec ? `${timeSec}s` : '--'}</span>
        </div>
        <div className="rounded-xl bg-[#23252E] border border-[#2C2E39] p-3 flex flex-col gap-1">
          <span className="text-[9px] text-[#B7BBC7] font-semibold uppercase flex items-center gap-1">
            <Zap size={10} className="text-yellow-400" />
            Inference Speed
          </span>
          <span className="text-sm font-bold text-white font-mono">{tokensPerSec} t/s</span>
        </div>
        <div className="rounded-xl bg-[#23252E] border border-[#2C2E39] p-3 flex flex-col gap-1">
          <span className="text-[9px] text-[#B7BBC7] font-semibold uppercase flex items-center gap-1">
            <Hash size={10} className="text-green-400" />
            Tokens Generated
          </span>
          <span className="text-sm font-bold text-white font-mono">{tokens || '--'}</span>
        </div>
        <div className="rounded-xl bg-[#23252E] border border-[#2C2E39] p-3 flex flex-col gap-1">
          <span className="text-[9px] text-[#B7BBC7] font-semibold uppercase flex items-center gap-1">
            <Gauge size={10} className="text-fuchsia-400" />
            Confidence Score
          </span>
          <span className="text-sm font-bold text-fuchsia-300 font-mono">
            {explainability.confidence_score ? `${Math.round(explainability.confidence_score * 100)}%` : '--'}
          </span>
        </div>
      </div>

      {/* Section info */}
      <div className="rounded-xl bg-[#23252E]/50 border border-[#2C2E39] p-4 flex flex-col gap-2.5">
        <div className="flex flex-col gap-1">
          <span className="text-[10px] text-[#B7BBC7] uppercase font-semibold">Active LLM Model</span>
          <span className="text-xs font-bold text-white flex items-center gap-1.5">
            <Cpu size={12} className="text-fuchsia-400" />
            {explainability.model_name || 'GGUF Model'}
          </span>
        </div>
        
        <div className="flex flex-col gap-1 pt-2 border-t border-[#2C2E39]">
          <span className="text-[10px] text-[#B7BBC7] uppercase font-semibold">Selected Section Title</span>
          <span className="text-xs font-bold text-white flex items-center gap-1.5">
            <FileText size={12} className="text-blue-400" />
            {explainability.selected_section_title || '--'}
          </span>
        </div>
      </div>

      {/* Collapsible 1: Context Used */}
      {explainability.retrieved_context && (
        <div className="flex flex-col border border-[#2C2E39] rounded-xl overflow-hidden bg-[#23252E]/30">
          <button
            onClick={() => setContextOpen(!contextOpen)}
            className="flex items-center justify-between px-4 py-2.5 bg-[#23252E]/80 hover:bg-[#23252E] text-xs font-semibold text-white transition-colors"
          >
            <span>Retrieved Section Content</span>
            <div className="flex items-center gap-2">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleCopy(explainability.retrieved_context || '', 'context');
                }}
                className="p-1 hover:bg-[#2C2E39] rounded text-[#B7BBC7] hover:text-white"
              >
                {copiedType === 'context' ? <Check size={11} className="text-green-400" /> : <Copy size={11} />}
              </button>
              {contextOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </div>
          </button>
          
          <AnimatePresence>
            {contextOpen && (
              <motion.div
                initial={{ height: 0 }}
                animate={{ height: 'auto' }}
                exit={{ height: 0 }}
                className="overflow-hidden"
              >
                <div className="p-3 bg-[#121318] border-t border-[#2C2E39] text-[11px] font-mono text-[#B7BBC7] leading-relaxed max-h-48 overflow-y-auto whitespace-pre-wrap">
                  {explainability.retrieved_context}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Collapsible 2: Raw Prompt */}
      {explainability.raw_prompt && (
        <div className="flex flex-col border border-[#2C2E39] rounded-xl overflow-hidden bg-[#23252E]/30">
          <button
            onClick={() => setPromptOpen(!promptOpen)}
            className="flex items-center justify-between px-4 py-2.5 bg-[#23252E]/80 hover:bg-[#23252E] text-xs font-semibold text-white transition-colors"
          >
            <span>Raw Prompt Context</span>
            <div className="flex items-center gap-2">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleCopy(explainability.raw_prompt || '', 'prompt');
                }}
                className="p-1 hover:bg-[#2C2E39] rounded text-[#B7BBC7] hover:text-white"
              >
                {copiedType === 'prompt' ? <Check size={11} className="text-green-400" /> : <Copy size={11} />}
              </button>
              {promptOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </div>
          </button>
          
          <AnimatePresence>
            {promptOpen && (
              <motion.div
                initial={{ height: 0 }}
                animate={{ height: 'auto' }}
                exit={{ height: 0 }}
                className="overflow-hidden"
              >
                <div className="p-3 bg-[#121318] border-t border-[#2C2E39] text-[11px] font-mono text-[#B7BBC7] leading-relaxed max-h-48 overflow-y-auto whitespace-pre-wrap">
                  {explainability.raw_prompt}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
