// GOODNOTES CLONE - CORE LOGIC & DRAWING ENGINE

// --- STATE MANAGEMENT ---
let state = {
    documents: [],
    currentDoc: null,
    currentPageIndex: 0,
    currentTool: 'pen',
    currentColor: '#000000',
    currentCustomColor: '#7f00ff',
    currentSize: 4,
    isDrawing: false,
    strokes: [],
    undoneStrokes: [],
    currentStroke: null,
    searchQuery: '',
    sidebarFilter: 'all' // 'all' | 'recent'
};

// --- DOM ELEMENTS ---
let canvas, ctx, canvasContainer, paperShadow;
let sizeSlider, sizeIndicator;
let docGrid, searchInput, newDocModal, renameModal;
let pageIndicatorText;

// --- INITIALIZATION ---
window.onload = function () {
    // Load documents from LocalStorage
    loadDocuments();
    
    // Initialize DOM references
    initDOMReferences();
    
    // Setup event listeners
    setupEventListeners();
    
    // Render dashboard library
    renderDashboard();
    
    // Auto Scroll to top
    window.scrollTo(0, 0);
};

function initDOMReferences() {
    canvas = document.getElementById('paint-canvas');
    if (canvas) ctx = canvas.getContext('2d');
    canvasContainer = document.querySelector('.canvas-container');
    paperShadow = document.querySelector('.paper-shadow');
    
    sizeSlider = document.getElementById('thickness-slider');
    sizeIndicator = document.getElementById('thickness-indicator');
    
    docGrid = document.getElementById('document-grid');
    searchInput = document.getElementById('search-input');
    newDocModal = document.getElementById('new-doc-modal');
    renameModal = document.getElementById('rename-modal');
    
    pageIndicatorText = document.getElementById('page-indicator-text');
}

// --- DATABASE LAYER (LocalStorage) ---
function loadDocuments() {
    const saved = localStorage.getItem('goodnotes_docs');
    if (saved) {
        try {
            state.documents = JSON.parse(saved);
        } catch (e) {
            console.error('Failed to parse documents from localStorage', e);
            state.documents = [];
        }
    } else {
        // Create a default welcome document
        state.documents = [createWelcomeDocument()];
        saveDocuments();
    }
}

function saveDocuments() {
    localStorage.setItem('goodnotes_docs', JSON.stringify(state.documents));
}

function createWelcomeDocument() {
    return {
        id: 'doc_welcome',
        title: 'Willkommen bei ZOE 📓',
        created: Date.now(),
        modified: Date.now(),
        coverColor: '#385ea4',
        pages: [
            {
                paperType: 'grid',
                strokes: [
                    {
                        tool: 'pen',
                        color: '#2f80ed',
                        width: 6,
                        points: [
                            {x: 150, y: 150, pressure: 0.8},
                            {x: 180, y: 140, pressure: 0.9},
                            {x: 220, y: 150, pressure: 0.9},
                            {x: 250, y: 180, pressure: 0.7},
                            {x: 270, y: 220, pressure: 0.6},
                            {x: 250, y: 260, pressure: 0.8},
                            {x: 210, y: 280, pressure: 0.9},
                            {x: 170, y: 270, pressure: 0.8},
                            {x: 150, y: 230, pressure: 0.7},
                            {x: 150, y: 180, pressure: 0.6}
                        ]
                    },
                    {
                        tool: 'pen',
                        color: '#ff453a',
                        width: 4,
                        points: [
                            {x: 350, y: 150, pressure: 0.7},
                            {x: 400, y: 280, pressure: 0.8}
                        ]
                    },
                    {
                        tool: 'pen',
                        color: '#30d158',
                        width: 4,
                        points: [
                            {x: 400, y: 150, pressure: 0.7},
                            {x: 350, y: 280, pressure: 0.8}
                        ]
                    }
                ]
            }
        ]
    };
}

// --- RENDERING FUNCTIONS ---

