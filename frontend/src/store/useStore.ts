import { create } from 'zustand';

const API_BASE = 'http://127.0.0.1:8000';

export interface Document {
  id: string;
  filename: string;
  pages: number;
  upload_time: string;
  file_size: number;
  word_count: number;
  section_count: number;
}

export interface Section {
  id: string;
  title: string;
  parent_title: string | null;
  content: string;
  page_number: number;
  children?: Section[];
}

export interface Conversation {
  id: string;
  title: string;
  created_at: string;
  is_pinned: number;
}

export interface Message {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  selected_section_title?: string | null;
  confidence_score?: number | null;
  retrieved_context?: string | null;
  raw_prompt?: string | null;
  response_time?: number | null;
  tokens_generated?: number | null;
  model_name?: string | null;
}

export interface Model {
  id: string;
  name: string;
  repo: string;
  file: string;
  description: string;
  size_bytes: number;
  quantization: string;
  context_window: number;
  is_downloaded: boolean;
  actual_size: number;
  is_loaded: boolean;
  download_status: 'idle' | 'downloading' | 'completed' | 'failed';
  download_percent: number;
  downloaded_bytes: number;
  total_bytes: number;
}

export interface SystemStats {
  ram: {
    used_gb: number;
    total_gb: number;
    percent: number;
    available_gb: number;
  };
  active_model_id: string | null;
  is_model_loaded: boolean;
}

export interface Settings {
  temperature: number;
  top_p: number;
  top_k: number;
  max_tokens: number;
  context_length: number;
  gpu_layers: number;
  threads: number;
  model_name: string;
}

export interface SearchResult {
  section_id: string;
  section_title: string;
  highlighted_title: string;
  document_id: string;
  document_name: string;
  highlighted_document: string;
  page_number: number;
  snippet: string;
}

interface AppState {
  documents: Document[];
  currentDocument: Document | null;
  currentDocSections: Section[];
  currentDocTree: Section[];
  conversations: Conversation[];
  currentConversationId: string | null;
  messages: Message[];
  models: Model[];
  systemStats: SystemStats | null;
  settings: Settings | null;
  searchResults: SearchResult[];
  
  isLoading: boolean;
  isUploading: boolean;
  uploadStatus: string;
  isGenerating: boolean;
  streamingText: string;
  explainability: Partial<Message> | null;
  activeSettingsTab: 'general' | 'models' | 'explorer' | 'settings' | 'chat';
  activeSectionId: string | null;
  
  // Actions
  fetchDocuments: () => Promise<void>;
  fetchDocumentDetails: (id: string) => Promise<void>;
  uploadDocument: (file: File) => Promise<void>;
  deleteDocument: (id: string) => Promise<void>;
  
  fetchConversations: () => Promise<void>;
  createConversation: (title?: string) => Promise<string>;
  renameConversation: (id: string, title: string) => Promise<void>;
  pinConversation: (id: string, pin: boolean) => Promise<void>;
  deleteConversation: (id: string) => Promise<void>;
  selectConversation: (id: string) => Promise<void>;
  
  fetchModels: () => Promise<void>;
  downloadModel: (modelId: string) => Promise<void>;
  loadModel: (modelId: string) => Promise<void>;
  unloadModel: () => Promise<void>;
  fetchStats: () => Promise<void>;
  pollModelStatus: () => void;
  
  fetchSettings: () => Promise<void>;
  saveSettings: (settings: Partial<Settings>) => Promise<void>;
  
  search: (query: string) => Promise<void>;
  clearSearch: () => void;
  
  sendMessage: (documentId: string, question: string) => Promise<void>;
  stopGeneration: () => void;
}

let downloadPollingInterval: NodeJS.Timeout | null = null;
let abortController: AbortController | null = null;

