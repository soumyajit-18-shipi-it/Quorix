import os
import sys
import json
from typing import Dict, Any, List, Optional
from fastapi import FastAPI, UploadFile, File, HTTPException, BackgroundTasks, Body
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

# Add project root directory to path to ensure backend package imports work correctly
sys.path.append(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

from backend.database.db import init_db
from backend.services.document_service import (
    save_uploaded_file,
    process_and_save_document,
    get_all_documents,
    get_document_by_id,
    delete_document,
    get_document_sections,
    build_section_tree,
    global_search
)
from backend.llm.model_manager import (
    get_models_status,
    start_download_model,
    load_model,
    unload_model,
    get_ram_usage,
    get_active_model
)
from backend.services.settings_service import get_settings, save_settings
from backend.services.chat_service import (
    create_conversation,
    get_all_conversations,
    get_conversation_messages,
    update_conversation,
    delete_conversation,
    save_message
)
from backend.services.qa_pipeline import run_qa_pipeline

# Initialize DB on startup
init_db()

app = FastAPI(
    title="Quorix Backend",
    description="Local-first Document Q&A backend powered by PyMuPDF4LLM and Llama.cpp",
    version="1.0.0"
)

# Configure CORS for Next.js frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all origins for local deployment
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Pydantic schemas for requests
class ExtractRequest(BaseModel):
    file_path: str
    filename: str

class LoadModelRequest(BaseModel):
    model_id: str

class SettingsRequest(BaseModel):
    temperature: Optional[float] = None
    top_p: Optional[float] = None
    top_k: Optional[int] = None
    max_tokens: Optional[int] = None
    context_length: Optional[int] = None
    gpu_layers: Optional[int] = None
    threads: Optional[int] = None
    model_name: Optional[str] = None

class AskRequest(BaseModel):
    conversation_id: str
    document_id: str
    question: str

class ConversationCreateRequest(BaseModel):
    title: Optional[str] = "New Chat"

class ConversationUpdateRequest(BaseModel):
    title: Optional[str] = None
    is_pinned: Optional[int] = None

# PDF Upload & Extraction
@app.post("/upload")
async def upload_file(file: UploadFile = File(...)):
    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Only PDF files are supported.")
        
    try:
        content = await file.read()
        dest_path = save_uploaded_file(file.filename, content)
        return {
            "success": True,
            "filename": file.filename,
            "file_path": dest_path,
            "file_size": len(content)
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Upload failed: {str(e)}")

@app.post("/extract")
async def extract_document(payload: ExtractRequest):
    if not os.path.exists(payload.file_path):
        raise HTTPException(status_code=404, detail="Uploaded file not found.")
        
    try:
        # Run extraction and save to DB + JSON
        metadata = process_and_save_document(payload.file_path, payload.filename)
        # Clean up temporary uploaded file once processed
        try:
            os.remove(payload.file_path)
        except:
            pass
        return {
            "success": True,
            "document": metadata
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Extraction failed: {str(e)}")

# Documents
@app.get("/documents")
async def list_documents():
    try:
        return get_all_documents()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/document/{id}")
async def get_document(id: str):
    doc = get_document_by_id(id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    
    sections = get_document_sections(id)
    tree = build_section_tree(sections)
    return {
        "metadata": doc,
        "sections": sections,
        "tree": tree
    }

@app.delete("/document/{id}")
async def remove_document(id: str):
    success = delete_document(id)
    if not success:
        raise HTTPException(status_code=404, detail="Document not found or already deleted.")
    return {"success": True, "message": "Document deleted successfully."}

# Chat History
@app.get("/history")
async def list_history():
    return get_all_conversations()

@app.post("/history")
async def add_conversation(payload: ConversationCreateRequest):
    return create_conversation(payload.title)

@app.get("/history/{id}")
async def get_chat_history(id: str):
    messages = get_conversation_messages(id)
    return {
        "conversation_id": id,
        "messages": messages
    }

@app.put("/history/{id}")
async def rename_or_pin_chat(id: str, payload: ConversationUpdateRequest):
    success = update_conversation(id, title=payload.title, is_pinned=payload.is_pinned)
    if not success:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    return {"success": True}

@app.delete("/history/{id}")
async def remove_history(id: str):
    success = delete_conversation(id)
    if not success:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    return {"success": True}

# LLM Model Management
@app.get("/models")
async def get_models():
    return get_models_status()

@app.post("/download-model")
async def trigger_download(payload: LoadModelRequest, background_tasks: BackgroundTasks):
    success = start_download_model(payload.model_id)
    if not success:
        raise HTTPException(status_code=400, detail="Invalid model ID.")
    return {"success": True, "message": "Download started in background."}

@app.post("/load-model")
async def load_llm_model(payload: LoadModelRequest):
    try:
        settings = get_settings()
        # Ensure we record the loaded model name in database settings
        save_settings({"model_name": payload.model_id})
        
        success = load_model(payload.model_id, settings)
        return {"success": success, "loaded_model": payload.model_id}
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/unload-model")
async def unload_llm_model():
    try:
        unload_model()
        return {"success": True, "message": "Model unloaded."}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Settings
@app.get("/settings")
async def get_app_settings():
    return get_settings()

@app.post("/settings")
async def save_app_settings(payload: SettingsRequest):
    success = save_settings(payload.model_dump(exclude_unset=True))
    # If the active model needs to be re-initialized with new parameters, the client can request /load-model
    # We return status of whether settings saved
    return {"success": success}

# Q&A Pipeline (Sync & Streaming)
@app.post("/ask")
async def ask_question(payload: AskRequest):
    settings = get_settings()
    
    # Run pipeline generator synchronously to collect full answer
    # This is a fallback/alternative to streaming
    try:
        generator = run_qa_pipeline(
            conversation_id=payload.conversation_id,
            document_id=payload.document_id,
            question=payload.question,
            settings=settings
        )
        
        metadata = None
        full_text = ""
        done_data = {}
        
        for chunk in generator:
            if chunk["type"] == "metadata":
                metadata = chunk
            elif chunk["type"] == "token":
                full_text += chunk["text"]
            elif chunk["type"] == "done":
                done_data = chunk
            elif chunk["type"] == "error":
                raise HTTPException(status_code=500, detail=chunk["message"])
                
        # Save user message
        save_message(payload.conversation_id, "user", payload.question)
        
        # Save AI message with metadata
        ai_msg = save_message(
            payload.conversation_id,
            "assistant",
            full_text,
            metadata={
                "selected_section": metadata["selected_section"] if metadata else None,
                "confidence_score": metadata["confidence_score"] if metadata else None,
                "retrieved_context": metadata["retrieved_context"] if metadata else None,
                "raw_prompt": metadata["raw_prompt"] if metadata else None,
                "response_time": done_data.get("elapsed_time", 0.0),
                "tokens_generated": done_data.get("tokens_generated", 0),
                "model_name": done_data.get("model_name", "Unknown")
            }
        )
        
        return {
            "answer": full_text,
            "explainability": ai_msg
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/stream")
async def stream_question(payload: AskRequest):
    settings = get_settings()
    
    def event_generator():
        # First save user message in db
        save_message(payload.conversation_id, "user", payload.question)
        
        generator = run_qa_pipeline(
            conversation_id=payload.conversation_id,
            document_id=payload.document_id,
            question=payload.question,
            settings=settings
        )
        
        metadata = None
        full_text = ""
        done_data = {}
        
        for chunk in generator:
            # Send chunk to client as Server-Sent Event
            yield f"data: {json.dumps(chunk)}\n\n"
            
            # Cache values to save in database at the end of stream
            if chunk["type"] == "metadata":
                metadata = chunk
            elif chunk["type"] == "token":
                full_text += chunk["text"]
            elif chunk["type"] == "done":
                done_data = chunk
            elif chunk["type"] == "error":
                return
                
        # Once generation completes, save AI message in database
        if metadata:
            save_message(
                payload.conversation_id,
                "assistant",
                full_text,
                metadata={
                    "selected_section": metadata.get("selected_section"),
                    "confidence_score": metadata.get("confidence_score"),
                    "retrieved_context": metadata.get("retrieved_context"),
                    "raw_prompt": metadata.get("raw_prompt"),
                    "response_time": done_data.get("elapsed_time", 0.0),
                    "tokens_generated": done_data.get("tokens_generated", 0),
                    "model_name": done_data.get("model_name", "Unknown")
                }
            )
            
    return StreamingResponse(event_generator(), media_type="text/event-stream")

# Global Search
@app.get("/search")
async def search_query(q: str):
    try:
        return global_search(q)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# System Statistics
@app.get("/stats")
async def get_system_stats():
    active_model_instance, active_model_id = get_active_model()
    ram = get_ram_usage()
    return {
        "ram": ram,
        "active_model_id": active_model_id,
        "is_model_loaded": active_model_instance is not None
    }

if __name__ == "__main__":
    import uvicorn
    # In Windows, we run on localhost
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