// Update Document Card Canvas Previews
function drawPreview(canvasEl, strokes, paperType) {
    if (!canvasEl) return;
    const ctxPreview = canvasEl.getContext('2d');
    const w = canvasEl.width = 180;
    const h = canvasEl.height = 240;
    
    ctxPreview.fillStyle = '#ffffff';
    ctxPreview.fillRect(0, 0, w, h);
    
    // Draw grid or lines
    if (paperType === 'ruled') {
        ctxPreview.strokeStyle = 'rgba(47, 128, 237, 0.08)';
        ctxPreview.lineWidth = 1;
        for (let y = 10; y < h; y += 10) {
            ctxPreview.beginPath();
            ctxPreview.moveTo(0, y);
            ctxPreview.lineTo(w, y);
            ctxPreview.stroke();
        }
    } else if (paperType === 'grid') {
        ctxPreview.strokeStyle = 'rgba(47, 128, 237, 0.05)';
        ctxPreview.lineWidth = 0.5;
        for (let x = 10; x < w; x += 10) {
            ctxPreview.beginPath();
            ctxPreview.moveTo(x, 0);
            ctxPreview.lineTo(x, h);
            ctxPreview.stroke();
        }
        for (let y = 10; y < h; y += 10) {
            ctxPreview.beginPath();
            ctxPreview.moveTo(0, y);
            ctxPreview.lineTo(w, y);
            ctxPreview.stroke();
        }
    }
    
    if (!strokes || strokes.length === 0) return;
    
    // Find bounding box to fit drawing inside thumbnail
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    strokes.forEach(stroke => {
        stroke.points.forEach(p => {
            if (p.x < minX) minX = p.x;
            if (p.x > maxX) maxX = p.x;
            if (p.y < minY) minY = p.y;
            if (p.y > maxY) maxY = p.y;
        });
    });
    
    if (minX === Infinity) return;
    
    const drawW = maxX - minX;
    const drawH = maxY - minY;
    const padding = 15;
    
    // Scale factor to fit inside w, h
    const scale = Math.min((w - padding * 2) / (drawW || 1), (h - padding * 2) / (drawH || 1), 1);
    
    // Offset to center drawing
    const offsetX = padding + (w - padding * 2 - drawW * scale) / 2 - minX * scale;
    const offsetY = padding + (h - padding * 2 - drawH * scale) / 2 - minY * scale;
    
    strokes.forEach(stroke => {
        if (stroke.points.length < 1) return;
        ctxPreview.beginPath();
        ctxPreview.strokeStyle = stroke.color;
        ctxPreview.lineWidth = Math.max(0.5, stroke.width * scale * 0.7);
        ctxPreview.lineCap = 'round';
        ctxPreview.lineJoin = 'round';
        
        if (stroke.tool === 'highlighter') {
            ctxPreview.globalCompositeOperation = 'multiply';
        } else {
            ctxPreview.globalCompositeOperation = 'source-over';
        }
        
        const pts = stroke.points;
        ctxPreview.moveTo(pts[0].x * scale + offsetX, pts[0].y * scale + offsetY);
        
        if (pts.length === 1) {
            ctxPreview.lineTo(pts[0].x * scale + offsetX, pts[0].y * scale + offsetY);
        } else {
            let i;
            for (i = 1; i < pts.length - 2; i++) {
                const xc = ((pts[i].x + pts[i + 1].x) / 2) * scale + offsetX;
                const yc = ((pts[i].y + pts[i + 1].y) / 2) * scale + offsetY;
                ctxPreview.quadraticCurveTo(pts[i].x * scale + offsetX, pts[i].y * scale + offsetY, xc, yc);
            }
            if (pts.length > 2) {
                ctxPreview.quadraticCurveTo(
                    pts[i].x * scale + offsetX,
                    pts[i].y * scale + offsetY,
                    pts[i + 1].x * scale + offsetX,
                    pts[i + 1].y * scale + offsetY
                );
            }
        }
        ctxPreview.stroke();
    });
    
    ctxPreview.globalCompositeOperation = 'source-over';
}

