from typing import Dict, Any
from backend.database.db import get_db_connection

def get_settings() -> Dict[str, Any]:
    """
    Retrieves the global application settings from database.
    """
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT temperature, top_p, top_k, max_tokens, context_length, gpu_layers, threads, model_name FROM settings WHERE id = 1")
    row = cursor.fetchone()
    conn.close()
    
    if not row:
        # Fallback dictionary if database query fails or is empty
        return {
            "temperature": 0.7,
            "top_p": 0.9,
            "top_k": 40,
            "max_tokens": 512,
            "context_length": 4096,
            "gpu_layers": 0,
            "threads": 4,
            "model_name": "Qwen2.5-7B-Instruct.Q4_K_M.gguf"
        }
        
    return dict(row)

def save_settings(settings: Dict[str, Any]) -> bool:
    """
    Saves/Updates global application settings. Supports partial updates.
    """
    conn = get_db_connection()
    cursor = conn.cursor()
    
    fields = []
    params = []
    
    allowed_keys = [
        "temperature", "top_p", "top_k", "max_tokens", 
        "context_length", "gpu_layers", "threads", "model_name"
    ]
    
    for key in allowed_keys:
        if key in settings:
            fields.append(f"{key} = ?")
            params.append(settings[key])
            
    if not fields:
        conn.close()
        return False
        
    query = f"UPDATE settings SET {', '.join(fields)} WHERE id = 1"
    cursor.execute(query, tuple(params))
    conn.commit()
    rows_affected = cursor.rowcount
    conn.close()
    return rows_affected > 0
