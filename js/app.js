// App UI Controller Module
// Coordinates states, events, and DOM updates.

import { extractTextFromPdf, searchPdfContent } from './pdf-processor.js';
import { getSavedApiKey, saveApiKey, clearApiKey, generateSummary, askQuestion } from './gemini-api.js';

// Application State
const state = {
  viewState: 'landing', // 'landing' or 'workspace'
  pdfFile: null,
  pdfTitle: '',
  pdfSize: '',
  extractedPages: [], // Array of { pageNum, text }
  currentPageNum: 1,
  summary: null,
  searchQuery: '',
  searchResults: [],
  currentSearchMatchIndex: -1,
  chatHistory: [], // Array of { role: 'user'|'assistant', text: string }
  isGeneratingSummary: false,
  isChatLoading: false,
  theme: 'dark'
};

// DOM Elements
const elements = {
  body: document.body,
  html: document.documentElement,
  
  // Header Actions
  btnApiSettings: document.getElementById('btn-api-settings'),
  apiStatusBadge: document.getElementById('api-status-badge'),
  themeToggle: document.getElementById('theme-toggle'),
  btnNewDocument: document.getElementById('btn-new-document'),
  
  // View States
  stateLanding: document.getElementById('state-landing'),
  stateWorkspace: document.getElementById('state-workspace'),
  
  // Landing Elements
  dropzone: document.getElementById('dropzone'),
  fileInput: document.getElementById('file-input'),
  btnDemoPdf: document.getElementById('btn-demo-pdf'),
  
  // Landing API Panel
  apiKeyInput: document.getElementById('api-key-input'),
  toggleKeyVisibility: document.getElementById('toggle-key-visibility'),
  btnSaveKey: document.getElementById('btn-save-key'),
  btnClearKey: document.getElementById('btn-clear-key'),
  
  // Workspace Left Panel (PDF Reader)
  docTitle: document.getElementById('doc-title'),
  docMeta: document.getElementById('doc-meta'),
  btnToggleSearch: document.getElementById('btn-toggle-search'),
  searchBarContainer: document.getElementById('search-bar-container'),
  pdfSearchInput: document.getElementById('pdf-search-input'),
  btnClearSearch: document.getElementById('btn-clear-search'),
  searchResultsCount: document.getElementById('search-results-count'),
  btnPrevSearch: document.getElementById('btn-prev-search'),
  btnNextSearch: document.getElementById('btn-next-search'),
  pdfPagesSidebar: document.getElementById('pdf-pages-sidebar'),
  btnPrevPage: document.getElementById('btn-prev-page'),
  btnNextPage: document.getElementById('btn-next-page'),
  currentPageNumText: document.getElementById('current-page-num'),
  totalPagesNumText: document.getElementById('total-pages-num'),
  viewerTextContent: document.getElementById('viewer-text-content'),
  
  // Workspace Right Panel (AI Hub)
  tabLinks: document.querySelectorAll('.tab-link'),
  tabPanes: document.querySelectorAll('.tab-pane'),
  btnRegenerateSummary: document.getElementById('btn-regenerate-summary'),
  overallSummaryContent: document.getElementById('overall-summary-content'),
  keyPointsContent: document.getElementById('key-points-content'),
  chaptersSummaryContent: document.getElementById('chapters-summary-content'),
  
  // Chat Tab
  chatMessages: document.getElementById('chat-messages'),
  chatForm: document.getElementById('chat-form'),
  chatMessageInput: document.getElementById('chat-message-input'),
  btnSendMessage: document.getElementById('btn-send-message'),
  charCounter: document.getElementById('char-counter'),
  
  // Export Tab
  btnExportMarkdown: document.getElementById('btn-export-markdown'),
  btnExportWord: document.getElementById('btn-export-word'),
  btnExportPdf: document.getElementById('btn-export-pdf'),
  
  // Overlay Loader
  processingOverlay: document.getElementById('processing-overlay'),
  processingStatusTitle: document.getElementById('processing-status-title'),
  processingStatusDesc: document.getElementById('processing-status-desc'),
  processingProgressFill: document.getElementById('processing-progress-fill'),
  processingProgressText: document.getElementById('processing-progress-text'),
  
  // API Modal
  apiModal: document.getElementById('api-modal'),
  modalClose: document.getElementById('btn-close-modal'),
  modalApiKeyInput: document.getElementById('modal-api-key-input'),
  modalToggleKeyVisibility: document.getElementById('modal-toggle-key-visibility'),
  btnModalSaveKey: document.getElementById('btn-modal-save-key'),
  btnModalClearKey: document.getElementById('btn-modal-clear-key')
};

// Dynamic icon elements in buttons
const lucideIcons = {
  eye: document.querySelector('.icon-eye'),
  eyeOff: document.querySelector('.icon-eye-off'),
  modalEye: document.querySelector('.modal-icon-eye'),
  modalEyeOff: document.querySelector('.modal-icon-eye-off')
};

// INITIALIZATION
window.addEventListener('DOMContentLoaded', () => {
  initTheme();
  initApiKeys();
  bindEvents();
  refreshLucide();
});

