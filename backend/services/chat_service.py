import uuid
from datetime import datetime
from typing import Dict, Any, List, Optional
from backend.database.db import get_db_connection

def create_conversation(title: str = "New Conversation") -> Dict[str, Any]:
    conn = get_db_connection()
    cursor = conn.cursor()
    conv_id = str(uuid.uuid4())
    now = datetime.utcnow().isoformat()
    
    cursor.execute(
        "INSERT INTO conversations (id, title, created_at, is_pinned) VALUES (?, ?, ?, 0)",
        (conv_id, title, now)
    )
    conn.commit()
    conn.close()
    
    return {
        "id": conv_id,
        "title": title,
        "created_at": now,
        "is_pinned": 0
    }

def get_all_conversations() -> List[Dict[str, Any]]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT id, title, created_at, is_pinned FROM conversations ORDER BY is_pinned DESC, created_at DESC")
    rows = cursor.fetchall()
    conn.close()
    return [dict(row) for row in rows]

def get_conversation_messages(conversation_id: str) -> List[Dict[str, Any]]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT id, conversation_id, role, content, timestamp, selected_section_title, confidence_score, retrieved_context, raw_prompt, response_time, tokens_generated, model_name FROM messages WHERE conversation_id = ? ORDER BY timestamp ASC",
        (conversation_id,)
    )
    rows = cursor.fetchall()
    conn.close()
    return [dict(row) for row in rows]

def update_conversation(conversation_id: str, title: Optional[str] = None, is_pinned: Optional[int] = None) -> bool:
    conn = get_db_connection()
    cursor = conn.cursor()
    
    fields = []
    params = []
    if title is not None:
        fields.append("title = ?")
        params.append(title)
    if is_pinned is not None:
        fields.append("is_pinned = ?")
        params.append(is_pinned)
        
    if not fields:
        conn.close()
        return False
        
    params.append(conversation_id)
    query = f"UPDATE conversations SET {', '.join(fields)} WHERE id = ?"
    cursor.execute(query, tuple(params))
    conn.commit()
    rows_affected = cursor.rowcount
    conn.close()
    return rows_affected > 0

def delete_conversation(conversation_id: str) -> bool:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM conversations WHERE id = ?", (conversation_id,))
    conn.commit()
    rows_affected = cursor.rowcount
    conn.close()
    return rows_affected > 0

def save_message(
    conversation_id: str,
    role: str,
    content: str,
    metadata: Optional[Dict[str, Any]] = None
) -> Dict[str, Any]:
    conn = get_db_connection()
    cursor = conn.cursor()
    msg_id = str(uuid.uuid4())
    now = datetime.utcnow().isoformat()
    
    # Extract metadata if available
    selected_section_title = metadata.get("selected_section") if metadata else None
    confidence_score = metadata.get("confidence_score") if metadata else None
    retrieved_context = metadata.get("retrieved_context") if metadata else None
    raw_prompt = metadata.get("raw_prompt") if metadata else None
    response_time = metadata.get("response_time") if metadata else None
    tokens_generated = metadata.get("tokens_generated") if metadata else None
    model_name = metadata.get("model_name") if metadata else None
    
    cursor.execute(
        """
        INSERT INTO messages (
            id, conversation_id, role, content, timestamp, 
            selected_section_title, confidence_score, retrieved_context, 
            raw_prompt, response_time, tokens_generated, model_name
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            msg_id, conversation_id, role, content, now,
            selected_section_title, confidence_score, retrieved_context,
            raw_prompt, response_time, tokens_generated, model_name
        )
    )
    conn.commit()
    conn.close()
    
    return {
        "id": msg_id,
        "conversation_id": conversation_id,
        "role": role,
        "content": content,
        "timestamp": now,
        "selected_section_title": selected_section_title,
        "confidence_score": confidence_score,
        "retrieved_context": retrieved_context,
        "raw_prompt": raw_prompt,
        "response_time": response_time,
        "tokens_generated": tokens_generated,
        "model_name": model_name
    }
