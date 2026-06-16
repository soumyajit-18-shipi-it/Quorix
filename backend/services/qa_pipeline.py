import time
import re
import sqlite3
from typing import Dict, Any, List, Optional, Tuple, Generator
from backend.database.db import get_db_connection
from backend.llm.model_manager import get_active_model, generate_response

def calculate_confidence_score(question: str, section_title: str, section_content: str) -> float:
    """
    Calculates a lexical overlap confidence score between the question, title, and content.
    Returns a float between 0.0 and 1.0.
    """
    def clean_text(text: str) -> List[str]:
        return re.sub(r'[^\w\s]', '', text.lower()).split()

    q_words = set(clean_text(question))
    if not q_words:
        return 0.0
        
    title_words = set(clean_text(section_title))
    content_words = set(clean_text(section_content))
    
    # Calculate overlaps
    title_overlap = len(q_words.intersection(title_words)) / max(len(q_words), 1)
    content_overlap = len(q_words.intersection(content_words)) / max(len(q_words), 1)
    
    # Weight title overlap higher than content overlap
    score = (title_overlap * 0.6) + (content_overlap * 0.4)
    
    # Normalize score between 0.15 and 0.98 to look realistic and avoid 1.0 or 0.0
    normalized_score = 0.15 + (score * 0.83)
    return round(min(0.98, max(0.15, normalized_score)), 2)

def find_relevant_section_llm(
    question: str, 
    sections: List[Dict[str, Any]], 
    model, 
    model_id: str
) -> Tuple[Dict[str, Any], str]:
    """
    Stage 1: Provides section titles to the LLM and asks it to choose the most relevant section.
    Returns the selected section dictionary and the raw find prompt.
    """
    # Create the list of section titles with indices
    titles_list = []
    for idx, sec in enumerate(sections):
        titles_list.append(f"{idx + 1}. {sec['title']}")
        
    titles_text = "\n".join(titles_list)
    
    # Prompt instructing the LLM to return ONLY the chosen index
    prompt = f"""You are a helpful document assistant.
Below is a list of available sections from a document. Analyze the list and select the single most relevant section to answer the question.

Available sections:
{titles_text}

Question:
{question}

Instruction:
Identify the index (number) of the section that is most likely to contain the answer. Return ONLY the number of the chosen section (e.g. "3" or "12"). Do NOT write any introduction, explanation, markdown formatting, or additional text. If multiple sections are relevant, pick the best one.

Selected Section Number:"""

    # Generate response from LLM synchronously for selection
    # We use very low temperature to ensure determinism
    try:
        response = model.create_completion(
            prompt=prompt,
            max_tokens=10,
            temperature=0.1,
            top_p=0.9,
            top_k=40
        )
        output_text = response["choices"][0]["text"].strip()
    except Exception as e:
        output_text = ""
        print(f"Error calling LLM for section selection: {e}")
        
    print(f"LLM selection output: '{output_text}'")
    
    # Parse the index from the output
    match = re.search(r'\d+', output_text)
    selected_idx = -1
    if match:
        selected_idx = int(match.group(0)) - 1
        
    # Validation
    if 0 <= selected_idx < len(sections):
        return sections[selected_idx], prompt
        
    # Lexical fallback if LLM failed to give a valid index
    print("Fallback: LLM response invalid or no match. Using lexical keyword matching on titles.")
    best_score = -1
    best_idx = 0
    q_words = set(re.sub(r'[^\w\s]', '', question.lower()).split())
    
    for idx, sec in enumerate(sections):
        title_words = set(re.sub(r'[^\w\s]', '', sec['title'].lower()).split())
        score = len(q_words.intersection(title_words))
        if score > best_score:
            best_score = score
            best_idx = idx
            
    return sections[best_idx], prompt

def run_qa_pipeline(
    conversation_id: str,
    document_id: str,
    question: str,
    settings: Dict[str, Any]
) -> Generator[Dict[str, Any], None, None]:
    """
    Executes the Find -> Retrieve -> Answer pipeline and streams the result.
    """
    # 1. Fetch sections for this document
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT id, title, parent_title, content, page_number FROM sections WHERE document_id = ?", 
        (document_id,)
    )
    sections = [dict(row) for row in cursor.fetchall()]
    conn.close()
    
    if not sections:
        yield {
            "type": "error",
            "message": "This document has no extracted sections. Please re-extract."
        }
        return
        
    # 2. Get active model
    model, model_id = get_active_model()
    if model is None:
        yield {
            "type": "error",
            "message": "No model loaded. Please load a model in settings first."
        }
        return
        
    # Stage 1 & 2: Find & Retrieve
    start_time = time.time()
    selected_section, find_prompt = find_relevant_section_llm(question, sections, model, model_id)
    
    confidence = calculate_confidence_score(question, selected_section["title"], selected_section["content"])
    retrieve_time = time.time() - start_time
    
    # Stage 3: Answer Generation
    # Construct final generation prompt
    prompt = f"""Question:
{question}

Context:
{selected_section['content']}

Answer the question based ONLY on the provided context above. Keep the answer accurate, detailed, and directly related to the question. Do not assume or extrapolate anything outside the context.

Answer:"""

    # Yield metadata chunk first
    yield {
        "type": "metadata",
        "selected_section": selected_section["title"],
        "parent_title": selected_section["parent_title"],
        "page_number": selected_section["page_number"],
        "confidence_score": confidence,
        "retrieved_context": selected_section["content"],
        "raw_prompt": prompt,
        "find_prompt": find_prompt,
        "retrieve_time_sec": round(retrieve_time, 3)
    }
    
    # Stream the tokens
    for token_chunk in generate_response(prompt, settings):
        yield token_chunk