// Refresh Lucide CDNs
function refreshLucide() {
  if (window.lucide) {
    window.lucide.createIcons();
  }
}

// ----------------------------------------------------
// THEME MANAGEMENT
// ----------------------------------------------------
function initTheme() {
  const savedTheme = localStorage.getItem('theme') || 'dark';
  state.theme = savedTheme;
  elements.html.setAttribute('data-theme', savedTheme);
}

function toggleTheme() {
  const newTheme = state.theme === 'dark' ? 'light' : 'dark';
  state.theme = newTheme;
  elements.html.setAttribute('data-theme', newTheme);
  localStorage.setItem('theme', newTheme);
}

// ----------------------------------------------------
// API KEY CONFIGURATION
// ----------------------------------------------------
function initApiKeys() {
  const key = getSavedApiKey();
  if (key) {
    elements.apiStatusBadge.textContent = 'API Mode (Gemini)';
    elements.btnApiSettings.classList.add('primary');
    elements.btnApiSettings.classList.remove('secondary');
    
    // Populate landing form fields
    elements.apiKeyInput.value = key;
    elements.modalApiKeyInput.value = key;
  } else {
    elements.apiStatusBadge.textContent = 'Demo Mode';
    elements.btnApiSettings.classList.remove('primary');
    elements.btnApiSettings.classList.add('secondary');
    
    elements.apiKeyInput.value = '';
    elements.modalApiKeyInput.value = '';
  }
}

function handleSaveKey(keyVal) {
  if (saveApiKey(keyVal)) {
    initApiKeys();
    alert('API Key saved successfully! The app will now communicate directly with Google Gemini AI.');
    return true;
  } else {
    alert('Invalid Gemini API Key format. Keys must begin with "AIzaSy".');
    return false;
  }
}

function handleClearKey() {
  clearApiKey();
  initApiKeys();
  alert('API Key cleared. The app has switched back to Demo Mode.');
}

// ----------------------------------------------------
// EVENT BINDINGS
// ----------------------------------------------------
function bindEvents() {
  // Theme Toggle
  elements.themeToggle.addEventListener('click', toggleTheme);

  // Landing Form Actions
  elements.toggleKeyVisibility.addEventListener('click', () => {
    toggleInputVisibility(elements.apiKeyInput, lucideIcons.eye, lucideIcons.eyeOff);
  });
  elements.btnSaveKey.addEventListener('click', () => {
    handleSaveKey(elements.apiKeyInput.value);
  });
  elements.btnClearKey.addEventListener('click', handleClearKey);

  // Settings Modal Actions
  elements.btnApiSettings.addEventListener('click', () => {
    elements.apiModal.classList.remove('hidden');
    elements.modalApiKeyInput.value = getSavedApiKey() || '';
  });
  elements.modalClose.addEventListener('click', () => elements.apiModal.classList.add('hidden'));
  elements.modalToggleKeyVisibility.addEventListener('click', () => {
    toggleInputVisibility(elements.modalApiKeyInput, lucideIcons.modalEye, lucideIcons.modalEyeOff);
  });
  elements.btnModalSaveKey.addEventListener('click', () => {
    if (handleSaveKey(elements.modalApiKeyInput.value)) {
      elements.apiModal.classList.add('hidden');
    }
  });
  elements.btnModalClearKey.addEventListener('click', () => {
    handleClearKey();
    elements.apiModal.classList.add('hidden');
  });

  // Modal Backdrop Click close
  elements.apiModal.addEventListener('click', (e) => {
    if (e.target === elements.apiModal) {
      elements.apiModal.classList.add('hidden');
    }
  });

  // Drag and Drop Events
  const dropzone = elements.dropzone;
  ['dragenter', 'dragover'].forEach(eventName => {
    dropzone.addEventListener(eventName, (e) => {
      e.preventDefault();
      dropzone.classList.add('dragover');
    }, false);
  });

  ['dragleave', 'drop'].forEach(eventName => {
    dropzone.addEventListener(eventName, (e) => {
      e.preventDefault();
      dropzone.classList.remove('dragover');
    }, false);
  });

  dropzone.addEventListener('drop', (e) => {
    const dt = e.dataTransfer;
    const file = dt.files[0];
    if (file && file.type === 'application/pdf') {
      loadPdfFile(file);
    } else {
      alert('Unsupported file type. Please upload a PDF file.');
    }
  });

  dropzone.addEventListener('click', () => elements.fileInput.click());
  elements.fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) loadPdfFile(file);
  });

  // Demo PDF Button
  elements.btnDemoPdf.addEventListener('click', loadSamplePdf);

  // New Document Button
  elements.btnNewDocument.addEventListener('click', resetToLanding);

  // PDF Page Navigation
  elements.btnPrevPage.addEventListener('click', () => changePage(state.currentPageNum - 1));
  elements.btnNextPage.addEventListener('click', () => changePage(state.currentPageNum + 1));

  // Search Toggle
  elements.btnToggleSearch.addEventListener('click', () => {
    elements.searchBarContainer.classList.toggle('hidden');
    if (!elements.searchBarContainer.classList.contains('hidden')) {
      elements.pdfSearchInput.focus();
    } else {
      clearSearch();
    }
  });

  // Search Logic
  elements.pdfSearchInput.addEventListener('input', (e) => {
    executeSearch(e.target.value);
  });
  elements.btnClearSearch.addEventListener('click', () => {
    elements.pdfSearchInput.value = '';
    clearSearch();
  });
  elements.btnPrevSearch.addEventListener('click', navigatePrevSearchMatch);
  elements.btnNextSearch.addEventListener('click', navigateNextSearchMatch);

  // Tab Navigation
  elements.tabLinks.forEach(tab => {
    tab.addEventListener('click', () => {
      const targetTab = tab.getAttribute('data-tab');
      switchTab(targetTab);
    });
  });

  // Regenerate Summary
  elements.btnRegenerateSummary.addEventListener('click', triggerSummaryGeneration);

  // Chat Submission
  elements.chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    submitChatMessage();
  });

  // Chat message textbox Enter submission (without shift)
  elements.chatMessageInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      elements.chatForm.requestSubmit();
    }
  });

  elements.chatMessageInput.addEventListener('input', () => {
    const textLength = elements.chatMessageInput.value.length;
    elements.charCounter.textContent = `${textLength} / 1500`;
    
    // Enable/disable send button
    elements.btnSendMessage.disabled = textLength === 0 || state.isChatLoading;
    
    // Auto-grow height
    elements.chatMessageInput.style.height = 'auto';
    elements.chatMessageInput.style.height = (elements.chatMessageInput.scrollHeight) + 'px';
  });

  // Quick Prompt buttons
  document.querySelectorAll('.quick-prompt-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      elements.chatMessageInput.value = btn.textContent;
      elements.chatMessageInput.dispatchEvent(new Event('input'));
      elements.chatForm.requestSubmit();
    });
  });

  // Exports
  elements.btnExportMarkdown.addEventListener('click', downloadMarkdownSummary);
  elements.btnExportWord.addEventListener('click', downloadWordSummary);
  elements.btnExportPdf.addEventListener('click', () => window.print());
}

