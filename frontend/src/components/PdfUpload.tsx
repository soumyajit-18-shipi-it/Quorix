"use client";

import React, { useState, useCallback } from 'react';
import { useStore } from '@/store/useStore';
import { UploadCloud, FileText, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { buttonClick } from '@/animations';

export default function PdfUpload() {
  const [dragActive, setDragActive] = useState(false);
  const isUploading = useStore((state) => state.isUploading);
  const uploadStatus = useStore((state) => state.uploadStatus);
  const uploadDocument = useStore((state) => state.uploadDocument);

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  }, []);

  const processFile = (file: File) => {
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.endsWith(".pdf")) {
      alert("Only PDF files are supported.");
      return;
    }
    uploadDocument(file);
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  }, [uploadDocument]);

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  // Convert bytes to readable format
  const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="w-full">
      <AnimatePresence mode="wait">
        {!isUploading ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            onDragEnter={handleDrag}
            onDragOver={handleDrag}
            onDragLeave={handleDrag}
            onDrop={handleDrop}
            className={`relative rounded-3xl border-2 border-dashed p-10 flex flex-col items-center justify-center text-center transition-all min-h-[200px] cursor-pointer ${
              dragActive 
                ? 'border-[#D8125B] bg-[#D8125B]/5 shadow-[0_0_30px_rgba(216,18,91,0.2)] scale-[1.01]' 
                : 'border-[#2C2E39] bg-[#23252E]/30 hover:border-[#D8125B]/40 hover:bg-[#23252E]/50'
            }`}
          >
            <input
              type="file"
              id="pdf-file-upload"
              accept=".pdf"
              onChange={handleFileInput}
              className="hidden"
            />
            <label htmlFor="pdf-file-upload" className="cursor-pointer flex flex-col items-center">
              <motion.div
                animate={dragActive ? { y: -10 } : { y: 0 }}
                className="w-12 h-12 rounded-2xl bg-[#23252E] flex items-center justify-center border border-[#2C2E39] mb-4 text-[#D8125B]"
              >
                <UploadCloud size={24} />
              </motion.div>
              <h3 className="text-sm font-semibold text-white mb-1">
                Drag & Drop PDF here
              </h3>
              <p className="text-xs text-[#B7BBC7] mb-4">
                or click to browse your local directory
              </p>
              <span className="text-[10px] text-[#B7BBC7]/60 bg-[#17181F] px-2.5 py-1 rounded-full border border-[#2C2E39]">
                Supports files up to 100MB
              </span>
            </label>
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="rounded-3xl border border-[#2C2E39] bg-[#23252E]/60 backdrop-blur-md p-10 flex flex-col items-center justify-center text-center min-h-[200px]"
          >
            {uploadStatus.includes('Error') ? (
              <AlertCircle size={36} className="text-red-500 mb-4 animate-bounce" />
            ) : uploadStatus.includes('complete') ? (
              <CheckCircle2 size={36} className="text-green-500 mb-4 animate-pulse" />
            ) : (
              <Loader2 size={36} className="text-[#D8125B] mb-4 animate-spin" />
            )}

            <h3 className="text-sm font-semibold text-white mb-2">
              {uploadStatus}
            </h3>

            {/* Custom Progress simulation */}
            <div className="h-1.5 w-48 bg-[#17181F] rounded-full overflow-hidden border border-[#2C2E39] mt-2 relative">
              <motion.div
                initial={{ left: '-100%' }}
                animate={uploadStatus.includes('complete') ? { left: '0%' } : { left: '100%' }}
                transition={uploadStatus.includes('complete') ? { duration: 0.5 } : { repeat: Infinity, duration: 1.5, ease: 'linear' }}
                className="h-full bg-gradient-to-r from-fuchsia-600 to-[#D8125B] rounded-full w-full absolute"
              />
            </div>
            
            <p className="text-[10px] text-[#B7BBC7] mt-4 max-w-xs italic">
              Powered by PyMuPDF4LLM parsing. Extracting hierarchical headers (H1-H6) and splits.
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
