"use client";

import React, { useEffect, useState } from 'react';
import { useStore, Model } from '@/store/useStore';
import { 
  Settings as SettingsIcon, Cpu, Layers, Sliders, Play, 
  Trash2, Download, Check, RefreshCw, Info, Loader2, Sparkles
} from 'lucide-react';
import { motion } from 'framer-motion';
import { buttonClick } from '@/animations';

export default function SettingsPanel() {
  const models = useStore((state) => state.models);
  const settings = useStore((state) => state.settings);
  const systemStats = useStore((state) => state.systemStats);
  const fetchModels = useStore((state) => state.fetchModels);
  const downloadModel = useStore((state) => state.downloadModel);
  const loadModel = useStore((state) => state.loadModel);
  const unloadModel = useStore((state) => state.unloadModel);
  const fetchSettings = useStore((state) => state.fetchSettings);
  const saveSettings = useStore((state) => state.saveSettings);
  const fetchStats = useStore((state) => state.fetchStats);
  const pollModelStatus = useStore((state) => state.pollModelStatus);

  const [localSettings, setLocalSettings] = useState<any>(null);

  useEffect(() => {
    fetchModels();
    fetchSettings();
    fetchStats();
    pollModelStatus();
  }, []);

  // Sync state once fetched from backend
  useEffect(() => {
    if (settings) {
      setLocalSettings(settings);
    }
  }, [settings]);

  const handleSliderChange = (key: string, value: number) => {
    if (!localSettings) return;
    const updated = { ...localSettings, [key]: value };
    setLocalSettings(updated);
    // Auto save settings
    saveSettings({ [key]: value });
  };

  const handleModelAction = async (model: Model) => {
    if (!model.is_downloaded) {
      downloadModel(model.id);
    } else if (model.is_loaded) {
      await unloadModel();
    } else {
      await loadModel(model.id);
    }
  };

  const formatSize = (bytes: number) => {
    return (bytes / (1024 ** 3)).toFixed(2) + ' GB';
  };

  return (
    <div className="flex-1 overflow-y-auto p-8 bg-[#17181F] h-full">
      <div className="max-w-5xl mx-auto flex flex-col gap-8">
        
        {/* Header */}
        <div className="flex items-center gap-3 border-b border-[#2C2E39] pb-4">
          <SettingsIcon size={24} className="text-[#D8125B]" />
          <div>
            <h2 className="text-xl font-bold text-white tracking-wide">
              Local LLM & Model Settings
            </h2>
            <p className="text-xs text-[#B7BBC7]">
              Download and load lightweight GGUF models, configure hardware threads, adjust parameters, and view local execution telemetry.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Column 1: Model Management (2/3 width) */}
          <div className="lg:col-span-2 flex flex-col gap-5">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Cpu size={16} className="text-fuchsia-400" />
              Local GGUF Models
            </h3>
            
            <div className="flex flex-col gap-4">
              {models.map((model) => {
                const isDownloading = model.download_status === 'downloading';
                const isFailed = model.download_status === 'failed';
                const isLoaded = model.is_loaded;
                const isDownloaded = model.is_downloaded;
                
                return (
                  <div 
                    key={model.id}
                    className={`rounded-3xl border p-5 bg-[#23252E]/40 transition-all flex flex-col gap-4 relative overflow-hidden ${
                      isLoaded 
                        ? 'border-[#D8125B] shadow-[0_0_20px_rgba(216,18,91,0.15)] bg-gradient-to-tr from-[#23252E]/80 to-[#D8125B]/5' 
                        : 'border-[#2C2E39] hover:border-[#D8125B]/20'
                    }`}
                  >
                    {isLoaded && (
                      <div className="absolute top-0 right-0 bg-[#D8125B] text-[10px] font-bold text-white px-3 py-1 rounded-bl-xl uppercase tracking-wider glow-primary flex items-center gap-1">
                        <Check size={10} /> Active
                      </div>
                    )}
                    
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-base font-bold text-white">{model.name}</h4>
                        <span className="text-[10px] bg-[#17181F] text-[#B7BBC7] px-2 py-0.5 rounded-full border border-[#2C2E39] font-mono">
                          {model.quantization}
                        </span>
                      </div>
                      <p className="text-xs text-[#B7BBC7] mt-1 leading-relaxed max-w-xl">
                        {model.description}
                      </p>
                    </div>

                    {/* Metadata details */}
                    <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-[#B7BBC7]/80">
                      <div>
                        <span className="font-semibold text-white/60">Size:</span>{' '}
                        <span className="font-mono">{formatSize(model.size_bytes)}</span>
                      </div>
                      <div>
                        <span className="font-semibold text-white/60">Context Window:</span>{' '}
                        <span className="font-mono">{model.context_window.toLocaleString()} tokens</span>
                      </div>
                      <div>
                        <span className="font-semibold text-white/60">Source:</span>{' '}
                        <span className="font-mono text-[10px] bg-[#17181F] px-1.5 py-0.5 rounded border border-[#2C2E39]/50 truncate max-w-[200px] inline-block align-middle">
                          {model.repo}
                        </span>
                      </div>
                    </div>

                    {/* Download Progress Bar */}
                    {isDownloading && (
                      <div className="flex flex-col gap-1.5 bg-[#17181F] p-3 rounded-2xl border border-[#2C2E39]">
                        <div className="flex justify-between text-xs text-[#B7BBC7]">
                          <span className="flex items-center gap-1.5 font-medium">
                            <Loader2 size={12} className="animate-spin text-[#D8125B]" />
                            Downloading model GGUF file...
                          </span>
                          <span className="font-mono font-bold text-white">
                            {model.download_percent}% ({(model.downloaded_bytes / (1024 ** 3)).toFixed(2)} / {formatSize(model.size_bytes)})
                          </span>
                        </div>
                        <div className="h-2 w-full bg-[#23252E] rounded-full overflow-hidden border border-[#2C2E39]">
                          <div
                            className="h-full bg-gradient-to-r from-fuchsia-600 to-[#D8125B] rounded-full"
                            style={{ width: `${model.download_percent}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {isFailed && (
                      <div className="text-xs text-red-400 bg-red-950/20 border border-red-900/40 p-2.5 rounded-2xl">
                        Failed to download model: Make sure you have a working local internet connection to Hugging Face.
                      </div>
                    )}

                    {/* Actions bar */}
                    <div className="flex items-center justify-between border-t border-[#2C2E39]/60 pt-4 mt-1">
                      <div className="text-[10px] text-[#B7BBC7]/60 italic flex items-center gap-1">
                        <Info size={11} />
                        {isLoaded 
                          ? 'This model is currently running and occupying system RAM.' 
                          : isDownloaded 
                          ? 'Downloaded locally. Ready to be loaded.' 
                          : 'Download will fetch directly from HuggingFace to your local storage.'}
                      </div>

                      <button
                        onClick={() => handleModelAction(model)}
                        disabled={isDownloading || (isLoaded && systemStats?.is_model_loaded === false)}
                        className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold shadow-md cursor-pointer transition-all ${
                          isLoaded
                            ? 'bg-[#2C2E39] border border-red-500/30 text-red-400 hover:bg-red-500/10'
                            : isDownloaded
                            ? 'bg-[#D8125B] text-white hover:bg-fuchsia-600 glow-primary hover:scale-[1.02]'
                            : 'bg-[#23252E] border border-[#2C2E39] text-white hover:border-[#D8125B]/40 hover:bg-[#23252E]/80'
                        }`}
                      >
                        {isDownloading ? (
                          <>
                            <Loader2 size={13} className="animate-spin" />
                            <span>Downloading...</span>
                          </>
                        ) : isLoaded ? (
                          <>
                            <Trash2 size={13} />
                            <span>Unload Model</span>
                          </>
                        ) : isDownloaded ? (
                          <>
                            <Play size={13} />
                            <span>Load Model</span>
                          </>
                        ) : (
                          <>
                            <Download size={13} />
                            <span>Download GGUF</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Column 2: Parameters Form (1/3 width) */}
          <div className="flex flex-col gap-5">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Sliders size={16} className="text-fuchsia-400" />
              Inference settings
            </h3>

            {localSettings ? (
              <div className="rounded-3xl border border-[#2C2E39] bg-[#23252E]/40 p-6 flex flex-col gap-6">
                {/* Temperature */}
                <div className="flex flex-col gap-2">
                  <div className="flex justify-between items-center">
                    <label className="text-xs font-bold text-white uppercase">Temperature</label>
                    <span className="text-xs font-mono font-bold text-fuchsia-400">{localSettings.temperature}</span>
                  </div>
                  <input
                    type="range"
                    min="0.1"
                    max="1.5"
                    step="0.05"
                    value={localSettings.temperature}
                    onChange={(e) => handleSliderChange('temperature', parseFloat(e.target.value))}
                    className="w-full h-1.5 bg-[#17181F] rounded-lg appearance-none cursor-pointer accent-[#D8125B] border border-[#2C2E39]"
                  />
                  <p className="text-[10px] text-[#B7BBC7]/70">
                    Controls randomness: lower values make answers more deterministic, higher values more creative.
                  </p>
                </div>

                {/* Top P */}
                <div className="flex flex-col gap-2">
                  <div className="flex justify-between items-center">
                    <label className="text-xs font-bold text-white uppercase">Top P</label>
                    <span className="text-xs font-mono font-bold text-fuchsia-400">{localSettings.top_p}</span>
                  </div>
                  <input
                    type="range"
                    min="0.1"
                    max="1.0"
                    step="0.05"
                    value={localSettings.top_p}
                    onChange={(e) => handleSliderChange('top_p', parseFloat(e.target.value))}
                    className="w-full h-1.5 bg-[#17181F] rounded-lg appearance-none cursor-pointer accent-[#D8125B] border border-[#2C2E39]"
                  />
                </div>

                {/* Max Tokens */}
                <div className="flex flex-col gap-2">
                  <div className="flex justify-between items-center">
                    <label className="text-xs font-bold text-white uppercase">Max Tokens</label>
                    <span className="text-xs font-mono font-bold text-fuchsia-400">{localSettings.max_tokens}</span>
                  </div>
                  <input
                    type="range"
                    min="64"
                    max="2048"
                    step="64"
                    value={localSettings.max_tokens}
                    onChange={(e) => handleSliderChange('max_tokens', parseInt(e.target.value))}
                    className="w-full h-1.5 bg-[#17181F] rounded-lg appearance-none cursor-pointer accent-[#D8125B] border border-[#2C2E39]"
                  />
                  <p className="text-[10px] text-[#B7BBC7]/70">
                    The maximum length of the generated response.
                  </p>
                </div>

                {/* Context Length */}
                <div className="flex flex-col gap-2">
                  <div className="flex justify-between items-center">
                    <label className="text-xs font-bold text-white uppercase">Context length</label>
                    <span className="text-xs font-mono font-bold text-fuchsia-400">{localSettings.context_length}</span>
                  </div>
                  <input
                    type="range"
                    min="1024"
                    max="16384"
                    step="512"
                    value={localSettings.context_length}
                    onChange={(e) => handleSliderChange('context_length', parseInt(e.target.value))}
                    className="w-full h-1.5 bg-[#17181F] rounded-lg appearance-none cursor-pointer accent-[#D8125B] border border-[#2C2E39]"
                  />
                  <p className="text-[10px] text-[#B7BBC7]/70">
                    RAM footprint scales with context. Higher values support longer document sections.
                  </p>
                </div>

                {/* Threads */}
                <div className="flex flex-col gap-2">
                  <div className="flex justify-between items-center">
                    <label className="text-xs font-bold text-white uppercase">CPU Threads</label>
                    <span className="text-xs font-mono font-bold text-fuchsia-400">{localSettings.threads}</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="16"
                    step="1"
                    value={localSettings.threads}
                    onChange={(e) => handleSliderChange('threads', parseInt(e.target.value))}
                    className="w-full h-1.5 bg-[#17181F] rounded-lg appearance-none cursor-pointer accent-[#D8125B] border border-[#2C2E39]"
                  />
                  <p className="text-[10px] text-[#B7BBC7]/70">
                    Set this to your physical core count (typically 4, 6, or 8) for optimal CPU inference.
                  </p>
                </div>

                {/* GPU Layers */}
                <div className="flex flex-col gap-2">
                  <div className="flex justify-between items-center">
                    <label className="text-xs font-bold text-white uppercase">GPU Layers</label>
                    <span className="text-xs font-mono font-bold text-fuchsia-400">{localSettings.gpu_layers}</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="60"
                    step="1"
                    value={localSettings.gpu_layers}
                    onChange={(e) => handleSliderChange('gpu_layers', parseInt(e.target.value))}
                    className="w-full h-1.5 bg-[#17181F] rounded-lg appearance-none cursor-pointer accent-[#D8125B] border border-[#2C2E39]"
                  />
                  <p className="text-[10px] text-[#B7BBC7]/70">
                    Offload layers to GPU VRAM (set to 0 for CPU-only execution).
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center p-12 text-[#B7BBC7] border border-[#2C2E39] rounded-3xl bg-[#23252E]/10">
                <Loader2 className="animate-spin text-[#D8125B] mr-2" size={16} />
                <span className="text-xs">Loading settings...</span>
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}