function toggleInputVisibility(inputEl, eyeIcon, eyeOffIcon) {
  if (inputEl.type === 'password') {
    inputEl.type = 'text';
    eyeIcon.classList.add('hidden');
    eyeOffIcon.classList.remove('hidden');
  } else {
    inputEl.type = 'password';
    eyeIcon.classList.remove('hidden');
    eyeOffIcon.classList.add('hidden');
  }
}

// ----------------------------------------------------
// PDF LOADING & PROCESSING
// ----------------------------------------------------
function showLoader(title, description) {
  elements.processingStatusTitle.textContent = title;
  elements.processingStatusDesc.textContent = description;
  elements.processingProgressFill.style.width = '0%';
  elements.processingProgressText.textContent = '0%';
  elements.processingOverlay.classList.remove('hidden');
}

function updateLoaderProgress(percent, description) {
  elements.processingProgressFill.style.width = `${percent}%`;
  elements.processingProgressText.textContent = `${percent}%`;
  if (description) {
    elements.processingStatusDesc.textContent = description;
  }
}

function hideLoader() {
  elements.processingOverlay.classList.add('hidden');
}

async function loadPdfFile(file) {
  state.pdfFile = file;
  state.pdfTitle = file.name;
  state.pdfSize = formatBytes(file.size);
  
  showLoader('Reading PDF Document', 'Initializing text parser...');
  
  const reader = new FileReader();
  
  reader.onload = async function() {
    const arrayBuffer = this.result;
    try {
      state.extractedPages = await extractTextFromPdf(arrayBuffer, (percent, desc) => {
        updateLoaderProgress(percent, desc);
      });
      
      setupWorkspace();
    } catch (err) {
      hideLoader();
      alert(`Error processing PDF: ${err.message}`);
    }
  };
  
  reader.onerror = function() {
    hideLoader();
    alert('Failed to read the local PDF file.');
  };
  
  reader.readAsArrayBuffer(file);
}

