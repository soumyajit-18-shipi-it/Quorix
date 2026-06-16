import os
import gc
import time
import urllib.request
import threading
import psutil
from typing import Dict, Any, List, Optional, Generator, Callable
import llama_cpp

MODELS_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "models_bin")
os.makedirs(MODELS_DIR, exist_ok=True)

# List of supported models
SUPPORTED_MODELS = {
    "Qwen2.5-7B-Instruct.Q4_K_M.gguf": {
        "id": "Qwen2.5-7B-Instruct.Q4_K_M.gguf",
        "name": "Qwen 2.5 7B Instruct",
        "repo": "lmstudio-community/Qwen2.5-7B-Instruct-GGUF",
        "file": "Qwen2.5-7B-Instruct-Q4_K_M.gguf",
        "size_bytes": 4680000000,
        "quantization": "Q4_K_M",
        "context_window": 32768,
        "description": "Mozilla.ai recommended balanced lightweight model with excellent reasoning."
    },
    "Llama-3.2-3B-Instruct.Q4_K_M.gguf": {
        "id": "Llama-3.2-3B-Instruct.Q4_K_M.gguf",
        "name": "Llama 3.2 3B Instruct",
        "repo": "bartowski/Llama-3.2-3B-Instruct-GGUF",
        "file": "Llama-3.2-3B-Instruct-Q4_K_M.gguf",
        "size_bytes": 2020000000,
        "quantization": "Q4_K_M",
        "context_window": 131072,
        "description": "Very fast, small footprint, excellent for limited RAM."
    },
    "Mistral-7B-Instruct-v0.3.Q4_K_M.gguf": {
        "id": "Mistral-7B-Instruct-v0.3.Q4_K_M.gguf",
        "name": "Mistral 7B Instruct v0.3",
        "repo": "lmstudio-community/Mistral-7B-Instruct-v0.3-GGUF",
        "file": "Mistral-7B-Instruct-v0.3-Q4_K_M.gguf",
        "size_bytes": 4370000000,
        "quantization": "Q4_K_M",
        "context_window": 32768,
        "description": "High quality general-purpose model, great instruction following."
    },
    "Gemma-2-2B-it.Q4_K_M.gguf": {
        "id": "Gemma-2-2B-it.Q4_K_M.gguf",
        "name": "Gemma 2 2B Instruct",
        "repo": "lmstudio-community/gemma-2-2b-it-GGUF",
        "file": "gemma-2-2b-it-Q4_K_M.gguf",
        "size_bytes": 1620000000,
        "quantization": "Q4_K_M",
        "context_window": 8192,
        "description": "Google's ultra-lightweight model with strong base capabilities."
    }
}

# State management
_active_model: Optional[llama_cpp.Llama] = None
_active_model_id: Optional[str] = None
_download_progress: Dict[str, Dict[str, Any]] = {}
_lock = threading.Lock()

def get_models_status() -> List[Dict[str, Any]]:
    """
    Returns the list of all supported models with status details
    (e.g., downloaded, active, size, path).
    """
    status_list = []
    
    # Calculate system RAM details
    virtual_mem = psutil.virtual_memory()
    total_ram = virtual_mem.total
    available_ram = virtual_mem.available
    ram_usage_percent = virtual_mem.percent
    
    for model_id, info in SUPPORTED_MODELS.items():
        model_path = os.path.join(MODELS_DIR, info["file"])
        is_downloaded = os.path.exists(model_path)
        actual_size = os.path.getsize(model_path) if is_downloaded else 0
        
        # Check download progress
        progress = _download_progress.get(model_id, {})
        
        status_list.append({
            "id": model_id,
            "name": info["name"],
            "repo": info["repo"],
            "file": info["file"],
            "description": info["description"],
            "size_bytes": info["size_bytes"],
            "quantization": info["quantization"],
            "context_window": info["context_window"],
            "is_downloaded": is_downloaded,
            "actual_size": actual_size,
            "is_loaded": _active_model_id == model_id,
            "download_status": progress.get("status", "idle" if not is_downloaded else "completed"),
            "download_percent": progress.get("percent", 0.0),
            "downloaded_bytes": progress.get("downloaded_bytes", 0),
            "total_bytes": progress.get("total_bytes", info["size_bytes"])
        })
        
    return status_list

def download_model_task(model_id: str):
    """
    Background thread worker for downloading a model.
    """
    if model_id not in SUPPORTED_MODELS:
        return
        
    info = SUPPORTED_MODELS[model_id]
    url = f"https://huggingface.co/{info['repo']}/resolve/main/{info['file']}"
    dest_path = os.path.join(MODELS_DIR, info["file"])
    temp_dest_path = dest_path + ".tmp"
    
    _download_progress[model_id] = {
        "status": "downloading",
        "percent": 0.0,
        "downloaded_bytes": 0,
        "total_bytes": info["size_bytes"]
    }
    
    try:
        # Custom request to handle redirects and user-agent
        req = urllib.request.Request(
            url, 
            headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}
        )
        
        with urllib.request.urlopen(req) as response:
            total_size = int(response.info().get('Content-Length', info["size_bytes"]))
            downloaded = 0
            block_size = 1024 * 64 # 64KB blocks
            
            _download_progress[model_id]["total_bytes"] = total_size
            
            with open(temp_dest_path, "wb") as f:
                while True:
                    buffer = response.read(block_size)
                    if not buffer:
                        break
                    f.write(buffer)
                    downloaded += len(buffer)
                    
                    percent = min(100.0, (downloaded / total_size) * 100)
                    _download_progress[model_id].update({
                        "percent": round(percent, 2),
                        "downloaded_bytes": downloaded
                    })
                    
        # Rename tmp to final destination
        if os.path.exists(dest_path):
            os.remove(dest_path)
        os.rename(temp_dest_path, dest_path)
        
        _download_progress[model_id].update({
            "status": "completed",
            "percent": 100.0,
            "downloaded_bytes": total_size
        })
        
    except Exception as e:
        if os.path.exists(temp_dest_path):
            try:
                os.remove(temp_dest_path)
            except:
                pass
        _download_progress[model_id] = {
            "status": "failed",
            "percent": 0.0,
            "downloaded_bytes": 0,
            "total_bytes": info["size_bytes"],
            "error": str(e)
        }

