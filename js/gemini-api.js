// Gemini API Module
// Communicates with Google Gemini Developer API for text summarization and contextual chat.

const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

/**
 * Checks if a Gemini API Key is configured.
 * @returns {string|null} The key if stored, or null.
 */
export function getSavedApiKey() {
  return localStorage.getItem('gemini_api_key');
}

/**
 * Saves a Gemini API Key to local storage.
 * @param {string} key - The Gemini API Key.
 */
export function saveApiKey(key) {
  if (key && key.trim().startsWith('AIzaSy')) {
    localStorage.setItem('gemini_api_key', key.trim());
    return true;
  }
  return false;
}

/**
 * Clears the Gemini API Key.
 */
export function clearApiKey() {
  localStorage.removeItem('gemini_api_key');
}

/**
 * Compiles the text from all pages into a single context string, truncating if necessary.
 * @param {Array<{pageNum: number, text: string}>} pages - Extracted PDF pages.
 * @param {number} maxChars - Maximum characters to include (default ~60,000 chars, or ~15,000 words).
 * @returns {string} Combined text.
 */
function compileTextContext(pages, maxChars = 80000) {
  let combined = '';
  for (const page of pages) {
    const pageStr = `\n--- PAGE ${page.pageNum} ---\n${page.text}\n`;
    if (combined.length + pageStr.length > maxChars) {
      combined += `\n... [Document text truncated for summarization context limit] ...\n`;
      break;
    }
    combined += pageStr;
  }
  return combined;
}

/**
 * Generates an structured summary of the PDF content.
 * Supports direct Gemini API if key is available, else falls back to local heuristic Demo Mode.
 * @param {Array<{pageNum: number, text: string}>} pages - Extracted PDF pages.
 * @param {string} [apiKey] - API key. If omitted, uses saved key or runs Demo Mode.
 * @returns {Promise<{overallSummary: string, keyPoints: Array<string>, chapters: Array<{title: string, summary: string}>}>}
 */
