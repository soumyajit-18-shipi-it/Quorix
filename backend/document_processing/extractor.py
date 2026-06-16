import os
import uuid
import pymupdf4llm
from datetime import datetime
from typing import Dict, Any, List, Optional, Tuple

def extract_pdf_sections(pdf_path: str, document_id: str) -> Tuple[Dict[str, Any], List[Dict[str, Any]]]:
    """
    Extracts pages from a PDF, splits them into hierarchical sections based on headings,
    and returns document metadata and the list of sections.
    """
    if not os.path.exists(pdf_path):
        raise FileNotFoundError(f"PDF file not found at {pdf_path}")
        
    # Extract markdown page chunks
    page_chunks = pymupdf4llm.to_markdown(pdf_path, page_chunks=True)
    
    total_pages = len(page_chunks)
    filename = os.path.basename(pdf_path)
    file_size = os.path.getsize(pdf_path)
    
    sections = []
    active_headings = {0: "Root"}  # Level 0 is Root
    
    # Initialize the first section (default context before any headings are found)
    current_section = {
        "id": str(uuid.uuid4()),
        "document_id": document_id,
        "title": "Introduction",  # Default title if no headings are encountered yet
        "parent_title": None,
        "content_lines": [],
        "page_number": 1
    }
    
    total_words = 0
    
    for page_idx, page in enumerate(page_chunks):
        page_num = page_idx + 1
        text = page.get("text", "")
        
        # Calculate word count for the page
        total_words += len(text.split())
        
        lines = text.split("\n")
        for line in lines:
            stripped = line.strip()
            
            # Check if line is a markdown heading (e.g., #, ##, ###)
            if stripped.startswith("#"):
                parts = stripped.split(maxsplit=1)
                if len(parts) > 0 and all(c == "#" for c in parts[0]):
                    level = len(parts[0])
                    title = parts[1].strip() if len(parts) > 1 else f"Untitled Section {level}"
                    
                    # Remove any markdown trailing hashes if present (e.g., "## Title ##")
                    title = title.rstrip("#").strip()
                    
                    # If current section has content, save it before starting a new one
                    if current_section["content_lines"]:
                        content_str = "\n".join(current_section["content_lines"]).strip()
                        if content_str:
                            sections.append({
                                "id": current_section["id"],
                                "document_id": current_section["document_id"],
                                "title": current_section["title"],
                                "parent_title": current_section["parent_title"],
                                "content": content_str,
                                "page_number": current_section["page_number"]
                            })
                    
                    # Update active headings for hierarchy tracking
                    active_headings[level] = title
                    # Clear deeper levels
                    for l in list(active_headings.keys()):
                        if l > level:
                            active_headings[l] = None
                            
                    # Find immediate parent heading
                    parent_title = None
                    for l in range(level - 1, 0, -1):
                        if l in active_headings and active_headings[l]:
                            parent_title = active_headings[l]
                            break
                    
                    # Initialize new section
                    current_section = {
                        "id": str(uuid.uuid4()),
                        "document_id": document_id,
                        "title": title,
                        "parent_title": parent_title,
                        "content_lines": [],
                        "page_number": page_num
                    }
                    continue
            
            # Append non-heading lines to the current section
            current_section["content_lines"].append(line)
            
    # Save the last section
    if current_section["content_lines"]:
        content_str = "\n".join(current_section["content_lines"]).strip()
        if content_str or len(sections) == 0:  # Save if there is content or it's the only section
            sections.append({
                "id": current_section["id"],
                "document_id": current_section["document_id"],
                "title": current_section["title"],
                "parent_title": current_section["parent_title"],
                "content": content_str,
                "page_number": current_section["page_number"]
            })
            
    # Clean up sections: remove sections with empty content unless it's the only one
    cleaned_sections = []
    for s in sections:
        if s["content"].strip() or s["title"] != "Introduction":
            cleaned_sections.append(s)
            
    if not cleaned_sections and sections:
        cleaned_sections = [sections[0]]
        
    doc_metadata = {
        "id": document_id,
        "filename": filename,
        "pages": total_pages,
        "upload_time": datetime.utcnow().isoformat(),
        "file_size": file_size,
        "word_count": total_words,
        "section_count": len(cleaned_sections)
    }
    
    return doc_metadata, cleaned_sections

if __name__ == "__main__":
    # Test script if run directly
    import sys
    if len(sys.argv) > 1:
        pdf = sys.argv[1]
        print(f"Testing extraction on: {pdf}")
        meta, secs = extract_pdf_sections(pdf, "test-id")
        print("Metadata:", meta)
        print(f"Extracted {len(secs)} sections.")
        for idx, sec in enumerate(secs[:5]):
            print(f"[{idx}] Page {sec['page_number']} | Title: {sec['title']} (Parent: {sec['parent_title']})")
            print("Content preview:", repr(sec['content'][:100]))
            print("-" * 40)