function renderDashboard() {
    docGrid.innerHTML = '';
    
    // Filter & Sort documents
    let filteredDocs = state.documents.filter(doc => {
        const matchesSearch = doc.title.toLowerCase().includes(state.searchQuery.toLowerCase());
        return matchesSearch;
    });
    
    // Sort by modified date descending
    filteredDocs.sort((a, b) => b.modified - a.modified);
    
    if (state.sidebarFilter === 'recent') {
        filteredDocs = filteredDocs.slice(0, 4); // show last 4
    }
    
    if (filteredDocs.length === 0) {
        docGrid.innerHTML = `
            <div class="empty-state">
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
                </svg>
                <h3>Keine Dokumente gefunden</h3>
                <p>Erstelle ein neues Notebook, um mit dem Skizzieren oder Schreiben zu beginnen.</p>
                <button class="btn-primary" onclick="openModal('newDoc')">
                    <svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M12 4v16m8-8H4"></path></svg>
                    Neues Dokument
                </button>
            </div>
        `;
        return;
    }
    
    filteredDocs.forEach(doc => {
        const dateStr = new Date(doc.modified).toLocaleDateString('de-DE', {
            day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
        });
        
        const card = document.createElement('div');
        card.className = 'notebook-card';
        card.setAttribute('data-id', doc.id);
        
        const hasDrawing = doc.pages[0] && doc.pages[0].strokes && doc.pages[0].strokes.length > 0;
        const pageType = doc.pages[0] ? doc.pages[0].paperType : 'blank';
        
        card.innerHTML = `
            <div class="notebook-cover-wrapper" onclick="openDocument('${doc.id}')">
                <div class="notebook-spine"></div>
                <div class="notebook-cover-bg" style="--cover-color: ${doc.coverColor}"></div>
                <div class="notebook-cover-design"></div>
                <div class="notebook-label">${doc.title}</div>
                <div class="notebook-preview">
                    ${hasDrawing ? `<canvas class="thumb-canvas"></canvas>` : `<span class="notebook-preview-empty">✏️</span>`}
                </div>
            </div>
            <div class="notebook-details">
                <div class="notebook-info">
                    <div class="notebook-title" onclick="openDocument('${doc.id}')">${doc.title}</div>
                    <div class="notebook-date">${dateStr}</div>
                </div>
                <button class="notebook-menu-btn" onclick="toggleContextMenu(event, '${doc.id}')">
                    <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z"></path>
                    </svg>
                </button>
            </div>
        `;
        
        docGrid.appendChild(card);
        
        // Render thumbnail canvas if document has strokes on first page
        if (hasDrawing) {
            const canvasEl = card.querySelector('.thumb-canvas');
            drawPreview(canvasEl, doc.pages[0].strokes, pageType);
        }
    });
}

// --- DOCUMENT CONTROLS ---
let activeContextMenuDocId = null;

function toggleContextMenu(event, docId) {
    event.stopPropagation();
    
    const menu = document.getElementById('context-menu');
    if (activeContextMenuDocId === docId && menu.classList.contains('active')) {
        menu.classList.remove('active');
        activeContextMenuDocId = null;
        return;
    }
    
    activeContextMenuDocId = docId;
    
    // Position menu near button
    const btnRect = event.currentTarget.getBoundingClientRect();
    menu.style.top = `${btnRect.bottom + window.scrollY}px`;
    menu.style.left = `${btnRect.left - 120 + window.scrollX}px`;
    menu.classList.add('active');
}

// Close context menus on document click
document.addEventListener('click', () => {
    document.getElementById('context-menu').classList.remove('active');
    document.getElementById('paper-dropdown-menu').classList.remove('active');
});

function openModal(type) {
    if (type === 'newDoc') {
        newDocModal.classList.add('active');
        document.getElementById('new-doc-title').value = '';
        document.getElementById('new-doc-title').focus();
        
        // Select first color & paper style by default
        selectCoverColor('#2f80ed');
        selectPaperOption('grid');
    }
}

function closeModal(id) {
    document.getElementById(id).classList.remove('active');
}

let selectedNewColor = '#2f80ed';
let selectedNewPaper = 'grid';

