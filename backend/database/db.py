import sqlite3
import os
from datetime import datetime
from typing import Dict, Any, List, Optional

DB_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "quorix.db")

def get_db_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Documents table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS documents (
        id TEXT PRIMARY KEY,
        filename TEXT NOT NULL,
        pages INTEGER NOT NULL,
        upload_time TIMESTAMP NOT NULL,
        file_size INTEGER NOT NULL,
        word_count INTEGER DEFAULT 0,
        section_count INTEGER DEFAULT 0
    )
    """)
    
    # Sections table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS sections (
        id TEXT PRIMARY KEY,
        document_id TEXT NOT NULL,
        title TEXT NOT NULL,
        parent_title TEXT,
        content TEXT NOT NULL,
        page_number INTEGER NOT NULL,
        FOREIGN KEY (document_id) REFERENCES documents (id) ON DELETE CASCADE
    )
    """)
    
    # Conversations table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS conversations (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        created_at TIMESTAMP NOT NULL,
        is_pinned INTEGER DEFAULT 0
    )
    """)
    
    # Messages table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        conversation_id TEXT NOT NULL,
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        timestamp TIMESTAMP NOT NULL,
        selected_section_title TEXT,
        confidence_score REAL,
        retrieved_context TEXT,
        raw_prompt TEXT,
        response_time REAL,
        tokens_generated INTEGER,
        model_name TEXT,
        FOREIGN KEY (conversation_id) REFERENCES conversations (id) ON DELETE CASCADE
    )
    """)
    
    # Settings table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS settings (
        id INTEGER PRIMARY KEY CHECK (id = 1), -- Single row settings
        temperature REAL NOT NULL DEFAULT 0.7,
        top_p REAL NOT NULL DEFAULT 0.9,
        top_k INTEGER NOT NULL DEFAULT 40,
        max_tokens INTEGER NOT NULL DEFAULT 512,
        context_length INTEGER NOT NULL DEFAULT 4096,
        gpu_layers INTEGER NOT NULL DEFAULT 0,
        threads INTEGER NOT NULL DEFAULT 4,
        model_name TEXT NOT NULL DEFAULT 'Qwen2.5-7B-Instruct.Q4_K_M.gguf'
    )
    """)
    
    # Insert default settings if they do not exist
    cursor.execute("SELECT COUNT(*) FROM settings")
    if cursor.fetchone()[0] == 0:
        cursor.execute("""
        INSERT INTO settings (id, temperature, top_p, top_k, max_tokens, context_length, gpu_layers, threads, model_name)
        VALUES (1, 0.7, 0.9, 40, 512, 4096, 0, 4, 'Qwen2.5-7B-Instruct.Q4_K_M.gguf')
        """)
    
    conn.commit()
    conn.close()

if __name__ == "__main__":
    init_db()
    print("Database initialized successfully at:", DB_PATH)
