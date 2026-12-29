/* ════════════════════════════════════════════════════════════
   cpp-slides theme.js
   Copy this file alongside slides.html — do not reference a
   shared copy so past presentations are never broken by updates.
   ════════════════════════════════════════════════════════════ */

// ── Mermaid ────────────────────────────────────────────────────────────────
mermaid.initialize({
  startOnLoad: false,
  theme: 'dark',
  securityLevel: 'loose',
  fontFamily: 'JetBrains Mono, monospace',
  fontSize: 12,
  flowchart:    { curve: 'basis', padding: 12 },
  sequence:     { actorMargin: 50, messageMargin: 25, boxTextMargin: 5 },
  classDiagram: { diagramPadding: 12 },
});

// ── Reveal ─────────────────────────────────────────────────────────────────
Reveal.initialize({
  hash: true,
  width: 1280,
  height: 720,
  margin: 0.04,
  minScale: 0.2,
  maxScale: 2.0,

  slideNumber: 'c/t',
  transition: 'slide',
  transitionSpeed: 'fast',
  backgroundTransition: 'none',

  controls: true,
  controlsTutorial: false,
  progress: true,
  center: false,

  plugins: [ RevealHighlight, RevealNotes, RevealPointer, RevealChalkboard, RevealCustomControls ],

  highlight: { highlightOnLoad: true },

  // Red laser pointer — press Q to toggle
  pointer: {
    key: 'q',
    color: '#ef4444',
    pointerSize: 14,
    opacity: 0.9,
  },

  // Freehand drawing — press C (annotate slide) or B (chalkboard)
  chalkboard: {
    boardmarkerWidth: 3,
    chalkWidth: 4,
    chalkEffect: 0.2,
    theme: 'whiteboard',
    grid: false,
  },

  customcontrols: {
    controls: [
      {
        icon: '<i class="fa fa-circle" style="color:#ef4444;font-size:0.75em;vertical-align:middle"></i>',
        title: 'Laser pointer (Q)',
        action: 'window.ToolController.togglePointer();',
      },
      {
        icon: '<i class="fa fa-pen"></i>',
        title: 'Annotate slide (C)',
        action: 'window.ToolController.togglePen();',
      },
      {
        icon: '<i class="fa fa-chalkboard"></i>',
        title: 'Chalkboard (B)',
        action: 'window.ToolController.toggleChalkboard();',
      },
      {
        icon: '<i class="fa fa-shapes"></i>',
        title: 'Shape tools',
        action: 'window.ToolController.toggleShapes();',
      },
      {
        icon: '<i class="fa fa-trash"></i>',
        title: 'Clear drawings (Del)',
        action: 'RevealChalkboard.clear();',
      },
    ],
  },
});

// ── Tool Controller ─────────────────────────────────────────────────────────
// Provides button actions for annotation tools.
// Pointer plugin has no public API — we simulate its keypress.
window.ToolController = (() => {
  function fireKey(key, keyCode) {
    document.dispatchEvent(new KeyboardEvent('keydown', {
      key, keyCode, which: keyCode, bubbles: true, cancelable: true,
    }));
  }

  return {
    togglePointer()    { fireKey('q', 81); },
    togglePen()        { RevealChalkboard.toggleNotesCanvas(); },
    toggleChalkboard() { RevealChalkboard.toggleChalkboard(); },
    toggleShapes()     { ShapeOverlay.toggle(); },
  };
})();