// FORMAT BYTES UTILITY
function formatBytes(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// SETUP WORKSPACE AFTER LOAD
function setupWorkspace() {
  hideLoader();
  
  // Transition View States
  elements.stateLanding.classList.remove('active');
  elements.stateLanding.classList.add('hidden');
  
  elements.stateWorkspace.classList.remove('hidden');
  elements.stateWorkspace.classList.add('active');
  
  elements.btnNewDocument.classList.remove('hidden');
  
  // Update Header Meta
  elements.docTitle.textContent = state.pdfTitle;
  elements.docMeta.textContent = `${state.extractedPages.length} Pages // ${state.pdfSize}`;
  
  // Reset Search state
  clearSearch();
  elements.searchBarContainer.classList.add('hidden');
  elements.pdfSearchInput.value = '';
  
  // Populate Sidebar
  elements.pdfPagesSidebar.innerHTML = '';
  state.extractedPages.forEach(page => {
    const btn = document.createElement('button');
    btn.className = `page-nav-btn ${page.pageNum === 1 ? 'active' : ''}`;
    btn.id = `sidebar-page-${page.pageNum}`;
    btn.textContent = page.pageNum;
    btn.addEventListener('click', () => changePage(page.pageNum));
    elements.pdfPagesSidebar.appendChild(btn);
  });
  
  // Setup Viewer Page Controls
  elements.totalPagesNumText.textContent = state.extractedPages.length;
  changePage(1);
  
  // Reset chat state
  state.chatHistory = [];
  elements.chatMessages.innerHTML = '';
  appendSystemMessage('Welcome! I have read your PDF. Feel free to ask me anything about the content, or select the prompts below:');
  
  // Trigger Summary Generation
  triggerSummaryGeneration();
}

function resetToLanding() {
  if (confirm('Are you sure you want to unload the current document and start over?')) {
    state.pdfFile = null;
    state.extractedPages = [];
    state.currentPageNum = 1;
    state.summary = null;
    state.chatHistory = [];
    
    elements.stateWorkspace.classList.remove('active');
    elements.stateWorkspace.classList.add('hidden');
    elements.btnNewDocument.classList.add('hidden');
    
    elements.stateLanding.classList.remove('hidden');
    elements.stateLanding.classList.add('active');
    
    elements.fileInput.value = ''; // Reset input selection
  }
}

// ----------------------------------------------------
// PDF PAGE READER CONTROLLER
// ----------------------------------------------------
function changePage(pageNum) {
  if (pageNum < 1 || pageNum > state.extractedPages.length) return;
  
  state.currentPageNum = pageNum;
  
  // Update Sidebar Active state
  document.querySelectorAll('.page-nav-btn').forEach(btn => btn.classList.remove('active'));
  const activeSidebarBtn = document.getElementById(`sidebar-page-${pageNum}`);
  if (activeSidebarBtn) {
    activeSidebarBtn.classList.add('active');
    // Scroll active sidebar button into view inside sidebar container
    activeSidebarBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  
  // Update Navigator Controls
  elements.currentPageNumText.textContent = pageNum;
  elements.btnPrevPage.disabled = pageNum === 1;
  elements.btnNextPage.disabled = pageNum === state.extractedPages.length;
  
  // Render Extracted Text with highlighting
  renderPageText();
}

function renderPageText() {
  const pageObj = state.extractedPages.find(p => p.pageNum === state.currentPageNum);
  if (!pageObj) return;

  let text = pageObj.text;
  
  if (state.searchQuery && state.searchQuery.trim() !== '') {
    const q = state.searchQuery.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&'); // Escape regex
    const regex = new RegExp(`(${q})`, 'gi');
    
    // Map matches to tags
    let matchCounter = 0;
    text = text.replace(regex, (match) => {
      matchCounter++;
      // Determine if this match is the currently navigated search match
      const isCurrentMatch = isMatchOnPage(state.currentPageNum, matchCounter);
      const activeClass = isCurrentMatch ? 'active-match' : '';
      return `<mark class="highlight ${activeClass}">${match}</mark>`;
    });
  }

  // Preserve linebreaks as paragraphs
  const htmlParagraphs = text.split('\n').map(pText => {
    if (pText.trim() === '') return '';
    return `<p>${pText}</p>`;
  }).join('');

  elements.viewerTextContent.innerHTML = htmlParagraphs || '<p class="text-secondary italic">This page appears to contain no readable text.</p>';
}

function isMatchOnPage(pageNum, pageMatchIndex) {
  if (state.currentSearchMatchIndex === -1) return false;
  
  // Calculate relative match index in the active result
  let cumulativeMatches = 0;
  for (const res of state.searchResults) {
    if (res.pageNum === pageNum) {
      const resultGlobalStartIndex = cumulativeMatches;
      const targetGlobalIndex = state.currentSearchMatchIndex;
      const localMatchIndex = targetGlobalIndex - resultGlobalStartIndex + 1;
      return localMatchIndex === pageMatchIndex;
    }
    cumulativeMatches += res.count;
  }
  return false;
}

// ----------------------------------------------------
// KEYWORD SEARCH SYSTEM
// ----------------------------------------------------
function executeSearch(query) {
  state.searchQuery = query;
  
  if (!query || query.trim() === '') {
    clearSearch();
    return;
  }

  state.searchResults = searchPdfContent(state.extractedPages, query);
  
  // Map matches dots in sidebar
  document.querySelectorAll('.page-nav-btn').forEach(btn => btn.classList.remove('has-search-match'));
  state.searchResults.forEach(res => {
    const btn = document.getElementById(`sidebar-page-${res.pageNum}`);
    if (btn) btn.classList.add('has-search-match');
  });

  const totalMatches = state.searchResults.reduce((sum, res) => sum + res.count, 0);
  elements.searchResultsCount.textContent = `${totalMatches} ${totalMatches === 1 ? 'match' : 'matches'}`;
  
  if (totalMatches > 0) {
    state.currentSearchMatchIndex = 0;
    elements.btnPrevSearch.disabled = false;
    elements.btnNextSearch.disabled = false;
    
    // Jump to the first match page
    const firstMatchPage = state.searchResults[0].pageNum;
    changePage(firstMatchPage);
  } else {
    state.currentSearchMatchIndex = -1;
    elements.btnPrevSearch.disabled = true;
    elements.btnNextSearch.disabled = true;
    renderPageText(); // Refresh highlights
  }
}

function clearSearch() {
  state.searchQuery = '';
  state.searchResults = [];
  state.currentSearchMatchIndex = -1;
  elements.searchResultsCount.textContent = '0 matches';
  elements.btnPrevSearch.disabled = true;
  elements.btnNextSearch.disabled = true;
  
  document.querySelectorAll('.page-nav-btn').forEach(btn => btn.classList.remove('has-search-match'));
  renderPageText();
}

function navigateNextSearchMatch() {
  if (state.searchResults.length === 0) return;
  
  const totalMatches = state.searchResults.reduce((sum, res) => sum + res.count, 0);
  state.currentSearchMatchIndex = (state.currentSearchMatchIndex + 1) % totalMatches;
  jumpToCurrentSearchMatch();
}

function navigatePrevSearchMatch() {
  if (state.searchResults.length === 0) return;
  
  const totalMatches = state.searchResults.reduce((sum, res) => sum + res.count, 0);
  state.currentSearchMatchIndex = (state.currentSearchMatchIndex - 1 + totalMatches) % totalMatches;
  jumpToCurrentSearchMatch();
}

function jumpToCurrentSearchMatch() {
  let cumulativeMatches = 0;
  let targetPage = 1;
  
  for (const res of state.searchResults) {
    cumulativeMatches += res.count;
    if (state.currentSearchMatchIndex < cumulativeMatches) {
      targetPage = res.pageNum;
      break;
    }
  }
  
  if (state.currentPageNum !== targetPage) {
    changePage(targetPage);
  } else {
    renderPageText(); // Redraw with the active match highlighted differently
  }
  
  // Find active-match marked text and scroll it into view inside the reader container
  setTimeout(() => {
    const currentMatchEl = elements.viewerTextContent.querySelector('.active-match');
    if (currentMatchEl) {
      currentMatchEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, 50);
}

// ----------------------------------------------------
// TAB VIEW SWITCHER
// ----------------------------------------------------
function switchTab(tabId) {
  elements.tabLinks.forEach(link => {
    link.classList.remove('active');
    if (link.getAttribute('data-tab') === tabId) link.classList.add('active');
  });
  
  elements.tabPanes.forEach(pane => {
    pane.classList.remove('active');
    if (pane.id === tabId) pane.classList.add('active');
  });
}

// ----------------------------------------------------
// SUMMARY GENERATION HANDLER
// ----------------------------------------------------
async function triggerSummaryGeneration() {
  if (state.isGeneratingSummary) return;
  state.isGeneratingSummary = true;
  elements.btnRegenerateSummary.disabled = true;
  
  // Show Skeletons
  showSummarySkeletons();
  
  try {
    const summary = await generateSummary(state.extractedPages);
    state.summary = summary;
    renderSummary(summary);
  } catch (err) {
    showSummaryError(err.message);
  } finally {
    state.isGeneratingSummary = false;
    elements.btnRegenerateSummary.disabled = false;
  }
}

function showSummarySkeletons() {
  elements.overallSummaryContent.innerHTML = `
    <div class="skeleton-loader">
      <div class="skeleton-line w-full"></div>
      <div class="skeleton-line w-11/12"></div>
      <div class="skeleton-line w-4/5"></div>
    </div>`;
  elements.keyPointsContent.innerHTML = `
    <div class="skeleton-loader">
      <div class="skeleton-bullet"></div>
      <div class="skeleton-bullet"></div>
      <div class="skeleton-bullet"></div>
    </div>`;
  elements.chaptersSummaryContent.innerHTML = `
    <div class="skeleton-loader">
      <div class="skeleton-line w-full"></div>
      <div class="skeleton-line w-5/6"></div>
    </div>`;
}

function showSummaryError(message) {
  const errHtml = `<p class="text-secondary" style="color: var(--error) !important;"><i data-lucide="alert-circle" style="display:inline-block;vertical-align:middle;margin-right:6px;width:16px;height:16px;"></i> Error generating summary: ${message}</p>`;
  elements.overallSummaryContent.innerHTML = errHtml;
  elements.keyPointsContent.innerHTML = errHtml;
  elements.chaptersSummaryContent.innerHTML = errHtml;
  refreshLucide();
}

function renderSummary(summary) {
  // Executive Summary Markdown format rendering
  elements.overallSummaryContent.innerHTML = formatMarkdownToHtml(summary.overallSummary);
  
  // Key points list rendering
  const listItems = summary.keyPoints.map(point => `<li>${formatMarkdownToHtml(point)}</li>`).join('');
  elements.keyPointsContent.innerHTML = `<ul class="list-bullet">${listItems}</ul>`;
  
  // Chapter-by-chapter breakdowns accordion rendering
  elements.chaptersSummaryContent.innerHTML = '';
  summary.chapters.forEach((chap, idx) => {
    const item = document.createElement('div');
    item.className = 'chapter-accordion-item';
    
    const header = document.createElement('div');
    header.className = 'chapter-accordion-header';
    header.innerHTML = `<span>${chap.title}</span><i data-lucide="chevron-down"></i>`;
    
    const body = document.createElement('div');
    body.className = 'chapter-accordion-body rich-text';
    body.innerHTML = formatMarkdownToHtml(chap.summary);
    
    header.addEventListener('click', () => {
      const isOpen = item.classList.contains('open');
      document.querySelectorAll('.chapter-accordion-item').forEach(i => i.classList.remove('open'));
      if (!isOpen) item.classList.add('open');
    });
    
    item.appendChild(header);
    item.appendChild(body);
    elements.chaptersSummaryContent.appendChild(item);
  });
  
  // Expand first accordion section by default
  const firstAccordion = elements.chaptersSummaryContent.querySelector('.chapter-accordion-item');
  if (firstAccordion) firstAccordion.classList.add('open');
  
  refreshLucide();
}

// Crudely convert basic Markdown (`**bold**` and `*italic*`) to HTML tags
function formatMarkdownToHtml(mdText) {
  if (!mdText) return '';
  return mdText
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\n/g, '<br>');
}

// ----------------------------------------------------
// AI STUDY ASSISTANT CHATROOM
// ----------------------------------------------------
function appendSystemMessage(text) {
  const msg = document.createElement('div');
  msg.className = 'message system-message';
  msg.innerHTML = `
    <div class="message-bubble">
      <p>${text}</p>
      <div class="quick-prompts-grid">
        <button class="quick-prompt-btn">Explain the core methodology.</button>
        <button class="quick-prompt-btn">What are the main conclusions?</button>
        <button class="quick-prompt-btn">Summarize the first 3 pages.</button>
        <button class="quick-prompt-btn">Are there any limitations discussed?</button>
      </div>
    </div>`;
  
  // Re-bind quick prompt click listeners to new buttons
  msg.querySelectorAll('.quick-prompt-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      elements.chatMessageInput.value = btn.textContent;
      elements.chatMessageInput.dispatchEvent(new Event('input'));
      elements.chatForm.requestSubmit();
    });
  });

  elements.chatMessages.appendChild(msg);
  scrollToChatBottom();
}

