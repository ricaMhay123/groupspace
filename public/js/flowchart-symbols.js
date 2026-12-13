/**
 * GroupSpace — Standard Venngage / ISO Flowchart Symbol Registry & SVG Builder
 * Shared by public/notebook.html (full canvas) and public/js/notebook.js (embedded quick editor).
 */
(function (global) {
  'use strict';

  const FLOWCHART_GROUPS = [
    {
      label: 'Data, Documents & Subprocess',
      items: [
        'parallelogram',
        'document',
        'multiple_documents',
        'predefined_process',
        'alternate_process',
        'preparation',
        'manual_input',
        'manual_loop',
        'loop_limit',
        'delay'
      ]
    },
    {
      label: 'Storage, Media & Display',
      items: [
        'database',
        'stored_data',
        'internal_storage',
        'direct_data',
        'sequential_data',
        'card',
        'paper_tape',
        'display'
      ]
    },
    {
      label: 'Connectors, Branching & Logic',
      items: [
        'on_page_connector',
        'off_page_connector',
        'merge',
        'extract',
        'collate',
        'sort',
        'or_junction',
        'summing_junction'
      ]
    }
  ];

  const SYMBOL_DEFS = {
    parallelogram: {
      label: 'Parallelogram (Input / Output)',
      w: 170,
      h: 90,
      defaultText: 'Input / Output',
      hasText: true,
      textPad: '8px 20%',
      ports: { top: { x: 0.50, y: 0.06 }, right: { x: 0.88, y: 0.50 }, bottom: { x: 0.50, y: 0.94 }, left: { x: 0.12, y: 0.50 } },
      svg(fill, stroke, sw) {
        return `<polygon points="20,6 96,6 80,94 4,94" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" vector-effect="non-scaling-stroke" />`;
      }
    },
    document: {
      label: 'Document',
      w: 165,
      h: 95,
      defaultText: 'Document',
      hasText: true,
      textPad: '8px 12px 22%',
      ports: { top: { x: 0.50, y: 0.06 }, right: { x: 0.96, y: 0.50 }, bottom: { x: 0.50, y: 0.79 }, left: { x: 0.04, y: 0.50 } },
      svg(fill, stroke, sw) {
        return `<path d="M 4,6 H 96 V 76 C 70,60 30,98 4,82 Z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" vector-effect="non-scaling-stroke" />`;
      }
    },
    multiple_documents: {
      label: 'Multiple Documents',
      w: 175,
      h: 105,
      defaultText: 'Documents',
      hasText: true,
      textPad: '16% 18% 22% 10px',
      ports: { top: { x: 0.50, y: 0.05 }, right: { x: 0.96, y: 0.50 }, bottom: { x: 0.50, y: 0.80 }, left: { x: 0.04, y: 0.50 } },
      svg(fill, stroke, sw) {
        return `
          <path d="M 16,14 V 5 H 96 V 68 C 80,62 66,70 50,74" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
          <path d="M 10,20 V 11 H 90 V 74 C 74,68 60,76 44,80" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
          <path d="M 4,18 H 84 V 80 C 60,66 26,98 4,84 Z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
        `;
      }
    },
    predefined_process: {
      label: 'Predefined Process (Subprocess)',
      w: 170,
      h: 95,
      defaultText: 'Subprocess',
      hasText: true,
      textPad: '8px 18%',
      ports: { top: { x: 0.50, y: 0.06 }, right: { x: 0.96, y: 0.50 }, bottom: { x: 0.50, y: 0.94 }, left: { x: 0.04, y: 0.50 } },
      svg(fill, stroke, sw) {
        return `
          <rect x="4" y="6" width="92" height="88" rx="3" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" vector-effect="non-scaling-stroke" />
          <line x1="16" y1="6" x2="16" y2="94" stroke="${stroke}" stroke-width="${sw}" vector-effect="non-scaling-stroke" />
          <line x1="84" y1="6" x2="84" y2="94" stroke="${stroke}" stroke-width="${sw}" vector-effect="non-scaling-stroke" />
        `;
      }
    },
    alternate_process: {
      label: 'Alternate Process',
      w: 165,
      h: 90,
      defaultText: 'Alt Process',
      hasText: true,
      textPad: '8px 12px',
      ports: { top: { x: 0.50, y: 0.06 }, right: { x: 0.96, y: 0.50 }, bottom: { x: 0.50, y: 0.94 }, left: { x: 0.04, y: 0.50 } },
      svg(fill, stroke, sw) {
        return `<rect x="4" y="6" width="92" height="88" rx="18" ry="18" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" vector-effect="non-scaling-stroke" />`;
      }
    },
    preparation: {
      label: 'Preparation (Hexagon)',
      w: 165,
      h: 95,
      defaultText: 'Preparation',
      hasText: true,
      textPad: '8px 18%',
      ports: { top: { x: 0.50, y: 0.06 }, right: { x: 0.97, y: 0.50 }, bottom: { x: 0.50, y: 0.94 }, left: { x: 0.03, y: 0.50 } },
      svg(fill, stroke, sw) {
        return `<polygon points="18,6 82,6 97,50 82,94 18,94 3,50" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" vector-effect="non-scaling-stroke" />`;
      }
    },
    manual_input: {
      label: 'Manual Input',
      w: 165,
      h: 95,
      defaultText: 'Manual Input',
      hasText: true,
      textPad: '24% 10px 8px',
      ports: { top: { x: 0.50, y: 0.15 }, right: { x: 0.96, y: 0.50 }, bottom: { x: 0.50, y: 0.94 }, left: { x: 0.04, y: 0.50 } },
      svg(fill, stroke, sw) {
        return `<polygon points="4,24 96,6 96,94 4,94" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" vector-effect="non-scaling-stroke" />`;
      }
    },
    manual_loop: {
      label: 'Manual Loop',
      w: 165,
      h: 95,
      defaultText: 'Manual Loop',
      hasText: true,
      textPad: '8px 20%',
      ports: { top: { x: 0.50, y: 0.06 }, right: { x: 0.88, y: 0.50 }, bottom: { x: 0.50, y: 0.94 }, left: { x: 0.12, y: 0.50 } },
      svg(fill, stroke, sw) {
        return `<polygon points="4,6 96,6 80,94 20,94" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" vector-effect="non-scaling-stroke" />`;
      }
    },
    loop_limit: {
      label: 'Loop Limit',
      w: 165,
      h: 90,
      defaultText: 'Loop Limit',
      hasText: true,
      textPad: '14% 12px 8px',
      ports: { top: { x: 0.50, y: 0.06 }, right: { x: 0.96, y: 0.50 }, bottom: { x: 0.50, y: 0.94 }, left: { x: 0.04, y: 0.50 } },
      svg(fill, stroke, sw) {
        return `<polygon points="20,6 80,6 96,26 96,94 4,94 4,26" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" vector-effect="non-scaling-stroke" />`;
      }
    },
    delay: {
      label: 'Delay',
      w: 165,
      h: 90,
      defaultText: 'Delay',
      hasText: true,
      textPad: '8px 20% 8px 10px',
      ports: { top: { x: 0.50, y: 0.06 }, right: { x: 0.96, y: 0.50 }, bottom: { x: 0.50, y: 0.94 }, left: { x: 0.04, y: 0.50 } },
      svg(fill, stroke, sw) {
        return `<path d="M 4,6 H 60 C 86,6 96,24 96,50 C 96,76 86,94 60,94 H 4 Z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" vector-effect="non-scaling-stroke" />`;
      }
    },
    database: {
      label: 'Database (Cylinder)',
      w: 135,
      h: 115,
      defaultText: 'Database',
      hasText: true,
      textPad: '32% 10px 10px',
      ports: { top: { x: 0.50, y: 0.07 }, right: { x: 0.94, y: 0.50 }, bottom: { x: 0.50, y: 0.96 }, left: { x: 0.06, y: 0.50 } },
      svg(fill, stroke, sw) {
        return `
          <path d="M 6,20 V 80 C 6,90 26,96 50,96 C 74,96 94,90 94,80 V 20 Z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
          <ellipse cx="50" cy="20" rx="44" ry="13" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" vector-effect="non-scaling-stroke" />
        `;
      }
    },
    stored_data: {
      label: 'Stored Data',
      w: 165,
      h: 90,
      defaultText: 'Stored Data',
      hasText: true,
      textPad: '8px 18%',
      ports: { top: { x: 0.50, y: 0.06 }, right: { x: 0.835, y: 0.50 }, bottom: { x: 0.50, y: 0.94 }, left: { x: 0.10, y: 0.50 } },
      svg(fill, stroke, sw) {
        return `<path d="M 22,6 H 94 C 80,30 80,70 94,94 H 22 C 6,70 6,30 22,6 Z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" vector-effect="non-scaling-stroke" />`;
      }
    },
    internal_storage: {
      label: 'Internal Storage',
      w: 155,
      h: 105,
      defaultText: 'Memory',
      hasText: true,
      textPad: '26% 10px 8px 22%',
      ports: { top: { x: 0.50, y: 0.06 }, right: { x: 0.96, y: 0.50 }, bottom: { x: 0.50, y: 0.94 }, left: { x: 0.04, y: 0.50 } },
      svg(fill, stroke, sw) {
        return `
          <rect x="4" y="6" width="92" height="88" rx="3" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" vector-effect="non-scaling-stroke" />
          <line x1="18" y1="6" x2="18" y2="94" stroke="${stroke}" stroke-width="${sw}" vector-effect="non-scaling-stroke" />
          <line x1="4" y1="24" x2="96" y2="24" stroke="${stroke}" stroke-width="${sw}" vector-effect="non-scaling-stroke" />
        `;
      }
    },
    direct_data: {
      label: 'Direct Data (Direct Access)',
      w: 170,
      h: 90,
      defaultText: 'Direct Data',
      hasText: true,
      textPad: '8px 24% 8px 16%',
      ports: { top: { x: 0.50, y: 0.08 }, right: { x: 0.94, y: 0.50 }, bottom: { x: 0.50, y: 0.92 }, left: { x: 0.10, y: 0.50 } },
      svg(fill, stroke, sw) {
        return `
          <path d="M 22,8 H 82 C 94,8 96,92 82,92 H 22 C 6,92 6,8 22,8 Z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
          <ellipse cx="82" cy="50" rx="12" ry="42" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" vector-effect="non-scaling-stroke" />
        `;
      }
    },
    sequential_data: {
      label: 'Sequential Data (Magnetic Tape)',
      w: 120,
      h: 110,
      defaultText: 'Tape',
      hasText: true,
      textPad: '14% 16%',
      ports: { top: { x: 0.48, y: 0.06 }, right: { x: 0.90, y: 0.48 }, bottom: { x: 0.48, y: 0.90 }, left: { x: 0.06, y: 0.48 } },
      svg(fill, stroke, sw) {
        return `
          <circle cx="48" cy="48" r="42" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" vector-effect="non-scaling-stroke" />
          <line x1="48" y1="90" x2="95" y2="90" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" vector-effect="non-scaling-stroke" />
        `;
      }
    },
    card: {
      label: 'Card (Punched Card)',
      w: 160,
      h: 90,
      defaultText: 'Card',
      hasText: true,
      textPad: '18% 10px 8px',
      ports: { top: { x: 0.50, y: 0.06 }, right: { x: 0.96, y: 0.50 }, bottom: { x: 0.50, y: 0.94 }, left: { x: 0.04, y: 0.50 } },
      svg(fill, stroke, sw) {
        return `<polygon points="24,6 96,6 96,94 4,94 4,28" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" vector-effect="non-scaling-stroke" />`;
      }
    },
    paper_tape: {
      label: 'Paper Tape (Punched Tape)',
      w: 165,
      h: 90,
      defaultText: 'Paper Tape',
      hasText: true,
      textPad: '22% 10px',
      ports: { top: { x: 0.50, y: 0.15 }, right: { x: 0.96, y: 0.50 }, bottom: { x: 0.50, y: 0.85 }, left: { x: 0.04, y: 0.50 } },
      svg(fill, stroke, sw) {
        return `<path d="M 4,16 C 28,30 72,0 96,16 V 84 C 72,70 28,100 4,84 Z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" vector-effect="non-scaling-stroke" />`;
      }
    },
    display: {
      label: 'Display',
      w: 170,
      h: 90,
      defaultText: 'Display',
      hasText: true,
      textPad: '10px 18% 10px 24%',
      ports: { top: { x: 0.50, y: 0.08 }, right: { x: 0.91, y: 0.50 }, bottom: { x: 0.50, y: 0.92 }, left: { x: 0.04, y: 0.50 } },
      svg(fill, stroke, sw) {
        return `<path d="M 26,8 H 76 C 95,8 96,92 76,92 H 26 L 4,50 Z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" vector-effect="non-scaling-stroke" />`;
      }
    },
    on_page_connector: {
      label: 'On-Page Connector',
      w: 76,
      h: 76,
      defaultText: 'A',
      hasText: true,
      textPad: '8px',
      ports: { top: { x: 0.50, y: 0.05 }, right: { x: 0.95, y: 0.50 }, bottom: { x: 0.50, y: 0.95 }, left: { x: 0.05, y: 0.50 } },
      svg(fill, stroke, sw) {
        return `<circle cx="50" cy="50" r="45" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" vector-effect="non-scaling-stroke" />`;
      }
    },
    off_page_connector: {
      label: 'Off-Page Connector',
      w: 96,
      h: 96,
      defaultText: '1',
      hasText: true,
      textPad: '10% 10px 26%',
      ports: { top: { x: 0.50, y: 0.06 }, right: { x: 0.94, y: 0.50 }, bottom: { x: 0.50, y: 0.95 }, left: { x: 0.06, y: 0.50 } },
      svg(fill, stroke, sw) {
        return `<polygon points="6,6 94,6 94,64 50,95 6,64" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" vector-effect="non-scaling-stroke" />`;
      }
    },
    merge: {
      label: 'Merge',
      w: 120,
      h: 100,
      defaultText: 'Merge',
      hasText: true,
      textPad: '10% 22% 36%',
      ports: { top: { x: 0.50, y: 0.08 }, right: { x: 0.735, y: 0.50 }, bottom: { x: 0.50, y: 0.94 }, left: { x: 0.265, y: 0.50 } },
      svg(fill, stroke, sw) {
        return `<polygon points="4,8 96,8 50,94" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" vector-effect="non-scaling-stroke" />`;
      }
    },
    extract: {
      label: 'Extract',
      w: 120,
      h: 100,
      defaultText: 'Extract',
      hasText: true,
      textPad: '36% 22% 10%',
      ports: { top: { x: 0.50, y: 0.06 }, right: { x: 0.735, y: 0.50 }, bottom: { x: 0.50, y: 0.92 }, left: { x: 0.265, y: 0.50 } },
      svg(fill, stroke, sw) {
        return `<polygon points="50,6 96,92 4,92" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" vector-effect="non-scaling-stroke" />`;
      }
    },
    collate: {
      label: 'Collate',
      w: 100,
      h: 100,
      defaultText: '',
      hasText: false,
      textPad: '8px',
      ports: { top: { x: 0.50, y: 0.06 }, right: { x: 0.54, y: 0.50 }, bottom: { x: 0.50, y: 0.94 }, left: { x: 0.46, y: 0.50 } },
      svg(fill, stroke, sw) {
        return `<polygon points="8,6 92,6 8,94 92,94" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" vector-effect="non-scaling-stroke" />`;
      }
    },
    sort: {
      label: 'Sort',
      w: 120,
      h: 100,
      defaultText: '',
      hasText: false,
      textPad: '8px',
      ports: { top: { x: 0.50, y: 0.04 }, right: { x: 0.96, y: 0.50 }, bottom: { x: 0.50, y: 0.96 }, left: { x: 0.04, y: 0.50 } },
      svg(fill, stroke, sw) {
        return `
          <polygon points="50,4 96,50 50,96 4,50" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
          <line x1="4" y1="50" x2="96" y2="50" stroke="${stroke}" stroke-width="${sw}" vector-effect="non-scaling-stroke" />
        `;
      }
    },
    or_junction: {
      label: 'Or (Logical Junction)',
      w: 76,
      h: 76,
      defaultText: '',
      hasText: false,
      textPad: '8px',
      ports: { top: { x: 0.50, y: 0.05 }, right: { x: 0.95, y: 0.50 }, bottom: { x: 0.50, y: 0.95 }, left: { x: 0.05, y: 0.50 } },
      svg(fill, stroke, sw) {
        return `
          <circle cx="50" cy="50" r="45" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" vector-effect="non-scaling-stroke" />
          <line x1="50" y1="5" x2="50" y2="95" stroke="${stroke}" stroke-width="${sw}" vector-effect="non-scaling-stroke" />
          <line x1="5" y1="50" x2="95" y2="50" stroke="${stroke}" stroke-width="${sw}" vector-effect="non-scaling-stroke" />
        `;
      }
    },
    summing_junction: {
      label: 'Summing Junction',
      w: 76,
      h: 76,
      defaultText: '',
      hasText: false,
      textPad: '8px',
      ports: { top: { x: 0.50, y: 0.05 }, right: { x: 0.95, y: 0.50 }, bottom: { x: 0.50, y: 0.95 }, left: { x: 0.05, y: 0.50 } },
      svg(fill, stroke, sw) {
        return `
          <circle cx="50" cy="50" r="45" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" vector-effect="non-scaling-stroke" />
          <line x1="18" y1="18" x2="82" y2="82" stroke="${stroke}" stroke-width="${sw}" vector-effect="non-scaling-stroke" />
          <line x1="82" y1="18" x2="18" y2="82" stroke="${stroke}" stroke-width="${sw}" vector-effect="non-scaling-stroke" />
        `;
      }
    }
  };

  const DEFAULT_PORTS = {
    top: { x: 0.5, y: 0 },
    right: { x: 1, y: 0.5 },
    bottom: { x: 0.5, y: 1 },
    left: { x: 0, y: 0.5 }
  };

  function hasDef(type) {
    return Boolean(type && Object.prototype.hasOwnProperty.call(SYMBOL_DEFS, type));
  }

  function getDef(type) {
    return hasDef(type) ? SYMBOL_DEFS[type] : null;
  }

  function getPortAnchor(type, port) {
    const def = getDef(type);
    if (def && def.ports && def.ports[port]) {
      return def.ports[port];
    }
    return DEFAULT_PORTS[port] || { x: 0.5, y: 0.5 };
  }

  function isTextEditable(type) {
    if (type === 'textbox' || type === 'callout' || type === 'rectangle' || type === 'circle' || type === 'diamond' || type === 'oval') {
      return true;
    }
    const def = getDef(type);
    return Boolean(def && def.hasText);
  }

  function buildInnerHtml(type, fill, stroke, sw, textHtml, canEdit, textColor) {
    const def = getDef(type);
    if (!def) return '';
    const svgInner = def.svg(fill, stroke, sw);
    const resolvedTextColor = textColor || '#0f172a';
    const labelHtml = def.hasText
      ? `<div class="textbox-editable nb-shape-text" contenteditable="${canEdit ? 'true' : 'false'}" style="position:relative; z-index:2; flex:0 1 auto; text-align:center; font-weight:600; font-size:12.5px; line-height:1.2; text-wrap:balance; color:${resolvedTextColor}; width:100%; max-height:100%; overflow:hidden; padding:${def.textPad}; box-sizing:border-box;">${textHtml || ''}</div>`
      : '';
    return `
      <div style="width:100%; height:100%; position:relative; display:flex; align-items:center; justify-content:center;">
        <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style="position:absolute; inset:0; display:block; overflow:visible; pointer-events:none;">
          ${svgInner}
        </svg>
        ${labelHtml}
      </div>
    `;
  }

  function buildEmbeddedHtml(type, fill, stroke, sw, textColor) {
    const def = getDef(type);
    if (!def) return '';
    const svgInner = def.svg(fill, stroke, sw);
    const resolvedTextColor = textColor || '#0f172a';
    const spanHtml = def.hasText
      ? `<span style="position:relative; z-index:1; padding:${def.textPad}; font-size:12.5px; line-height:1.2; text-wrap:balance; color:${resolvedTextColor}; box-sizing:border-box;">${def.defaultText}</span>`
      : '';
    return `<div contenteditable="${def.hasText ? 'true' : 'false'}" data-shape-type="${type}" style="display:inline-flex; align-items:center; justify-content:center; width:${def.w}px; height:${def.h}px; margin:8px 6px; position:relative; font-weight:600; text-align:center; vertical-align:middle;"><svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style="position:absolute; inset:0; overflow:visible; pointer-events:none;">${svgInner}</svg>${spanHtml}</div>`;
  }

  function buildOptgroupsHtml() {
    return FLOWCHART_GROUPS.map(group => {
      const optionsHtml = group.items
        .map(key => {
          const def = SYMBOL_DEFS[key];
          return def ? `<option value="${key}">${def.label}</option>` : '';
        })
        .join('');
      return `<optgroup label="${group.label}">${optionsHtml}</optgroup>`;
    }).join('');
  }

  function populateSelectElement(selectEl) {
    if (!selectEl || selectEl.dataset.flowchartPopulated === '1') return;
    const temp = document.createElement('select');
    temp.innerHTML = buildOptgroupsHtml();
    const linesOptgroup = Array.from(selectEl.querySelectorAll('optgroup')).find(og =>
      (og.label || '').toLowerCase().includes('connector') || (og.label || '').toLowerCase().includes('line')
    );
    Array.from(temp.children).forEach(og => {
      if (linesOptgroup) {
        selectEl.insertBefore(og, linesOptgroup);
      } else {
        selectEl.appendChild(og);
      }
    });
    selectEl.dataset.flowchartPopulated = '1';
  }

  global.FlowchartSymbols = {
    FLOWCHART_GROUPS,
    SYMBOL_DEFS,
    hasDef,
    getDef,
    getPortAnchor,
    isTextEditable,
    buildInnerHtml,
    buildEmbeddedHtml,
    buildOptgroupsHtml,
    populateSelectElement
  };
})(window);
