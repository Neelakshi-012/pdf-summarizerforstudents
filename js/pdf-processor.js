// PDF Processor Module
// Utilizes Mozilla's PDF.js to parse and extract text from PDF files loaded in-memory.

// Configure PDF.js Worker
if (window.pdfjsLib) {
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}

/**
 * Parses a PDF file from an ArrayBuffer and extracts text page-by-page.
 * @param {ArrayBuffer} arrayBuffer - The PDF file read as an ArrayBuffer.
 * @param {Function} onProgress - Callback function for progress updates (receives page percentage).
 * @returns {Promise<Array<{pageNum: number, text: string}>>} Extracted text details.
 */
export async function extractTextFromPdf(arrayBuffer, onProgress) {
  if (!window.pdfjsLib) {
    throw new Error('PDF.js library is not loaded. Please check your internet connection.');
  }

  try {
    const loadingTask = window.pdfjsLib.getDocument({ data: arrayBuffer });
    
    // Provide loading task progress updates
    loadingTask.onProgress = function(progressData) {
      if (progressData.total > 0 && onProgress) {
        const percent = Math.round((progressData.loaded / progressData.total) * 30); // Max 30% of total progress for file loading
        onProgress(percent, 'Loading PDF file structure...');
      }
    };

    const pdf = await loadingTask.promise;
    const totalPages = pdf.numPages;
    const extractedPages = [];

    for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();
      
      // Combine text items into a coherent string
      let lastY = null;
      let text = '';
      
      for (const item of textContent.items) {
        // Keep track of line breaks if coordinates change significantly
        if (lastY !== null && Math.abs(item.transform[5] - lastY) > 8) {
          text += '\n';
        } else if (text !== '' && !text.endsWith('\n') && !text.endsWith(' ')) {
          text += ' ';
        }
        text += item.str;
        lastY = item.transform[5];
      }
      
      extractedPages.push({
        pageNum: pageNum,
        text: text.trim()
      });

      // Update progress callback (30% to 100%)
      if (onProgress) {
        const percent = 30 + Math.round((pageNum / totalPages) * 70);
        onProgress(percent, `Extracting page text: ${pageNum} of ${totalPages}...`);
      }
    }

    return extractedPages;
  } catch (error) {
    console.error('Error extracting PDF text:', error);
    throw new Error(`Failed to extract text: ${error.message}`);
  }
}

/**
 * Searches for keyword occurrences within extracted PDF text.
 * @param {Array<{pageNum: number, text: string}>} extractedPages - The extracted PDF pages.
 * @param {string} query - The search query string.
 * @returns {Array<{pageNum: number, count: number, snippets: Array<string>}>} Matches found.
 */
export function searchPdfContent(extractedPages, query) {
  if (!query || query.trim() === '') return [];
  
  const cleanQuery = query.trim().toLowerCase();
  const results = [];

  for (const page of extractedPages) {
    const text = page.text;
    const lowerText = text.toLowerCase();
    
    if (lowerText.includes(cleanQuery)) {
      // Find all indices of matches
      const indices = [];
      let index = lowerText.indexOf(cleanQuery);
      while (index !== -1) {
        indices.push(index);
        index = lowerText.indexOf(cleanQuery, index + 1);
      }

      // Generate snippet previews
      const snippets = indices.map(idx => {
        const start = Math.max(0, idx - 40);
        const end = Math.min(text.length, idx + cleanQuery.length + 40);
        let snippet = text.slice(start, end).replace(/\n/g, ' ');
        if (start > 0) snippet = '...' + snippet;
        if (end < text.length) snippet = snippet + '...';
        return snippet;
      });

      results.push({
        pageNum: page.pageNum,
        count: indices.length,
        indices: indices,
        snippets: snippets
      });
    }
  }

  return results;
}