export async function generateSummary(pages, apiKey) {
  const activeKey = apiKey || getSavedApiKey();
  
  if (!activeKey) {
    // Return simulated response for Demo Mode
    return generateDemoSummary(pages);
  }

  const textContext = compileTextContext(pages, 100000);
  const prompt = `You are a professional study assistant. Summarize the following document.
Your response MUST be a JSON object with the exact keys:
1. "overallSummary": An executive, high-level summary of the entire document (approx 200 words).
2. "keyPoints": An array of strings containing the top 5-8 crucial facts, concepts, or takeaways.
3. "chapters": An array of objects, where each object represents a chapter, section, or page range breakdown and has keys "title" (e.g. "Section 1: Introduction (Pages 1-3)") and "summary" (a detailed 2-3 sentence summary of that section). Divide the document logically.

Here is the document text:
${textContext}`;

  try {
    const response = await fetch(`${GEMINI_API_URL}?key=${activeKey}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt }
            ]
          }
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'OBJECT',
            properties: {
              overallSummary: { type: 'STRING' },
              keyPoints: {
                type: 'ARRAY',
                items: { type: 'STRING' }
              },
              chapters: {
                type: 'ARRAY',
                items: {
                  type: 'OBJECT',
                  properties: {
                    title: { type: 'STRING' },
                    summary: { type: 'STRING' }
                  },
                  required: ['title', 'summary']
                }
              }
            },
            required: ['overallSummary', 'keyPoints', 'chapters']
          }
        }
      })
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      const errMsg = errData.error?.message || response.statusText;
      throw new Error(`Gemini API error: ${errMsg}`);
    }

    const data = await response.json();
    const responseText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    
    if (!responseText) {
      throw new Error('API returned an empty response.');
    }

    return JSON.parse(responseText);
  } catch (error) {
    console.error('Error generating AI summary:', error);
    throw error;
  }
}

/**
 * Handles conversational queries about the PDF.
 * Implements a mini-RAG by providing the relevant page context to Gemini API.
 * @param {string} userMessage - User's question.
 * @param {Array<{pageNum: number, text: string}>} pages - Extracted PDF pages.
 * @param {number} activePageNum - The current page the user is viewing.
 * @param {object} previousSummary - Previously generated summary for general context.
 * @param {Array<{role: string, text: string}>} chatHistory - Previous chat messages.
 * @param {string} [apiKey] - API key.
 * @returns {Promise<string>} AI Response.
 */
export async function askQuestion(userMessage, pages, activePageNum, previousSummary, chatHistory, apiKey) {
  const activeKey = apiKey || getSavedApiKey();
  
  if (!activeKey) {
    return generateDemoChatResponse(userMessage, pages, activePageNum);
  }

  // 1. Context Selection (Mini RAG)
  // We want to select the current page text and any other pages that have keywords matching the question.
  const activePageText = pages.find(p => p.pageNum === activePageNum)?.text || '';
  const searchKeywords = userMessage.toLowerCase().split(/\s+/).filter(w => w.length > 4);
  
  const relevantPages = new Set([activePageNum]);
  
  // Find up to 3 other pages containing matching keywords
  for (const page of pages) {
    if (relevantPages.size >= 4) break;
    if (page.pageNum === activePageNum) continue;
    
    for (const keyword of searchKeywords) {
      if (page.text.toLowerCase().includes(keyword)) {
        relevantPages.add(page.pageNum);
        break;
      }
    }
  }

  // Compile context text from selected pages
  let contextText = `Overall Summary of Document:\n${previousSummary?.overallSummary || 'Not available'}\n\n`;
  contextText += `--- RELEVANT PAGES EXTRACTS ---\n`;
  for (const pageNum of Array.from(relevantPages).sort((a,b) => a-b)) {
    const page = pages.find(p => p.pageNum === pageNum);
    if (page) {
      contextText += `[Page ${page.pageNum} Text]\n${page.text}\n\n`;
    }
  }

  // Compile prompt including conversation history
  const systemInstruction = `You are OmniRead Study Assistant, a helpful AI tutor. You are helping a user study a PDF document.
Answer the user's question using the provided document extracts. 
- Frame your answers clearly using markdown formatting.
- Reference specific page numbers (e.g., "[Page 3]") when answering.
- If the document extracts do not contain the answer, you can use your general knowledge to answer, but state clearly: "This isn't explicitly mentioned in the document, but based on general knowledge..."
- Keep responses educational, structured, and focused.`;

  const contents = [];
  // Add history
  for (const msg of chatHistory) {
    contents.push({
      role: msg.role === 'user' ? 'user' : 'model',
      parts: [{ text: msg.text }]
    });
  }
  
  // Add current user prompt with context injected
  const promptText = `CONTEXT FROM PDF DOCUMENT:\n${contextText}\n\nUSER QUESTION:\n${userMessage}`;
  contents.push({
    role: 'user',
    parts: [{ text: promptText }]
  });

  try {
    const response = await fetch(`${GEMINI_API_URL}?key=${activeKey}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: contents,
        systemInstruction: {
          parts: [{ text: systemInstruction }]
        }
      })
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      const errMsg = errData.error?.message || response.statusText;
      throw new Error(`Gemini API error: ${errMsg}`);
    }

    const data = await response.json();
    const responseText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    
    if (!responseText) {
      throw new Error('API returned an empty response.');
    }

    return responseText;
  } catch (error) {
    console.error('Error in chat:', error);
    throw error;
  }
}

/* ==========================================
   DEMO MODE FALLBACK IMPLEMENTATIONS
   ========================================== */

/**
 * Simulates a high-quality summary offline based on text metadata.
 */
