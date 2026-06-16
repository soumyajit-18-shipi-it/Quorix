import os
import json
import uuid
import re
from typing import Dict, Any, List, Optional, Tuple
from backend.database.db import get_db_connection
from backend.document_processing.extractor import extract_pdf_sections

UPLOAD_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "uploads")
JSON_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "extracted_json")

os.makedirs(UPLOAD_DIR, exist_ok=True)
os.makedirs(JSON_DIR, exist_ok=True)

def save_uploaded_file(filename: str, content: bytes) -> str:
    """
    Saves uploaded raw bytes to the uploads folder.
    Returns the absolute path to the file.
    """
    # Create unique filename to prevent overwrite
    ext = os.path.splitext(filename)[1]
    unique_filename = f"{uuid.uuid4()}{ext}"
    dest_path = os.path.join(UPLOAD_DIR, unique_filename)
    
    with open(dest_path, "wb") as f:
        f.write(content)
        
    return dest_path

def process_and_save_document(pdf_path: str, original_filename: str) -> Dict[str, Any]:
    """
    Processes the PDF, extracts sections, saves to DB and JSON file.
    """
    document_id = str(uuid.uuid4())
    
    # Run extractor
    doc_metadata, sections = extract_pdf_sections(pdf_path, document_id)
    # Restore original filename in metadata
    doc_metadata["filename"] = original_filename
    
    # 1. Save to SQLite
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Insert document
    cursor.execute(
        """
        INSERT INTO documents (id, filename, pages, upload_time, file_size, word_count, section_count)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        (
            doc_metadata["id"],
            doc_metadata["filename"],
            doc_metadata["pages"],
            doc_metadata["upload_time"],
            doc_metadata["file_size"],
            doc_metadata["word_count"],
            doc_metadata["section_count"]
        )
    )
    
    # Insert sections
    for sec in sections:
        cursor.execute(
            """
            INSERT INTO sections (id, document_id, title, parent_title, content, page_number)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                sec["id"],
                sec["document_id"],
                sec["title"],
                sec["parent_title"],
                sec["content"],
                sec["page_number"]
            )
        )
        
    conn.commit()
    conn.close()
    
    # 2. Save sections to JSON file
    json_path = os.path.join(JSON_DIR, f"{document_id}.json")
    with open(json_path, "w", encoding="utf-8") as f:
        json.dump({
            "metadata": doc_metadata,
            "sections": sections
        }, f, indent=2, ensure_ascii=False)
        
    return doc_metadata

def get_all_documents() -> List[Dict[str, Any]]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT id, filename, pages, upload_time, file_size, word_count, section_count FROM documents ORDER BY upload_time DESC")
    rows = cursor.fetchall()
    conn.close()
    return [dict(row) for row in rows]

def get_document_by_id(document_id: str) -> Optional[Dict[str, Any]]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT id, filename, pages, upload_time, file_size, word_count, section_count FROM documents WHERE id = ?", (document_id,))
    row = cursor.fetchone()
    conn.close()
    if not row:
        return None
    return dict(row)

def delete_document(document_id: str) -> bool:
    # Get filename to delete local file if needed
    doc = get_document_by_id(document_id)
    if not doc:
        return False
        
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM documents WHERE id = ?", (document_id,))
    conn.commit()
    rows_affected = cursor.rowcount
    conn.close()
    
    # Delete JSON file
    json_path = os.path.join(JSON_DIR, f"{document_id}.json")
    if os.path.exists(json_path):
        try:
            os.remove(json_path)
        except:
            pass
            
    return rows_affected > 0

def get_document_sections(document_id: str) -> List[Dict[str, Any]]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT id, title, parent_title, content, page_number FROM sections WHERE document_id = ? ORDER BY page_number ASC", (document_id,))
    rows = cursor.fetchall()
    conn.close()
    return [dict(row) for row in rows]

def build_section_tree(sections: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """
    Constructs a hierarchical section tree from flat list of sections.
    """
    # Map title -> node
    title_to_node = {}
    for sec in sections:
        title_to_node[sec["title"]] = {
            "id": sec["id"],
            "title": sec["title"],
            "parent_title": sec["parent_title"],
            "page_number": sec["page_number"],
            "content": sec["content"],
            "children": []
        }
        
    roots = []
    for sec in sections:
        node = title_to_node[sec["title"]]
        parent_title = sec["parent_title"]
        if parent_title and parent_title in title_to_node:
            title_to_node[parent_title]["children"].append(node)
        else:
            # Check if this node is already a root or if it's orphaned
            # Prevent duplicate roots
            if node not in roots:
                roots.append(node)
                
    return roots

def global_search(query: str) -> List[Dict[str, Any]]:
    """
    Searches across documents and sections, returning matches with highlights.
    """
    if not query.strip():
        return []
        
    conn = get_db_connection()
    cursor = conn.cursor()
    
    sql = """
    SELECT s.id as section_id, s.title as section_title, s.content as section_content, 
           s.page_number, d.id as document_id, d.filename as document_name
    FROM sections s
    JOIN documents d ON s.document_id = d.id
    WHERE s.title LIKE ? OR s.content LIKE ? OR d.filename LIKE ?
    LIMIT 30
    """
    
    search_term = f"%{query}%"
    cursor.execute(sql, (search_term, search_term, search_term))
    rows = cursor.fetchall()
    conn.close()
    
    results = []
    query_pattern = re.compile(re.escape(query), re.IGNORECASE)
    
    for row in rows:
        r = dict(row)
        content = r["section_content"]
        title = r["section_title"]
        doc_name = r["document_name"]
        
        # Find highlighting matching snippets
        highlighted_content = ""
        match = query_pattern.search(content)
        if match:
            start = max(0, match.start() - 60)
            end = min(len(content), match.end() + 60)
            snippet = content[start:end]
            if start > 0:
                snippet = "..." + snippet
            if end < len(content):
                snippet = snippet + "..."
            # Highlight query in snippet
            highlighted_content = query_pattern.sub(lambda m: f"<mark class='bg-fuchsia-500/30 text-fuchsia-200 px-1 rounded'>{m.group(0)}</mark>", snippet)
        else:
            highlighted_content = content[:120] + "..." if len(content) > 120 else content
            
        highlighted_title = query_pattern.sub(lambda m: f"<mark class='bg-fuchsia-500/30 text-fuchsia-200 px-1 rounded'>{m.group(0)}</mark>", title)
        highlighted_doc = query_pattern.sub(lambda m: f"<mark class='bg-fuchsia-500/30 text-fuchsia-200 px-1 rounded'>{m.group(0)}</mark>", doc_name)
        
        results.append({
            "section_id": r["section_id"],
            "section_title": title,
            "highlighted_title": highlighted_title,
            "document_id": r["document_id"],
            "document_name": doc_name,
            "highlighted_document": highlighted_doc,
            "page_number": r["page_number"],
            "snippet": highlighted_content
        })
        
    return results