function selectCoverColor(color) {
    selectedNewColor = color;
    document.querySelectorAll('.color-option').forEach(opt => {
        const optColor = opt.getAttribute('data-color');
        if (optColor === color) {
            opt.classList.add('selected');
        } else {
            opt.classList.remove('selected');
        }
    });
}

function selectPaperOption(paper) {
    selectedNewPaper = paper;
    document.querySelectorAll('.paper-option').forEach(opt => {
        const optPaper = opt.getAttribute('data-paper');
        if (optPaper === paper) {
            opt.classList.add('selected');
        } else {
            opt.classList.remove('selected');
        }
    });
}

function submitCreateDocument() {
    let title = document.getElementById('new-doc-title').value.trim();
    if (!title) {
        title = 'Unbenanntes Dokument';
    }
    
    const newDoc = {
        id: 'doc_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
        title: title,
        created: Date.now(),
        modified: Date.now(),
        coverColor: selectedNewColor,
        pages: [
            {
                paperType: selectedNewPaper,
                strokes: []
            }
        ]
    };
    
    state.documents.push(newDoc);
    saveDocuments();
    closeModal('new-doc-modal');
    renderDashboard();
    showToast('Dokument erstellt 🎉');
    
    // Automatically open document in editor
    openDocument(newDoc.id);
}

function openDocument(docId) {
    const doc = state.documents.find(d => d.id === docId);
    if (!doc) return;
    
    state.currentDoc = doc;
    state.currentPageIndex = 0;
    
    // Apply document and page details to editor
    document.getElementById('editor-title-text').innerText = doc.title;
    
    // View Switch Animation
    document.getElementById('dashboard-view').classList.add('view-hidden');
    document.getElementById('editor-view').classList.remove('view-hidden');
    
    // Load current page
    loadPage(0);
    
    // Setup drawing tools initial state
    setTool('pen');
    setColor('#000000');
    
    // Trigger scroll lock setup for iPad
    setupScrollLockOverlay();
}

function closeEditor() {
    if (state.currentDoc) {
        // Save current strokes to doc
        state.currentDoc.pages[state.currentPageIndex].strokes = [...state.strokes];
        state.currentDoc.modified = Date.now();
        saveDocuments();
    }
    
    state.currentDoc = null;
    
    // View Switch Animation
    document.getElementById('editor-view').classList.add('view-hidden');
    document.getElementById('dashboard-view').classList.remove('view-hidden');
    
    // Reset canvas dimensions/history
    state.strokes = [];
    state.undoneStrokes = [];
    
    renderDashboard();
}

function confirmDeleteDocument() {
    if (!activeContextMenuDocId) return;
    
    state.documents = state.documents.filter(d => d.id !== activeContextMenuDocId);
    saveDocuments();
    document.getElementById('context-menu').classList.remove('active');
    renderDashboard();
    showToast('Dokument gelöscht 🗑️');
    activeContextMenuDocId = null;
}

function triggerRenameDocument() {
    if (!activeContextMenuDocId) return;
    const doc = state.documents.find(d => d.id === activeContextMenuDocId);
    if (!doc) return;
    
    document.getElementById('context-menu').classList.remove('active');
    
    const newTitle = prompt('Dokument umbenennen:', doc.title);
    if (newTitle !== null && newTitle.trim() !== '') {
        doc.title = newTitle.trim();
        doc.modified = Date.now();
        saveDocuments();
        renderDashboard();
        showToast('Dokument umbenannt ✏️');
    }
    activeContextMenuDocId = null;
}

// Rename document from inside editor
function renameCurrentDoc() {
    if (!state.currentDoc) return;
    const newTitle = prompt('Dokument umbenennen:', state.currentDoc.title);
    if (newTitle !== null && newTitle.trim() !== '') {
        state.currentDoc.title = newTitle.trim();
        state.currentDoc.modified = Date.now();
        document.getElementById('editor-title-text').innerText = state.currentDoc.title;
        saveDocuments();
        showToast('Dokument umbenannt ✏️');
    }
}