function appendChatMessage(role, text) {
  const msg = document.createElement('div');
  msg.className = `message ${role}-message`;
  
  let formattedText = text;
  if (role === 'assistant') {
    // Treat assistant text as Markdown and convert to clean layout structure
    // Convert headers, bullet points, bold and code
    formattedText = formatChatResponseMarkdown(text);
  } else {
    // HTML escape user message
    formattedText = `<p>${text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>`;
  }

  msg.innerHTML = `<div class="message-bubble">${formattedText}</div>`;
  elements.chatMessages.appendChild(msg);
  scrollToChatBottom();
}

function appendTypingIndicator() {
  const msg = document.createElement('div');
  msg.className = 'message assistant-message' ;
  msg.id = 'chat-typing-indicator';
  msg.innerHTML = `
    <div class="message-bubble" style="padding: 8px 16px;">
      <div class="typing-indicator">
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
      </div>
    </div>`;
  elements.chatMessages.appendChild(msg);
  scrollToChatBottom();
}

function removeTypingIndicator() {
  const indicator = document.getElementById('chat-typing-indicator');
  if (indicator) indicator.remove();
}

function scrollToChatBottom() {
  elements.chatMessages.scrollTop = elements.chatMessages.scrollHeight;
}

function formatChatResponseMarkdown(text) {
  // Convert standard markdown to structural HTML for chatbot window
  let html = text;
  
  // Headers (### Header)
  html = html.replace(/^### (.*?)$/gm, '<h4>$1</h4>');
  html = html.replace(/^## (.*?)$/gm, '<h3>$1</h3>');
  
  // Bold code blocks
  html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
  
  // Lists
  // Convert bullet items: "* item" or "- item"
  html = html.replace(/^\s*[\*\-]\s+(.*?)$/gm, '<li>$1</li>');
  // Wrap groups of <li> in <ul>. A simple regex trick:
  html = html.replace(/(<li>.*?<\/li>)+/gs, '<ul class="list-bullet">$0</ul>');
  
  // Linebreaks as paragraphs (but not inside lists or headers)
  const lines = html.split('\n');
  let formattedLines = [];
  
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed === '') continue;
    if (trimmed.startsWith('<h') || trimmed.startsWith('<u') || trimmed.startsWith('<l') || trimmed.startsWith('</u') || trimmed.startsWith('</l')) {
      formattedLines.push(line);
    } else {
      formattedLines.push(`<p>${line}</p>`);
    }
  }
  
  return formattedLines.join('');
}