// ── Shape Overlay ───────────────────────────────────────────────────────────
const ShapeOverlay = (() => {
  const overlay     = document.getElementById('shape-overlay');
  const svg         = document.getElementById('shape-svg');
  const toolbar     = document.getElementById('shape-toolbar');
  const colorPicker = document.getElementById('st-color');
  const widthSlider = document.getElementById('st-width');

  let active    = false;
  let shapeType = 'rect';
  let shapes    = [];
  let drawing   = false;
  let startX    = 0, startY = 0;
  let preview   = null;

  // Shape type buttons
  const typeButtons = {
    rect:   document.getElementById('st-rect'),
    oval:   document.getElementById('st-oval'),
    circle: document.getElementById('st-circle'),
    line:   document.getElementById('st-line'),
    arrow:  document.getElementById('st-arrow'),
  };

  Object.entries(typeButtons).forEach(([type, btn]) => {
    btn.addEventListener('click', () => {
      shapeType = type;
      Object.values(typeButtons).forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
    });
  });

  document.getElementById('st-undo').addEventListener('click', () => {
    const last = shapes.pop();
    if (last) {
      if (last._arrowHead) svg.removeChild(last._arrowHead);
      svg.removeChild(last);
    }
  });

  document.getElementById('st-clear').addEventListener('click', () => {
    shapes.forEach(s => { if (s._arrowHead) svg.removeChild(s._arrowHead); svg.removeChild(s); });
    shapes = [];
  });

  document.getElementById('st-close').addEventListener('click', deactivate);

  // SVG helpers
  function svgEl(tag, attrs) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
    return el;
  }

  function strokeAttrs() {
    return {
      stroke: colorPicker.value,
      'stroke-width': widthSlider.value,
      fill: 'none',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    };
  }

  function makeArrowHead(x1, y1, x2, y2) {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const size  = Math.max(10, widthSlider.value * 3);
    return svgEl('polygon', {
      points: [
        `${x2},${y2}`,
        `${x2 - size * Math.cos(angle - 0.4)},${y2 - size * Math.sin(angle - 0.4)}`,
        `${x2 - size * Math.cos(angle + 0.4)},${y2 - size * Math.sin(angle + 0.4)}`,
      ].join(' '),
      fill: colorPicker.value,
      stroke: 'none',
    });
  }

  function createPreview(x, y) {
    const sw = strokeAttrs();
    if (shapeType === 'rect')   return svgEl('rect',    { ...sw, x, y, width: 0, height: 0 });
    if (shapeType === 'oval')   return svgEl('ellipse', { ...sw, cx: x, cy: y, rx: 0, ry: 0 });
    if (shapeType === 'circle') return svgEl('circle',  { ...sw, cx: x, cy: y, r: 0 });
    return svgEl('line', { ...sw, x1: x, y1: y, x2: x, y2: y }); // line + arrow
  }

  function updatePreview(el, x1, y1, x2, y2) {
    if (shapeType === 'rect') {
      el.setAttribute('x',      Math.min(x1, x2));
      el.setAttribute('y',      Math.min(y1, y2));
      el.setAttribute('width',  Math.abs(x2 - x1));
      el.setAttribute('height', Math.abs(y2 - y1));
    } else if (shapeType === 'oval') {
      el.setAttribute('cx', (x1 + x2) / 2);
      el.setAttribute('cy', (y1 + y2) / 2);
      el.setAttribute('rx', Math.abs(x2 - x1) / 2);
      el.setAttribute('ry', Math.abs(y2 - y1) / 2);
    } else if (shapeType === 'circle') {
      el.setAttribute('cx', x1);
      el.setAttribute('cy', y1);
      el.setAttribute('r',  Math.hypot(x2 - x1, y2 - y1));
    } else {
      el.setAttribute('x2', x2);
      el.setAttribute('y2', y2);
      if (shapeType === 'arrow' && el._arrowHead) {
        svg.removeChild(el._arrowHead);
        el._arrowHead = makeArrowHead(x1, y1, x2, y2);
        svg.appendChild(el._arrowHead);
      }
    }
  }

  // Mouse events
  overlay.addEventListener('mousedown', e => {
    if (e.button !== 0) return;
    drawing = true;
    startX  = e.clientX;
    startY  = e.clientY;
    preview = createPreview(startX, startY);
    if (shapeType === 'arrow') {
      preview._arrowHead = makeArrowHead(startX, startY, startX, startY);
      svg.appendChild(preview._arrowHead);
    }
    svg.appendChild(preview);
  });

  overlay.addEventListener('mousemove', e => {
    if (!drawing || !preview) return;
    updatePreview(preview, startX, startY, e.clientX, e.clientY);
  });

  overlay.addEventListener('mouseup', e => {
    if (!drawing || !preview) return;
    drawing = false;
    if (Math.hypot(e.clientX - startX, e.clientY - startY) < 4) {
      if (preview._arrowHead) svg.removeChild(preview._arrowHead);
      svg.removeChild(preview);
    } else {
      shapes.push(preview);
    }
    preview = null;
  });

  // Clear shapes on slide change
  Reveal.on('slidechanged', () => {
    shapes.forEach(s => { if (s._arrowHead) svg.removeChild(s._arrowHead); svg.removeChild(s); });
    shapes = [];
  });

  // Keyboard: Ctrl+Z undo, Escape exit
  document.addEventListener('keydown', e => {
    if (!active) return;
    if (e.ctrlKey && e.key === 'z') {
      const last = shapes.pop();
      if (last) { if (last._arrowHead) svg.removeChild(last._arrowHead); svg.removeChild(last); }
      e.preventDefault();
    }
    if (e.key === 'Escape') { deactivate(); e.stopPropagation(); }
  });

  function deactivate() {
    active = false;
    overlay.classList.remove('active');
    toolbar.classList.remove('active');
  }

  return {
    toggle() {
      active = !active;
      overlay.classList.toggle('active', active);
      toolbar.classList.toggle('active', active);
    },
  };
})();

// ── Mermaid slide rendering ─────────────────────────────────────────────────
// Re-run on each slide change — Mermaid can't measure hidden elements on load.
async function renderMermaidOnSlide(event) {
  const slide = event.currentSlide;
  const diagrams = slide.querySelectorAll('pre.mermaid:not([data-processed])');
  if (diagrams.length > 0) {
    await mermaid.run({ nodes: diagrams });
    slide.querySelectorAll('pre.mermaid svg, .diagram-canvas svg, .diagram-full svg').forEach(svg => {
      svg.removeAttribute('width');
      svg.removeAttribute('height');
      svg.style.maxWidth  = '100%';
      svg.style.maxHeight = '100%';
      svg.style.width     = 'auto';
      svg.style.height    = 'auto';
      svg.style.display   = 'block';
    });
    Reveal.layout();
  }
}

Reveal.on('slidechanged', renderMermaidOnSlide);
Reveal.on('ready',        renderMermaidOnSlide);