// --- SIDEBAR / BOTTOM NAV NAVIGATION ---
function selectSidebarTab(tabName, element) {
    // Sync both desktop nav-items and mobile bottom-nav-items
    document.querySelectorAll('.nav-item, .bottom-nav-item').forEach(el => el.classList.remove('active'));
    
    // Activate all elements matching the same tab name (there may be one desktop + one mobile)
    document.querySelectorAll(`.nav-item[onclick*="'${tabName}'"], .bottom-nav-item[onclick*="'${tabName}'"]`).forEach(el => el.classList.add('active'));
    
    if (tabName === 'all') {
        state.sidebarFilter = 'all';
        document.getElementById('library-title').innerText = 'Alle Dokumente';
    } else if (tabName === 'recent') {
        state.sidebarFilter = 'recent';
        document.getElementById('library-title').innerText = 'Zuletzt geöffnet';
    }
    renderDashboard();
}

// --- PAGINATION ENGINE ---
function loadPage(pageIndex) {
    if (!state.currentDoc || !state.currentDoc.pages[pageIndex]) return;
    
    // Save current strokes first before moving
    if (state.strokes.length > 0 || pageIndex !== state.currentPageIndex) {
        state.currentDoc.pages[state.currentPageIndex].strokes = [...state.strokes];
    }
    
    state.currentPageIndex = pageIndex;
    const page = state.currentDoc.pages[pageIndex];
    state.strokes = [...page.strokes];
    state.undoneStrokes = [];
    
    // Update pagination labels
    pageIndicatorText.innerText = `Seite ${pageIndex + 1} / ${state.currentDoc.pages.length}`;
    
    // Apply Paper Pattern background
    applyPaperPattern(page.paperType);
    
    // Resize & Redraw
    resizeCanvas();
}

function nextPage() {
    if (!state.currentDoc) return;
    if (state.currentPageIndex < state.currentDoc.pages.length - 1) {
        loadPage(state.currentPageIndex + 1);
    } else {
        // Create new page!
        const lastPaperType = state.currentDoc.pages[state.currentPageIndex].paperType;
        state.currentDoc.pages.push({
            paperType: lastPaperType,
            strokes: []
        });
        saveDocuments();
        loadPage(state.currentPageIndex + 1);
        showToast('Neue Seite hinzugefügt 📄');
    }
}

function prevPage() {
    if (!state.currentDoc) return;
    if (state.currentPageIndex > 0) {
        loadPage(state.currentPageIndex - 1);
    }
}

function applyPaperPattern(type) {
    paperShadow.className = 'paper-shadow';
    if (type === 'blank') {
        paperShadow.classList.add('paper-blank');
    } else if (type === 'ruled') {
        paperShadow.classList.add('paper-ruled');
    } else if (type === 'grid') {
        paperShadow.classList.add('paper-grid');
    }
}

function togglePaperDropdown(event) {
    event.stopPropagation();
    document.getElementById('paper-dropdown-menu').classList.toggle('active');
}

function setPaper(type) {
    if (!state.currentDoc) return;
    state.currentDoc.pages[state.currentPageIndex].paperType = type;
    applyPaperPattern(type);
    saveDocuments();
    redrawCanvas();
    showToast(`Papier gewechselt: ${type.toUpperCase()}`);
}

// --- VECTORED DRAWING ENGINE ---

function resizeCanvas() {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    
    // Set actual canvas buffer size (High DPI)
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    
    // IMPORTANT: Reset transform before applying DPR scale.
    // Calling ctx.scale() accumulates — resetting first prevents coordinate drift on resize.
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    
    redrawCanvas();
}