def start_download_model(model_id: str) -> bool:
    """
    Triggers background thread to download the model if not already downloading/downloaded.
    """
    if model_id not in SUPPORTED_MODELS:
        return False
        
    status = _download_progress.get(model_id, {}).get("status", "")
    if status == "downloading":
        return True
        
    dest_path = os.path.join(MODELS_DIR, SUPPORTED_MODELS[model_id]["file"])
    if os.path.exists(dest_path) and status != "failed":
        return True
        
    t = threading.Thread(target=download_model_task, args=(model_id,))
    t.daemon = True
    t.start()
    return True

def unload_model():
    """
    Unloads the currently loaded LLM and runs garbage collection.
    """
    global _active_model, _active_model_id
    with _lock:
        if _active_model is not None:
            # Explicitly delete reference and call gc to free RAM immediately
            _active_model = None
            _active_model_id = None
            gc.collect()
            time.sleep(0.5)

def load_model(model_id: str, settings: Dict[str, Any]) -> bool:
    """
    Loads a model into RAM using user settings.
    """
    global _active_model, _active_model_id
    
    if model_id not in SUPPORTED_MODELS:
        raise ValueError(f"Model ID '{model_id}' is not supported.")
        
    info = SUPPORTED_MODELS[model_id]
    model_path = os.path.join(MODELS_DIR, info["file"])
    
    if not os.path.exists(model_path):
        raise FileNotFoundError(f"Model file not found. Please download '{model_id}' first.")
        
    # Unload any active model first
    unload_model()
    
    with _lock:
        try:
            # Extract configuration settings
            n_ctx = settings.get("context_length", 4096)
            n_gpu_layers = settings.get("gpu_layers", 0)
            n_threads = settings.get("threads", 4)
            
            # Initialize llama.cpp Llama instance
            # verbose=False reduces console noise, seed=-1 is random
            _active_model = llama_cpp.Llama(
                model_path=model_path,
                n_ctx=n_ctx,
                n_gpu_layers=n_gpu_layers,
                n_threads=n_threads,
                verbose=False
            )
            _active_model_id = model_id
            return True
        except Exception as e:
            _active_model = None
            _active_model_id = None
            raise RuntimeError(f"Failed to load model {model_id}: {str(e)}")

def get_active_model() -> Tuple[Optional[llama_cpp.Llama], Optional[str]]:
    """
    Returns the loaded Llama instance and its ID.
    """
    return _active_model, _active_model_id

def get_ram_usage() -> Dict[str, Any]:
    """
    Returns current RAM usage metrics of the system.
    """
    virtual_mem = psutil.virtual_memory()
    return {
        "used_gb": round(virtual_mem.used / (1024**3), 2),
        "total_gb": round(virtual_mem.total / (1024**3), 2),
        "percent": virtual_mem.percent,
        "available_gb": round(virtual_mem.available / (1024**3), 2)
    }

def generate_response(
    prompt: str, 
    settings: Dict[str, Any]
) -> Generator[Dict[str, Any], None, None]:
    """
    Generates response from the active model, yielding structured chunks for streaming.
    Includes token count, generation speed, response time.
    """
    global _active_model, _active_model_id
    
    if _active_model is None:
        raise RuntimeError("No model loaded. Please load a model before asking questions.")
        
    temperature = settings.get("temperature", 0.7)
    top_p = settings.get("top_p", 0.9)
    top_k = settings.get("top_k", 40)
    max_tokens = settings.get("max_tokens", 512)
    
    # We must support cancellation via a signal or check. 
    # Since HTTP streaming response checks for client disconnect, we check it in the api.
    
    start_time = time.time()
    tokens_generated = 0
    text_buffer = ""
    
    try:
        # Create Completion stream
        stream = _active_model.create_completion(
            prompt=prompt,
            max_tokens=max_tokens,
            temperature=temperature,
            top_p=top_p,
            top_k=top_k,
            stream=True
        )
        
        for chunk in stream:
            choices = chunk.get("choices", [])
            if not choices:
                continue
                
            text = choices[0].get("text", "")
            text_buffer += text
            tokens_generated += 1
            
            elapsed = time.time() - start_time
            speed = tokens_generated / elapsed if elapsed > 0 else 0
            
            yield {
                "type": "token",
                "text": text,
                "tokens_generated": tokens_generated,
                "elapsed_time": round(elapsed, 3),
                "speed_tps": round(speed, 2)
            }
            
        final_elapsed = time.time() - start_time
        final_speed = tokens_generated / final_elapsed if final_elapsed > 0 else 0
        
        yield {
            "type": "done",
            "full_text": text_buffer,
            "tokens_generated": tokens_generated,
            "elapsed_time": round(final_elapsed, 3),
            "speed_tps": round(final_speed, 2),
            "model_name": SUPPORTED_MODELS[_active_model_id]["name"]
        }
        
    except Exception as e:
        yield {
            "type": "error",
            "message": str(e)
        }