export const useStore = create<AppState>((set, get) => ({
  documents: [],
  currentDocument: null,
  currentDocSections: [],
  currentDocTree: [],
  conversations: [],
  currentConversationId: null,
  messages: [],
  models: [],
  systemStats: null,
  settings: null,
  searchResults: [],
  
  isLoading: false,
  isUploading: false,
  uploadStatus: '',
  isGenerating: false,
  streamingText: '',
  explainability: null,
  activeSettingsTab: 'general',
  activeSectionId: null,
  
  fetchDocuments: async () => {
    set({ isLoading: true });
    try {
      const res = await fetch(`${API_BASE}/documents`);
      const data = await res.json();
      set({ documents: data });
    } catch (err) {
      console.error('Failed to fetch documents:', err);
    } finally {
      set({ isLoading: false });
    }
  },
  
  fetchDocumentDetails: async (id) => {
    set({ isLoading: true });
    try {
      const res = await fetch(`${API_BASE}/document/${id}`);
      const data = await res.json();
      set({
        currentDocument: data.metadata,
        currentDocSections: data.sections,
        currentDocTree: data.tree
      });
    } catch (err) {
      console.error(`Failed to fetch document ${id}:`, err);
    } finally {
      set({ isLoading: false });
    }
  },
  
  uploadDocument: async (file) => {
    set({ isUploading: true, uploadStatus: 'Uploading PDF...' });
    try {
      // 1. Upload File
      const formData = new FormData();
      formData.append('file', file);
      
      const uploadRes = await fetch(`${API_BASE}/upload`, {
        method: 'POST',
        body: formData
      });
      
      if (!uploadRes.ok) {
        throw new Error(await uploadRes.text());
      }
      
      const uploadData = await uploadRes.json();
      
      // 2. Extract Document
      set({ uploadStatus: 'Extracting structured sections...' });
      const extractRes = await fetch(`${API_BASE}/extract`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          file_path: uploadData.file_path,
          filename: uploadData.filename
        })
      });
      
      if (!extractRes.ok) {
        throw new Error(await extractRes.text());
      }
      
      set({ uploadStatus: 'Extraction complete!' });
      await get().fetchDocuments();
    } catch (err) {
      console.error('Upload failed:', err);
      set({ uploadStatus: `Error: ${err instanceof Error ? err.message : 'Upload failed'}` });
    } finally {
      setTimeout(() => {
        set({ isUploading: false, uploadStatus: '' });
      }, 3000);
    }
  },
  
  deleteDocument: async (id) => {
    try {
      await fetch(`${API_BASE}/document/${id}`, { method: 'DELETE' });
      set((state) => ({
        documents: state.documents.filter((doc) => doc.id !== id),
        currentDocument: state.currentDocument?.id === id ? null : state.currentDocument,
        currentDocSections: state.currentDocument?.id === id ? [] : state.currentDocSections,
        currentDocTree: state.currentDocument?.id === id ? [] : state.currentDocTree
      }));
    } catch (err) {
      console.error(`Failed to delete document ${id}:`, err);
    }
  },
  
  fetchConversations: async () => {
    try {
      const res = await fetch(`${API_BASE}/history`);
      const data = await res.json();
      set({ conversations: data });
    } catch (err) {
      console.error('Failed to fetch history:', err);
    }
  },
  
  createConversation: async (title = 'New Chat') => {
    try {
      const res = await fetch(`${API_BASE}/history`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title })
      });
      const data = await res.json();
      await get().fetchConversations();
      set({ currentConversationId: data.id, messages: [] });
      return data.id;
    } catch (err) {
      console.error('Failed to create chat:', err);
      return '';
    }
  },
  
  renameConversation: async (id, title) => {
    try {
      await fetch(`${API_BASE}/history/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title })
      });
      await get().fetchConversations();
    } catch (err) {
      console.error('Failed to rename conversation:', err);
    }
  },
  
  pinConversation: async (id, pin) => {
    try {
      await fetch(`${API_BASE}/history/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_pinned: pin ? 1 : 0 })
      });
      await get().fetchConversations();
    } catch (err) {
      console.error('Failed to pin conversation:', err);
    }
  },
  
  deleteConversation: async (id) => {
    try {
      await fetch(`${API_BASE}/history/${id}`, { method: 'DELETE' });
      set((state) => ({
        conversations: state.conversations.filter((c) => c.id !== id),
        currentConversationId: state.currentConversationId === id ? null : state.currentConversationId,
        messages: state.currentConversationId === id ? [] : state.messages
      }));
      await get().fetchConversations();
    } catch (err) {
      console.error('Failed to delete chat:', err);
    }
  },
  
  selectConversation: async (id) => {
    set({ currentConversationId: id, isLoading: true });
    try {
      const res = await fetch(`${API_BASE}/history/${id}`);
      const data = await res.json();
      set({ messages: data.messages });
    } catch (err) {
      console.error('Failed to select conversation:', err);
    } finally {
      set({ isLoading: false });
    }
  },
  
  fetchModels: async () => {
    try {
      const res = await fetch(`${API_BASE}/models`);
      const data = await res.json();
      set({ models: data });
    } catch (err) {
      console.error('Failed to fetch models:', err);
    }
  },
  
  downloadModel: async (modelId) => {
    try {
      await fetch(`${API_BASE}/download-model`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model_id: modelId })
      });
      get().pollModelStatus();
    } catch (err) {
      console.error('Failed to start model download:', err);
    }
  },
  
  loadModel: async (modelId) => {
    set({ isLoading: true });
    try {
      const res = await fetch(`${API_BASE}/load-model`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model_id: modelId })
      });
      if (!res.ok) {
        throw new Error(await res.text());
      }
      await get().fetchModels();
      await get().fetchStats();
      await get().fetchSettings();
    } catch (err) {
      console.error('Failed to load model:', err);
      alert(`Error loading model: ${err instanceof Error ? err.message : 'Failure'}`);
    } finally {
      set({ isLoading: false });
    }
  },
  
  unloadModel: async () => {
    set({ isLoading: true });
    try {
      await fetch(`${API_BASE}/unload-model`, { method: 'POST' });
      await get().fetchModels();
      await get().fetchStats();
    } catch (err) {
      console.error('Failed to unload model:', err);
    } finally {
      set({ isLoading: false });
    }
  },
  
  fetchStats: async () => {
    try {
      const res = await fetch(`${API_BASE}/stats`);
      const data = await res.json();
      set({ systemStats: data });
    } catch (err) {
      console.error('Failed to fetch system stats:', err);
    }
  },
  
  pollModelStatus: () => {
    if (downloadPollingInterval) return;
    
    downloadPollingInterval = setInterval(async () => {
      await get().fetchModels();
      await get().fetchStats();
      
      const downloading = get().models.some(
        (m) => m.download_status === 'downloading'
      );
      
      if (!downloading && downloadPollingInterval) {
        clearInterval(downloadPollingInterval);
        downloadPollingInterval = null;
      }
    }, 1000);
  },
  
  fetchSettings: async () => {
    try {
      const res = await fetch(`${API_BASE}/settings`);
      const data = await res.json();
      set({ settings: data });
    } catch (err) {
      console.error('Failed to fetch settings:', err);
    }
  },
  
  saveSettings: async (newSettings) => {
    try {
      await fetch(`${API_BASE}/settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newSettings)
      });
      await get().fetchSettings();
    } catch (err) {
      console.error('Failed to save settings:', err);
    }
  },
  
  search: async (query) => {
    if (!query.trim()) {
      set({ searchResults: [] });
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/search?q=${encodeURIComponent(query)}`);
      const data = await res.json();
      set({ searchResults: data });
    } catch (err) {
      console.error('Search failed:', err);
    }
  },
  
  clearSearch: () => {
    set({ searchResults: [] });
  },
  
  sendMessage: async (documentId, question) => {
    let convId = get().currentConversationId;
    if (!convId) {
      convId = await get().createConversation(`Q&A: ${question.slice(0, 25)}...`);
    }
    
    if (!convId) return;
    
    // Add user message locally
    const userMsg: Message = {
      id: Math.random().toString(),
      conversation_id: convId,
      role: 'user',
      content: question,
      timestamp: new Date().toISOString()
    };
    
    set((state) => ({
      messages: [...state.messages, userMsg],
      isGenerating: true,
      streamingText: '',
      explainability: null
    }));
    
    abortController = new AbortController();
    
    try {
      const res = await fetch(`${API_BASE}/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversation_id: convId,
          document_id: documentId,
          question: question
        }),
        signal: abortController.signal
      });
      
      if (!res.ok) {
        throw new Error(await res.text());
      }
      
      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      if (!reader) return;
      
      let buffer = '';
      
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        
        // Save the last partial line back to the buffer
        buffer = lines.pop() || '';
        
        for (const line of lines) {
          if (line.trim().startsWith('data: ')) {
            const jsonStr = line.replace('data: ', '').trim();
            try {
              const data = JSON.parse(jsonStr);
              
              if (data.type === 'metadata') {
                set({
                  explainability: {
                    selected_section_title: data.selected_section,
                    retrieved_context: data.retrieved_context,
                    raw_prompt: data.raw_prompt,
                    confidence_score: data.confidence_score
                  }
                });
              } else if (data.type === 'token') {
                set((state) => ({
                  streamingText: state.streamingText + data.text
                }));
              } else if (data.type === 'done') {
                set((state) => ({
                  explainability: {
                    ...state.explainability,
                    response_time: data.elapsed_time,
                    tokens_generated: data.tokens_generated,
                    model_name: data.model_name
                  }
                }));
              } else if (data.type === 'error') {
                throw new Error(data.message);
              }
            } catch (err) {
              // Ignore partial JSON parsing errors
            }
          }
        }
      }
      
      // Generation finished successfully, retrieve full conversation history to synchronize
      await get().selectConversation(convId);
      
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        console.log('Generation aborted by user.');
      } else {
        console.error('Error streaming response:', err);
        // Save error message in messages list
        const errorMsg: Message = {
          id: Math.random().toString(),
          conversation_id: convId,
          role: 'assistant',
          content: `Generation failed: ${err instanceof Error ? err.message : 'Unknown error'}. Ensure an LLM model is downloaded and loaded in Settings.`,
          timestamp: new Date().toISOString()
        };
        set((state) => ({
          messages: [...state.messages, errorMsg]
        }));
      }
    } finally {
      set({ isGenerating: false, streamingText: '' });
      abortController = null;
      await get().fetchStats();
    }
  },
  
  stopGeneration: () => {
    if (abortController) {
      abortController.abort();
    }
    set({ isGenerating: false });
  }
}));