async function submitChatMessage() {
  const text = elements.chatMessageInput.value.trim();
  if (text === '' || state.isChatLoading) return;
  
  state.isChatLoading = true;
  elements.btnSendMessage.disabled = true;
  elements.chatMessageInput.disabled = true;
  
  // Add User Message
  appendChatMessage('user', text);
  state.chatHistory.push({ role: 'user', text: text });
  
  // Clear field
  elements.chatMessageInput.value = '';
  elements.chatMessageInput.dispatchEvent(new Event('input'));
  
  // Show Typing
  appendTypingIndicator();
  
  try {
    const reply = await askQuestion(
      text, 
      state.extractedPages, 
      state.currentPageNum,
      state.summary,
      state.chatHistory
    );
    
    removeTypingIndicator();
    appendChatMessage('assistant', reply);
    state.chatHistory.push({ role: 'assistant', text: reply });
  } catch (err) {
    removeTypingIndicator();
    appendChatMessage('assistant', `⚠️ Sorry, I encountered an error answering your question. Details: ${err.message}`);
  } finally {
    state.isChatLoading = false;
    elements.chatMessageInput.disabled = false;
    elements.chatMessageInput.focus();
    elements.btnSendMessage.disabled = false;
  }
}

// ----------------------------------------------------
// EXPORTS IMPLEMENTATION
// ----------------------------------------------------
function downloadMarkdownSummary() {
  if (!state.summary) return alert('No summary available to export. Please load a PDF first.');
  
  let md = `# AI Summary: ${state.pdfTitle}\n`;
  md += `*Generated by OmniRead.ai on ${new Date().toLocaleDateString()}*\n\n`;
  
  md += `## Executive Summary\n${state.summary.overallSummary}\n\n`;
  
  md += `## Key Takeaways\n`;
  state.summary.keyPoints.forEach(pt => {
    md += `- ${pt}\n`;
  });
  md += `\n`;
  
  md += `## Chapter Breakdown\n`;
  state.summary.chapters.forEach(chap => {
    md += `### ${chap.title}\n`;
    md += `${chap.summary}\n\n`;
  });
  
  triggerDownload(md, `${state.pdfTitle.replace('.pdf', '')}_summary.md`, 'text/markdown');
}