function generateDemoSummary(pages) {
  return new Promise((resolve) => {
    setTimeout(() => {
      // Heuristically extract title, main keywords
      const pageCount = pages.length;
      const combinedText = pages.map(p => p.text).join(' ');
      const words = combinedText.split(/\s+/).filter(w => w.length > 5);
      
      // Count keyword frequencies (crude heuristic)
      const freq = {};
      for (const w of words) {
        const clean = w.toLowerCase().replace(/[^a-z]/g, '');
        if (clean.length > 5 && !['should', 'would', 'could', 'about', 'their', 'there', 'these', 'those', 'other'].includes(clean)) {
          freq[clean] = (freq[clean] || 0) + 1;
        }
      }
      const topKeywords = Object.entries(freq)
        .sort((a,b) => b[1] - a[1])
        .slice(0, 5)
        .map(e => e[0].toUpperCase());

      const keywordsStr = topKeywords.join(', ');
      const sampleTopic = topKeywords[0] || 'THE DOCUMENT';

      const overall = `[DEMO MODE] This document contains ${pageCount} pages of text, focusing heavily on themes related to **${keywordsStr}**. The text details operations, principles, and records relevant to these domains, addressing key structural methodologies and practical implementations. Use a Gemini API Key to replace this simulated summary with deep, context-aware AI synthesis.`;

      const points = [
        `[DEMO] Primary focus of the document centres around ${sampleTopic} and its associated subtopics.`,
        `[DEMO] Mentions structural details and processes distributed across its ${pageCount} pages.`,
        `[DEMO] Frequent references are made to key terms such as: ${topKeywords.slice(1).join(', ').toLowerCase()}.`,
        `[DEMO] The document serves as a text repository, containing technical notes or records.`,
        `[DEMO] Action Required: Insert your Gemini API Key in the settings panel to activate deep neural summary synthesis, key takeaway extraction, and thematic classification.`
      ];

      const chapters = [];
      const pagesPerChapter = Math.max(1, Math.ceil(pageCount / 3));
      
      for (let i = 0; i < Math.min(3, pageCount); i++) {
        const start = i * pagesPerChapter + 1;
        const end = Math.min(pageCount, (i + 1) * pagesPerChapter);
        
        let sectionTitle = `Section ${i + 1}: Technical Overview (Pages ${start}-${end})`;
        if (i === 0) sectionTitle = `Section 1: Introduction & Context (Pages ${start}-${end})`;
        if (i === 2 || end === pageCount) sectionTitle = `Section ${i + 1}: Final Review & Summary (Pages ${start}-${end})`;

        chapters.push({
          title: sectionTitle,
          summary: `[DEMO] Covers materials found between pages ${start} and ${end}. This section introduces the core definitions of ${sampleTopic.toLowerCase()} and outlines key data points. Input a Gemini API Key to see a page-by-page semantic breakdown here.`
        });
      }

      resolve({
        overallSummary: overall,
        keyPoints: points,
        chapters: chapters
      });
    }, 1500); // Simulate network latency
  });
}

/**
 * Simulates chatbot answers offline by executing local text lookup.
 */
function generateDemoChatResponse(message, pages, activePageNum) {
  return new Promise((resolve) => {
    setTimeout(() => {
      const q = message.toLowerCase();
      
      // Heuristic 1: Look for exact keyword matches in the PDF
      const words = q.split(/\s+/).filter(w => w.length > 4);
      let matchPage = -1;
      let matchSnippet = '';
      
      for (const page of pages) {
        for (const w of words) {
          const idx = page.text.toLowerCase().indexOf(w);
          if (idx !== -1) {
            matchPage = page.pageNum;
            const start = Math.max(0, idx - 60);
            const end = Math.min(page.text.length, idx + 100);
            matchSnippet = page.text.slice(start, end).replace(/\n/g, ' ');
            break;
          }
        }
        if (matchPage !== -1) break;
      }

      let reply = `### 🤖 Study Assistant (Demo Mode)\n\n`;
      reply += `*Note: You are currently running in **Demo Mode**. Configure your Gemini API Key in the settings badge above to activate real conversational AI answering.* \n\n`;

      if (matchPage !== -1) {
        reply += `I ran a local text search across your document and found a related topic on **Page ${matchPage}**:\n\n`;
        reply += `> "...${matchSnippet.trim()}..."\n\n`;
        reply += `Would you like me to take you to Page ${matchPage} to inspect this section? (You can click the page button in the left sidebar)`;
      } else {
        reply += `I couldn't find a direct keyword match for your question in the text database of this document. \n\n`;
        reply += `Try asking about specific words present in the document, or set up a Gemini API Key to enable the LLM to synthesize general knowledge and answer your questions directly!`;
      }

      resolve(reply);
    }, 1000);
  });
}