function redrawCanvas() {
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    state.strokes.forEach(stroke => {
        if (stroke.points.length < 1) return;
        
        ctx.beginPath();
        ctx.strokeStyle = stroke.color;
        ctx.lineWidth = stroke.width;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        
        if (stroke.tool === 'highlighter') {
            ctx.globalCompositeOperation = 'multiply';
        } else {
            ctx.globalCompositeOperation = 'source-over';
        }
        
        const pts = stroke.points;
        ctx.moveTo(pts[0].x, pts[0].y);
        
        if (pts.length === 1) {
            ctx.lineTo(pts[0].x, pts[0].y);
        } else {
            let i;
            for (i = 1; i < pts.length - 2; i++) {
                // Apply pressure sensitivity for Pen tool
                if (stroke.tool === 'pen') {
                    ctx.lineWidth = stroke.width * (pts[i].pressure * 1.4);
                } else {
                    ctx.lineWidth = stroke.width;
                }
                
                const xc = (pts[i].x + pts[i + 1].x) / 2;
                const yc = (pts[i].y + pts[i + 1].y) / 2;
                ctx.quadraticCurveTo(pts[i].x, pts[i].y, xc, yc);
            }
            if (pts.length > 2) {
                ctx.quadraticCurveTo(
                    pts[i].x,
                    pts[i].y,
                    pts[i + 1].x,
                    pts[i + 1].y
                );
            }
        }
        ctx.stroke();
    });
    
    ctx.globalCompositeOperation = 'source-over';
}

// Draw/Erase Helpers
function eraseAtPoint(erasePt) {
    const eraseRadius = Math.max(12, state.currentSize * 1.5);
    let hitAny = false;
    
    state.strokes = state.strokes.filter(stroke => {
        let touched = false;
        for (const pt of stroke.points) {
            const dist = Math.hypot(pt.x - erasePt.x, pt.y - erasePt.y);
            if (dist < eraseRadius) {
                touched = true;
                hitAny = true;
                break;
            }
        }
        return !touched; // Filter out touched strokes (Vector Eraser)
    });
    
    if (hitAny) {
        redrawCanvas();
        // Auto save current page strokes on erase trigger
        if (state.currentDoc) {
            state.currentDoc.pages[state.currentPageIndex].strokes = [...state.strokes];
        }
    }
}

// --- DRAWING TOOLBAR EVENT HANDLERS ---

function setTool(tool) {
    state.currentTool = tool;
    
    document.querySelectorAll('.btn-tool').forEach(btn => btn.classList.remove('active'));
    document.getElementById(`btn-tool-${tool}`).classList.add('active');
    
    // Apply presets for thickness/color
    if (tool === 'highlighter') {
        state.currentSize = 24;
        state.currentColor = 'rgba(255, 235, 59, 0.4)';
    } else if (tool === 'pen') {
        state.currentSize = 4;
        state.currentColor = '#000000';
    } else if (tool === 'eraser') {
        state.currentSize = 20;
    }
    
    sizeSlider.value = state.currentSize;
    sizeIndicator.innerText = `${state.currentSize}px`;
    
    // Update color states visual indicators
    updateColorVisualSelection();
}

function setColor(color) {
    state.currentColor = color;
    updateColorVisualSelection();
}