function downloadWordSummary() {
  if (!state.summary) return alert('No summary available to export. Please load a PDF first.');
  
  // MS Word can open basic HTML page with styling if specified
  let html = `
  <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
  <head>
    <title>AI Summary: ${state.pdfTitle}</title>
    <style>
      body { font-family: 'Segoe UI', Arial, sans-serif; line-height: 1.6; color: #333333; margin: 40px; }
      h1 { font-family: Arial, sans-serif; color: #1e3a8a; border-bottom: 2px solid #3b82f6; padding-bottom: 10px; }
      h2 { font-family: Arial, sans-serif; color: #2563eb; margin-top: 30px; }
      h3 { font-family: Arial, sans-serif; color: #1d4ed8; }
      ul { margin-bottom: 20px; padding-left: 20px; }
      li { margin-bottom: 8px; }
      p { margin-bottom: 16px; }
      .meta { font-style: italic; color: #666666; margin-bottom: 30px; }
    </style>
  </head>
  <body>
    <h1>AI Summary Report: ${state.pdfTitle}</h1>
    <p class="meta">Generated by OmniRead.ai on ${new Date().toLocaleDateString()} // ${state.pdfSize}</p>
    
    <h2>Executive Summary</h2>
    <p>${state.summary.overallSummary.replace(/\n/g, '<br>')}</p>
    
    <h2>Key Takeaways</h2>
    <ul>
  `;
  
  state.summary.keyPoints.forEach(pt => {
    html += `<li>${pt}</li>`;
  });
  
  html += `
    </ul>
    <h2>Chapter-by-Chapter Breakdown</h2>
  `;
  
  state.summary.chapters.forEach(chap => {
    html += `
      <h3>${chap.title}</h3>
      <p>${chap.summary.replace(/\n/g, '<br>')}</p>
    `;
  });
  
  html += `
  </body>
  </html>
  `;
  
  triggerDownload(html, `${state.pdfTitle.replace('.pdf', '')}_summary.doc`, 'application/msword');
}

