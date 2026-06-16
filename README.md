# Quorix 🚀

Quorix is a local-first, privacy-preserving PDF Document Q&A desktop web application inspired by Mozilla.ai's *"Query Structured Documents Using a Lightweight LLM Workflow"*. It runs completely locally on your system, requiring **no embeddings models, no vector databases, and no cloud API connections**.

---

## 🛠️ Tech Stack

### Frontend:
*   **Next.js 16 (App Router)** & **TypeScript**
*   **Tailwind CSS** (v4.0 utility framework)
*   **Framer Motion** (spring-driven micro-animations and page transitions)
*   **Zustand** (unified client state store & streaming reader)
*   **Lucide React** (icons library)

### Backend:
*   **FastAPI** & **Python 3.12+**
*   **PyMuPDF4LLM** (PDF layout extraction and markdown conversion)
*   **Llama.cpp Python** (local GGUF LLM execution)
*   **SQLite** & **JSON** (local databases & section content serialization)

---

## 📐 Architecture

Quorix bypasses vector search and token embeddings by relying on the document's native hierarchical structure (markdown headers `H1` to `H6` parsed via PyMuPDF4LLM):

```
PDF ──> PyMuPDF4LLM ──> Markdown ──> Section Tree ──> SQLite & JSON
                                                             │
[Answer] <── [Stage 3: LLM Answer] <── [Stage 2: Content] <── [Stage 1: LLM Select Title] <── Question
```

### 1. Extraction Pipeline:
1.  **Markdown Extraction**: `pymupdf4llm.to_markdown(..., page_chunks=True)` splits the PDF page by page into formatted markdown.
2.  **Hierarchical Parsing**: The parser processes the markdown line-by-line, tracking heading changes (H1-H6) to identify chapter parent-child relationships.
3.  **Relational Storage**: Sections are saved in SQLite with columns `id`, `document_id`, `title`, `parent_title`, `content`, and `page_number`, as well as written to `{document_id}.json` for local replication.

### 2. Q&A Pipeline:
*   **Stage 1 (Find)**: Provide only section titles of the active document to the LLM. The LLM selects the single most relevant section index to answer the question.
*   **Stage 2 (Retrieve)**: Retrieve the selected section's content from the SQLite database.
*   **Stage 3 (Answer)**: Formulate the prompt using *only* the retrieved context and question, then stream the answer back to the user.

---

## 📁 Project Structure

```
Quorix/
├── backend/
│   ├── api/
│   │   └── main.py              # FastAPI endpoints, CORS, SSE stream
│   ├── database/
│   │   └── db.py                # SQLite schema and initialization
│   ├── document_processing/
│   │   └── extractor.py         # PyMuPDF4LLM parsing and heading-level splitter
│   ├── llm/
│   │   └── model_manager.py     # Llama.cpp wrapper, GGUF downloading, RAM tracking
│   ├── services/
│   │   ├── chat_service.py      # SQLite operations for chats/messages
│   │   ├── document_service.py  # PDF processing, tree-building, global search
│   │   ├── settings_service.py  # LLM parameter storage and retrievals
│   │   └── qa_pipeline.py       # Multi-stage Find -> Retrieve -> Answer logic
│   └── models_bin/              # (Created dynamically) Hosts downloaded GGUF files
│
├── frontend/
│   ├── src/
│   │   ├── animations/          # Framer Motion transitions (fades, springs, cards)
│   │   ├── app/
│   │   │   ├── globals.css      # Fuchsia variables, moving background blobs, scrollbars
│   │   │   ├── layout.tsx       # Next.js entrypoint, SEO tags
│   │   │   └── page.tsx         # Dashboard layout, statistics, recent documents
│   │   ├── components/
│   │   │   ├── Sidebar.tsx      # Collapsible drawer with RAM meter and chat history
│   │   │   ├── Header.tsx       # Navbar with active model status and Ctrl+K search
│   │   │   ├── PdfUpload.tsx    # Drag-and-drop file uploader
│   │   │   ├── DocExplorer.tsx  # Interactive recursive tree and side-by-side preview/chat
│   │   │   ├── ChatWindow.tsx   # ChatGPT-like window, custom Markdown renderer, streaming
│   │   │   ├── ExplainabilityPanel.tsx # Prompt context diagnostics, speed (t/s), token counts
│   │   │   └── SettingsPanel.tsx # Sliders for parameters and GGUF downloader
│   │   └── store/
│   │       └── useStore.ts      # Zustand unified client store with SSE chunk reader
```

---

## 🚀 How to Run Locally

### 1. Start the Backend Server
First, navigate to the `backend` folder, create the virtual environment, install requirements, and run the server:

```powershell
# Navigate to backend directory
cd backend

# Create virtual environment (if not already created)
python -m venv venv

# Activate virtual environment
.\venv\Scripts\Activate.ps1

# Install requirements
pip install fastapi uvicorn pymupdf4llm pydantic python-multipart psutil
pip install llama-cpp-python --extra-index-url https://abetlen.github.io/llama-cpp-python/whl/cpu

# Run backend server (from the project root directory to resolve imports)
cd ..
.\backend\venv\Scripts\python.exe -m uvicorn backend.api.main:app --host 127.0.0.1 --port 8000
```
The backend will run on `http://127.0.0.1:8000`.

### 2. Start the Frontend Dev Server
In a new terminal window, navigate to the `frontend` folder and run:

```bash
# Navigate to frontend directory
cd frontend

# Install Node dependencies
npm install

# Run the Next.js dev server
npm run dev
```
Open `http://localhost:3000` in your web browser.

---

## 🌟 Highlights & Key Features

1.  **Local Model Manager**: Switch models, check size/quantization, view active RAM usage, and download model GGUF binaries directly from HuggingFace via the UI (e.g., Qwen 2.5 7B, Llama 3.2 3B).
2.  **Explainability Diagnostics**: Visually examine how the model arrived at its answer! Shows response time, token generation speed, lexical Jaccard confidence, the retrieved context block, and the raw prompts sent to the LLM.
3.  **Recursive Tree Explorer**: Clicking on a document unfolds a recursive tree structure of headings. You can preview markdown content page-by-page.
4.  **Global Search (Ctrl+K)**: Index and search across all files, headers, and section content with highlighting, taking you directly to the matched chapter.
5.  **Premium Aesthetics**: Sleek dark design featuring fuchsia gradients (`#D8125B`), glassmorphic panels, floating animated background blobs, spring buttons, and loading skeletons.