function updateColorVisualSelection() {
    document.querySelectorAll('.btn-color').forEach(btn => {
        const btnColor = btn.getAttribute('data-color');
        if (btnColor === state.currentColor) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
    
    // Check custom picker trigger color
    const pickerTrigger = document.getElementById('custom-color-picker-trigger');
    if (state.currentColor === state.currentCustomColor) {
        pickerTrigger.classList.add('active');
    } else {
        pickerTrigger.classList.remove('active');
    }
}

function handleCustomColorChange(event) {
    const color = event.target.value;
    state.currentCustomColor = color;
    setColor(color);
}

// --- UNDO / REDO / CLEAR / EXPORT ---
function undo() {
    if (state.strokes.length > 0) {
        const popped = state.strokes.pop();
        state.undoneStrokes.push(popped);
        redrawCanvas();
        
        if (state.currentDoc) {
            state.currentDoc.pages[state.currentPageIndex].strokes = [...state.strokes];
            saveDocuments();
        }
    }
}

function redo() {
    if (state.undoneStrokes.length > 0) {
        const popped = state.undoneStrokes.pop();
        state.strokes.push(popped);
        redrawCanvas();
        
        if (state.currentDoc) {
            state.currentDoc.pages[state.currentPageIndex].strokes = [...state.strokes];
            saveDocuments();
        }
    }
}

function clearCanvas() {
    if (state.strokes.length === 0) return;
    if (confirm('Möchtest du diese Seite wirklich leeren?')) {
        state.strokes = [];
        state.undoneStrokes = [];
        redrawCanvas();
        
        if (state.currentDoc) {
            state.currentDoc.pages[state.currentPageIndex].strokes = [];
            saveDocuments();
        }
        showToast('Seite geleert 🧹');
    }
}

function exportAsPNG() {
    if (!state.currentDoc) return;
    
    // Setup high resolution export canvas
    const exportCanvas = document.createElement('canvas');
    const exportCtx = exportCanvas.getContext('2d');
    
    const w = 1200;
    const h = 1600;
    exportCanvas.width = w;
    exportCanvas.height = h;
    
    // Draw Background Paper pattern
    exportCtx.fillStyle = '#ffffff';
    exportCtx.fillRect(0, 0, w, h);
    
    const paper = state.currentDoc.pages[state.currentPageIndex].paperType;
    if (paper === 'ruled') {
        exportCtx.strokeStyle = 'rgba(47, 128, 237, 0.08)';
        exportCtx.lineWidth = 2;
        for (let y = 40; y < h; y += 40) {
            exportCtx.beginPath();
            exportCtx.moveTo(0, y);
            exportCtx.lineTo(w, y);
            exportCtx.stroke();
        }
    } else if (paper === 'grid') {
        exportCtx.strokeStyle = 'rgba(47, 128, 237, 0.05)';
        exportCtx.lineWidth = 1;
        for (let x = 40; x < w; x += 40) {
            exportCtx.beginPath();
            exportCtx.moveTo(x, 0);
            exportCtx.lineTo(x, h);
            exportCtx.stroke();
        }
        for (let y = 40; y < h; y += 40) {
            exportCtx.beginPath();
            exportCtx.moveTo(0, y);
            exportCtx.lineTo(w, y);
            exportCtx.stroke();
        }
    }
    
    // Draw all strokes
    // Scale factor to map editing canvas coordinates to the large export size
    const bounds = canvas.getBoundingClientRect();
    const scale = w / bounds.width;
    
    state.strokes.forEach(stroke => {
        if (stroke.points.length < 1) return;
        exportCtx.beginPath();
        exportCtx.strokeStyle = stroke.color;
        exportCtx.lineWidth = stroke.width * scale;
        exportCtx.lineCap = 'round';
        exportCtx.lineJoin = 'round';
        
        if (stroke.tool === 'highlighter') {
            exportCtx.globalCompositeOperation = 'multiply';
        } else {
            exportCtx.globalCompositeOperation = 'source-over';
        }
        
        const pts = stroke.points;
        exportCtx.moveTo(pts[0].x * scale, pts[0].y * scale);
        
        if (pts.length === 1) {
            exportCtx.lineTo(pts[0].x * scale, pts[0].y * scale);
        } else {
            let i;
            for (i = 1; i < pts.length - 2; i++) {
                if (stroke.tool === 'pen') {
                    exportCtx.lineWidth = stroke.width * scale * (pts[i].pressure * 1.4);
                } else {
                    exportCtx.lineWidth = stroke.width * scale;
                }
                const xc = ((pts[i].x + pts[i + 1].x) / 2) * scale;
                const yc = ((pts[i].y + pts[i + 1].y) / 2) * scale;
                exportCtx.quadraticCurveTo(pts[i].x * scale, pts[i].y * scale, xc, yc);
            }
            if (pts.length > 2) {
                exportCtx.quadraticCurveTo(
                    pts[i].x * scale, pts[i].y * scale,
                    pts[i + 1].x * scale, pts[i + 1].y * scale
                );
            }
        }
        exportCtx.stroke();
    });
    
    // Create download link
    const dataUrl = exportCanvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.download = `${state.currentDoc.title}_Seite_${state.currentPageIndex + 1}.png`;
    link.href = dataUrl;
    link.click();
    showToast('Exportiert als Bild 🖼️');
}

// --- IPAD SCROLL LOCK GESTURE SYSTEM ---
let isViewportLocked = false;

function setupScrollLockOverlay() {
    const overlay = document.getElementById('lock-overlay');
    
    // Enable scroll spacers
    document.getElementById('spacer-treadmill').style.display = 'block';
    
    // Reset window scroll
    window.scrollTo(0, 0);
    isViewportLocked = false;
    
    // Activate visual gesture helper
    overlay.classList.add('active');
}

// Scroll watcher (locks interface when page is scrolled down to hide Safari's top navigation)
window.addEventListener('scroll', () => {
    if (state.currentDoc && !isViewportLocked && window.scrollY > 20) {
        isViewportLocked = true;
        
        // Hide helper overlay
        document.getElementById('lock-overlay').classList.remove('active');
        
        // Disable scroll spacer to make interface absolute lock
        document.getElementById('spacer-treadmill').style.display = 'none';
        
        showToast('Fokus-Modus aktiv 🔒');
    }
});

// Guard scroll/touch bounce inside editor view
window.addEventListener('touchmove', (event) => {
    if (!state.currentDoc) return; // Ignore on dashboard
    
    // If drawing on the canvas, lock scroll completely
    if (event.target === canvas) {
        return; // touch-action: none handles it natively
    }
    
    // Block bounces on sidebar or margins
    if (isViewportLocked) {
        event.preventDefault();
    }
}, { passive: false });


// --- GLOBAL DOM EVENTS BINDINGS ---
function setupEventListeners() {
    // Search input
    searchInput.addEventListener('input', (e) => {
        state.searchQuery = e.target.value;
        renderDashboard();
    });
    
    // Thickness slider
    sizeSlider.addEventListener('input', (e) => {
        state.currentSize = parseInt(e.target.value);
        sizeIndicator.innerText = `${state.currentSize}px`;
    });
    
    // Resize watcher
    window.addEventListener('resize', () => {
        if (state.currentDoc) resizeCanvas();
    });
    
    // POINTER DRAWING BINDINGS
    canvas.addEventListener('pointerdown', (e) => {
        if (!state.currentDoc) return;
        
        if (!isViewportLocked) {
            setupScrollLockOverlay();
            return;
        }
        
        e.preventDefault();
        state.isDrawing = true;
        state.undoneStrokes = [];
        
        const rect = canvas.getBoundingClientRect();
        const pt = {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
            pressure: e.pressure || 0.5
        };
        
        if (state.currentTool === 'eraser') {
            eraseAtPoint(pt);
        } else {
            state.currentStroke = {
                tool: state.currentTool,
                color: state.currentColor,
                width: state.currentSize,
                points: [pt]
            };
            state.strokes.push(state.currentStroke);
        }
        redrawCanvas();
    });
    
    canvas.addEventListener('pointermove', (e) => {
        if (!state.isDrawing) return;
        e.preventDefault();
        
        const rect = canvas.getBoundingClientRect();
        const pt = {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
            pressure: e.pressure || 0.5
        };
        
        if (state.currentTool === 'eraser') {
            eraseAtPoint(pt);
        } else {
            if (state.currentStroke) {
                state.currentStroke.points.push(pt);
            }
        }
        redrawCanvas();
    });
    
    canvas.addEventListener('pointerup', () => {
        if (state.isDrawing) {
            state.isDrawing = false;
            state.currentStroke = null;
            // Save page strokes state
            if (state.currentDoc) {
                state.currentDoc.pages[state.currentPageIndex].strokes = [...state.strokes];
                saveDocuments();
            }
            redrawCanvas();
        }
    });
    
    canvas.addEventListener('pointercancel', () => {
        state.isDrawing = false;
        state.currentStroke = null;
    });
}

// --- TOAST NOTIFICATIONS ---
let toastTimer;
function showToast(message) {
    const toast = document.getElementById('toast');
    const toastText = document.getElementById('toast-text');
    
    toastText.innerText = message;
    toast.classList.add('active');
    
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        toast.classList.remove('active');
    }, 2000);
}