function triggerDownload(content, filename, contentType) {
  const blob = new Blob([content], { type: contentType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  
  setTimeout(() => {
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  }, 0);
}

// ----------------------------------------------------
// OFFLINE/DEMO SAMPLE PDF LOADER
// ----------------------------------------------------
function loadSamplePdf() {
  const demoTitle = 'Quantum_AI_Integration_Study.pdf';
  
  showLoader('Loading Sample Document', 'Synthesizing layout structure...');
  
  // Simulate network fetch latency
  setTimeout(() => {
    state.pdfFile = null;
    state.pdfTitle = demoTitle;
    state.pdfSize = '84.2 KB';
    
    // Injected Mock text segments resembling a 5-page research document
    state.extractedPages = [
      {
        pageNum: 1,
        text: `TITLE: An Empirical Study on Quantum Computing Architectures and AI Integration

ABSTRACT:
This paper explores the convergence of Quantum Computing architectures and artificial intelligence models. As traditional silicon-based architectures approach thermodynamic limits, quantum computers present a novel computing paradigm. We analyze how Noisy Intermediate-Scale Quantum (NISQ) devices can accelerate deep learning architectures, specifically focusing on quantum neural networks (QNN) and parameterized quantum circuits (PQC).

1. INTRODUCTION:
For decades, classical silicon computing has scaled exponentially according to Moore's Law. However, as transistor sizes approach physical atomic scales, leakage currents and quantum tunneling pose insurmountable challenges. Artificial Intelligence (AI) algorithms, which require vast computational pipelines for transformer training and multi-dimensional vector math, stand as the primary driver for high-performance computing resources. 

Quantum Computing represents an alternative computational mechanism that utilizes physical principles such as superposition, entanglement, and interference to evaluate complex problem spaces. Integration of machine learning algorithms with quantum kernels holds promise for exponential speedups in optimization, clustering, and heuristic model execution. The primary focus of this study is evaluating classical-quantum hybrid frameworks.`
      },
      {
        pageNum: 2,
        text: `2. QUANTUM CIRCUITS & GATE ARCHITECTURES:
At the core of quantum information processing is the Qubit. Unlike classical bits that represent absolute states of 0 or 1, a qubit exists in a linear combination of states:

|ψ⟩ = α|0⟩ + β|1⟩  where  |α|² + |β|² = 1

Quantum computation proceeds by applying quantum gate sequences. Single-qubit operations, represented by Pauli-X, Pauli-Y, Pauli-Z, and Hadamard (H) gates, manipulate the bloch sphere orientation of individual qubits. Multi-qubit interactions are introduced through controlled gates, notably the Controlled-NOT (CNOT) gate, which facilitates entanglement between control and target qubits.

Noisy Intermediate-Scale Quantum (NISQ) processors, housing between 50 to 1000 qubits, are currently limited by environmental decoherence. Without full fault-tolerant Quantum Error Correction (QEC), physical gates undergo phase shifts and depolarizing noise. Thus, algorithmic design must optimize circuit depth (total number of sequential gate layers) to ensure operations finish before qubits lose coherence.`
      },
      {
        pageNum: 3,
        text: `3. AI INTEGRATION & HYBRID FRAMEWORKS:
Due to high noise levels in NISQ devices, running full-fledged deep quantum networks remains impractical. Instead, modern research focuses on Hybrid Classical-Quantum Architectures. Under these frameworks, parameterized quantum circuits (PQC) act as variational function estimators, while classical optimizers adjust the parameters.

The workflow proceeds in three core steps:
1. State Preparation (Encoding): Classical data vectors are mapped onto quantum states using angle encoding or amplitude encoding techniques.
2. Variational Circuit Execution: The qubits pass through parameterized rotation gates (Rx, Ry, Rz) and entangling layers. The parameters (θ) are trainable weights analogous to neural network synapses.
3. Measurement and Classical Optimization: The quantum state is measured to compute expectation values. A classical computer calculates the loss function and updates the theta parameters (θ) using gradient descent methods such as Adam or COBYLA.

This variational quantum eigensolver (VQE) structure mitigates decoherence because the quantum processing unit (QPU) is only required to execute short circuit depths, delegating weight adjustment computations back to high-speed classical GPUs.`
      },
      {
        pageNum: 4,
        text: `4. BENCHMARKING & EXPERIMENTAL RESULTS:
To evaluate model performance, we trained a Hybrid Quantum-Classical Convolutional Neural Network (QCNN) on the MNIST dataset and compared convergence rates against a standard classical CNN. The QCNN utilized a 4-qubit parameterized ansatz as the convolutional filter layer.

Table 1: Convergence and Accuracy Benchmarks
| Architecture | Parameter Count | Epochs to 90% Acc | Max Test Accuracy |
|--------------|-----------------|-------------------|-------------------|
| Classical CNN| 24,500          | 4                 | 98.4%             |
| Hybrid QCNN  | 1,280           | 7                 | 95.8%             |

Our results indicate that while the hybrid model requires more training epochs to reach high accuracies due to gradient barrens (the barren plateau problem in quantum landscapes), it achieves comparable accuracy levels using roughly 19 times fewer trainable parameters. This suggests a high degree of information representation efficiency within quantum states.`
      },
      {
        pageNum: 5,
        text: `5. CHALLENGES AND CONCLUDING REMARKS:
While the empirical results are promising, several critical bottlenecks must be resolved before quantum-classical integration can scale commercially:

1. Input Bottleneck (Data Loading): Converting high-dimensional classical vectors (e.g. video files, complex text bases) into quantum amplitudes is computationally slow, often negating the sub-linear computational gains of the quantum circuit.
2. Barren Plateaus: As the number of qubits increases, the gradient of the loss function vanishes exponentially, making standard gradient descent optimizers fail.
3. Qubit Scalability: Quantum chips require dilution refrigerators operating at mK temperatures. Maintaining coherence across thousands of physical qubits remains an engineering challenge.

CONCLUSION:
Hybrid classical-quantum computing frameworks represent the most viable pathway toward quantum advantage in machine learning. Our benchmarks show that parameter reduction is achievable, providing proof-of-concept for quantum neural networks. Future work will investigate tensor networks to simulate larger circuit topologies on classical hardware prior to QPU execution.`
      }
    ];

    setupWorkspace();
  }, 1000);
}
