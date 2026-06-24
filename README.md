# OmniRead.ai // AI PDF Summarizer & Study Assistant

OmniRead is a premium, zero-build-dependency web application designed to help students and professionals quickly digest long PDFs, research papers, notes, or business reports. It extracts document contents locally, indexes text for search, synthesizes key points, and acts as an interactive chatbot study tutor.

This is a fully client-side application built with modern HTML5, Vanilla CSS3, and ES6 JavaScript modules. No installation or server backend is required—just open `index.html` in any modern web browser.

---

## Key Features

- 📄 **Drag & Drop Upload**: Upload any PDF document up to 50MB. All text parsing happens directly in the browser's memory using Mozilla's `pdf.js` library.
- ⚡ **Multi-Mode AI Processing**:
  - **API Mode**: Provide your Google Gemini API Key (saved securely in your local browser storage) to get deep, context-aware AI summaries and interactive answers.
  - **Demo Mode**: Run offline or without an API key. Uses smart heuristics to summarize text, extract keywords, and locate matching phrases when chatting.
- 🔍 **Dynamic Keyword Search**: Search phrases across the entire document. Matches are highlighted in the viewer, marked in the page sidebar, and easily navigable with forward/backward controls.
- 💬 **Interactive Study Assistant Chatbot**: Ask questions about the document. It uses a client-side mini-RAG architecture that extracts the current page text and queries matching pages as context.
- 🌙 **Modern Design & Dark Mode**: Responsive design tailored with Outfit/Inter typography, smooth gradients, subtle card hover animations, and light/dark theme toggles.
- 💾 **Multi-Format Reports**:
  - **Markdown (.md)**: Perfect for exporting to Notion, Obsidian, or Github.
  - **Microsoft Word (.doc)**: HTML-formatted document ready to open directly in Word or Google Docs.
  - **PDF Summary**: Custom print styles hide headers, buttons, and chat fields, allowing you to save or print a clean summary article.

---

## Technical Stack & Libraries

- **Markup & Styling**: Pure HTML5 and Vanilla CSS3 using custom properties (variables) for theme management.
- **Icons**: Lucide Icons CDN.
- **PDF Parser**: Mozilla PDF.js (configured client-side worker).
- **AI Models**: Google Gemini Developer API (`gemini-2.5-flash` model endpoint).
- **Exports**: HTML Blob triggers and print stylesheets.

---

## Getting Started

Since the app has zero dependencies and runs entirely client-side, you don't need Node.js or any local server to start.

### Quick Start
1. Double-click the **[index.html](index.html)** file in your folder (or open it from your browser).
2. Click the **"Try with a Sample PDF"** button to load the embedded sample paper on *Quantum Computing and AI Integration*.
3. Explore the summaries, search keyword locations, and converse with the chatbot.

### Configuring Your Gemini API Key
To unlock the full power of Gemini AI for your own uploaded documents:
1. Obtain a free API Key from [Google AI Studio](https://aistudio.google.com/).
2. Click the **"Demo Mode" / "API settings"** badge in the top-right corner of the application header.
3. Paste your key and click **Save Settings**.
4. The status badge will change to **API Mode (Gemini)**, enabling neural-network synthesis.

---

## Privacy & Security

**Your documents and API keys are completely secure.**
- All PDF files remain strictly in-memory on your machine. They are never uploaded to any external server.
- The Gemini API key is stored locally in your browser's private `localStorage` buffer. It is only sent directly to Google's official Gemini API endpoint for text analysis.
