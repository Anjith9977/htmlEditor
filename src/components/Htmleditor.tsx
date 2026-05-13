import React, { useState, useRef, useEffect, useCallback } from 'react';

/**
 * Constants and Mappings
 */

// HTML tag → JSON key
const TAG_KEY_MAP: Record<string, string> = {
  h1: 'title',
  h2: 'title2',
  h3: 'title3',
  h4: 'title4',
  h5: 'title5',
  h6: 'title6',
  p: 'description',
  ul: 'unorderedlist',
  ol: 'orderedlist',
  li: 'listItem',
  img: 'image',
  a: 'link',
  form: 'form',
  input: 'input',
  textarea: 'textarea',
  select: 'select',
  option: 'option',
  label: 'label',
  button: 'button',
  fieldset: 'fieldset',
  legend: 'legend',
};

// JSON key → HTML tag (reverse map)
const KEY_TO_TAG_MAP: Record<string, string> = Object.entries(TAG_KEY_MAP).reduce(
  (acc, [tag, key]) => { acc[key] = tag; return acc; },
  {} as Record<string, string>
);

const ATTR_VALUE_TAGS: Record<string, string> = {
  img: 'src',
  a: 'href',
};

const CAPTURE_ATTRS_TAGS = new Set([
  'input', 'textarea', 'select', 'option', 'button', 'label', 'form', 'fieldset', 'legend',
]);

const TRANSPARENT_TAGS = new Set(['html', 'body']);
const IGNORE_TAGS = new Set(['head', 'script', 'style']);
const VOID_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr',
  'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr',
]);

const DEFAULT_PREVIEW_CSS = `
  body { font-family: 'Inter', sans-serif; padding: 20px; line-height: 1.6; color: #333; }
  form { max-width: 500px; margin: 20px auto; padding: 30px; border: 1px solid #eee; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.05); }
  form h2 { margin-top: 0; color: #111; border-bottom: 2px solid #3b82f6; padding-bottom: 10px; margin-bottom: 20px; }
  form div { margin-bottom: 15px; }
  label { display: block; margin-bottom: 6px; font-weight: 600; font-size: 14px; color: #444; }
  input[type="text"], input[type="email"], input[type="password"], select, textarea {
    width: 100%; padding: 10px; border: 1px solid #ddd; border-radius: 6px; font-size: 14px; box-sizing: border-box;
  }
  textarea { height: 100px; resize: vertical; }
  button { 
    background: #3b82f6; color: white; border: none; padding: 12px 20px; border-radius: 6px; 
    cursor: pointer; font-weight: 600; font-size: 15px; transition: background 0.2s;
  }
  button:hover { background: #2563eb; }
  button[type="reset"] { background: #6b7280; }
  button[type="reset"]:hover { background: #4b5563; }
`;

const CONTACT_FORM_TEMPLATE = `<form>
  <h2>Contact Form</h2>
  
  <div>
    <label>Full Name</label>
    <input type="text" name="name" placeholder="John Doe">
  </div>
  
  <div>
    <label>Email Address</label>
    <input type="email" name="email" placeholder="john@example.com">
  </div>
  
  <div>
    <label>Subject</label>
    <select name="subject">
      <option value="general">General Inquiry</option>
      <option value="support">Technical Support</option>
    </select>
  </div>
  
  <div>
    <label>Message</label>
    <textarea name="message" placeholder="How can we help you?"></textarea>
  </div>
  
  <button type="reset">Clear</button>
</form>`;

const FEEDBACK_FORM_TEMPLATE = `<form>
  <h2>Service Feedback</h2>
  
  <div>
    <label>How satisfied are you?</label>
    <select name="satisfaction">
      <option value="very">Very Satisfied</option>
      <option value="neutral">Neutral</option>
      <option value="not">Not Satisfied</option>
    </select>
  </div>

  <div>
    <label>Which features did you use?</label>
    <div style="display: flex; gap: 15px; margin-bottom: 5px;">
      <label style="font-weight: normal; display: flex; align-items: center; gap: 5px;">
        <input type="checkbox" name="feature" value="editor"> Editor
      </label>
      <label style="font-weight: normal; display: flex; align-items: center; gap: 5px;">
        <input type="checkbox" name="feature" value="preview"> Preview
      </label>
    </div>
  </div>
  
  <div>
    <label>Would you recommend us?</label>
    <div style="display: flex; gap: 15px;">
      <label style="font-weight: normal; display: flex; align-items: center; gap: 5px;">
        <input type="radio" name="recommend" value="yes"> Yes
      </label>
      <label style="font-weight: normal; display: flex; align-items: center; gap: 5px;">
        <input type="radio" name="recommend" value="no"> No
      </label>
    </div>
  </div>
  
  <div>
    <label>Additional Comments</label>
    <textarea name="comments" placeholder="Tell us more..."></textarea>
  </div>
  
</form>`;

/**
 * Helper Functions
 */

const addToObj = (obj: Record<string, any>, key: string, val: any) => {
  if (key in obj) {
    if (!Array.isArray(obj[key])) obj[key] = [obj[key]];
    obj[key].push(val);
  } else {
    obj[key] = val;
  }
};

const getAttrs = (el: any): Record<string, any> => {
  const attrs: Record<string, any> = {};
  if (!el || !el.attributes) return attrs;
  for (const attr of Array.from(el.attributes as any)) {
    const a = attr as any;
    attrs[a.name] = a.value;
  }
  const tag = el.tagName.toLowerCase();
  if (tag === 'input') {
    if (el.type === 'checkbox' || el.type === 'radio') attrs.checked = el.checked;
    else if (el.type !== 'file') attrs.value = el.value;
  } else if (tag === 'select' || tag === 'textarea') {
    attrs.value = el.value;
  }
  return attrs;
};

const nodeToValue = (node: any): any => {
  if (node.nodeType !== 1) return ""; 
  const el = node as any;
  const tagName = el.tagName.toLowerCase();

  if (ATTR_VALUE_TAGS[tagName]) return el.getAttribute(ATTR_VALUE_TAGS[tagName]) || '';

  if (CAPTURE_ATTRS_TAGS.has(tagName)) {
    const result: Record<string, any> = {};
    const attrs = getAttrs(el);
    if (Object.keys(attrs).length > 0) result['attrs'] = attrs;
    const childResults: any[] = [];
    for (const child of Array.from(el.childNodes as any)) {
      const c = child as any;
      if (c.nodeType === 3) {
        const text = (c.textContent || '').trim();
        if (text) childResults.push({ text });
      } else if (c.nodeType === 1) {
        const cTag = c.tagName.toLowerCase();
        if (IGNORE_TAGS.has(cTag)) continue;
        childResults.push({ [TAG_KEY_MAP[cTag] || cTag]: nodeToValue(c) });
      }
    }
    if (childResults.length > 0) result['children'] = childResults;
    if (!result['attrs'] && childResults.length === 1 && childResults[0].text) return childResults[0].text;
    return result;
  }

  const obj: Record<string, any> = {};
  for (const child of Array.from(el.childNodes as any)) {
    const c = child as any;
    if (c.nodeType === 3) {
      const text = (c.textContent || '').trim();
      if (text) addToObj(obj, 'text', text);
    } else if (c.nodeType === 1) {
      const cTag = c.tagName.toLowerCase();
      if (IGNORE_TAGS.has(cTag)) continue;
      const cVal = nodeToValue(c);
      if (TRANSPARENT_TAGS.has(cTag)) {
        if (typeof cVal === 'object') Object.entries(cVal).forEach(([k, v]) => addToObj(obj, k, v));
        else addToObj(obj, 'text', cVal);
      } else addToObj(obj, TAG_KEY_MAP[cTag] || cTag, cVal);
    }
  }
  const keys = Object.keys(obj);
  if (keys.length === 1 && keys[0] === 'text') return obj['text'];
  return obj;
};

const nodesToJSON = (input: any): Record<string, any> => {
  if (!input) return {};
  let root: any;
  if (typeof input === 'string') {
    const parser = new DOMParser();
    const doc = parser.parseFromString(input, 'text/html');
    root = doc.body || doc.documentElement;
  } else root = input;

  const result: Record<string, any> = {};
  const walk = (node: any, target: Record<string, any>) => {
    if (!node || !node.childNodes) return;
    for (const child of Array.from(node.childNodes as any)) {
      const c = child as any;
      if (c.nodeType === 3) {
        const text = (c.textContent || '').trim();
        if (text) addToObj(target, 'text', text);
      } else if (c.nodeType === 1) {
        const tagName = c.tagName.toLowerCase();
        if (IGNORE_TAGS.has(tagName)) continue;
        if (TRANSPARENT_TAGS.has(tagName)) walk(c, target);
        else if (ATTR_VALUE_TAGS[tagName]) {
          addToObj(target, TAG_KEY_MAP[tagName] || tagName, c.getAttribute(ATTR_VALUE_TAGS[tagName]) || '');
        } else addToObj(target, TAG_KEY_MAP[tagName] || tagName, nodeToValue(c));
      }
    }
  };
  walk(root, result);
  return result;
};

const semanticToHTML = (data: any, tag?: string, indent = ''): string => {
  if (typeof data === 'string') {
    if (!tag) return `${indent}${data}\n`;
    const htmlTag = KEY_TO_TAG_MAP[tag] || tag;
    const attrKey = ATTR_VALUE_TAGS[htmlTag];
    if (attrKey) return `${indent}<${htmlTag} ${attrKey}="${data.replace(/"/g, '&quot;')}">\n`;
    if (VOID_TAGS.has(htmlTag)) return `${indent}<${htmlTag}>\n`;
    return `${indent}<${htmlTag}>${data}</${htmlTag}>\n`;
  }
  if (Array.isArray(data)) return data.map(item => semanticToHTML(item, tag, indent)).join('');
  if (typeof data === 'object' && data !== null) {
    if ('attrs' in data || 'children' in data) {
      const htmlTag = tag ? (KEY_TO_TAG_MAP[tag] || tag) : 'div';
      const { attrs = {}, children = [], ...rest } = data;
      const attrStr = Object.entries(attrs as Record<string, any>).map(([k, v]) => {
        if (k === 'checked') return v ? 'checked' : '';
        return `${k}="${String(v).replace(/"/g, '&quot;')}"`;
      }).filter(s => s !== '').join(' ');
      const openTag = attrStr ? `<${htmlTag} ${attrStr}>` : `<${htmlTag}>`;
      if (VOID_TAGS.has(htmlTag)) return `${indent}${openTag}\n`;
      const innerParts: string[] = [];
      for (const childItem of (children as any[])) {
        if (childItem.text) innerParts.push(`${indent}  ${childItem.text}\n`);
        else for (const [cKey, cVal] of Object.entries(childItem)) innerParts.push(semanticToHTML(cVal, cKey, indent + '  '));
      }
      for (const [k, v] of Object.entries(rest)) if (k !== 'text') innerParts.push(semanticToHTML(v, k, indent + '  '));
      const inner = innerParts.join('');
      if (!inner.trim()) return `${indent}${openTag}</${htmlTag}>\n`;
      return `${indent}${openTag}\n${inner}${indent}</${htmlTag}>\n`;
    }
    const parts: string[] = [];
    for (const [key, value] of Object.entries(data)) {
      if (key === 'text') continue;
      parts.push(semanticToHTML(value, key, indent));
    }
    if (tag) {
      const htmlTag = KEY_TO_TAG_MAP[tag] || tag;
      const textVal = (data as any).text;
      const inner = (textVal ? `${indent}  ${textVal}\n` : '') + parts.join('');
      if (!inner.trim()) return `${indent}<${htmlTag}></${htmlTag}>\n`;
      return `${indent}<${htmlTag}>\n${inner}${indent}</${htmlTag}>\n`;
    }
    return parts.join('');
  }
  return '';
};

/**
 * Main Component
 */
const Htmleditor: React.FC = () => {
  const [code, setCode] = useState(`<!DOCTYPE html>
<html>
<head>
<title>Page Title</title>
</head>
<body>
<h1>My First Heading</h1>
<p>My first paragraph.</p>
</body>
</html>`);

  const [showInsertMenu, setShowInsertMenu] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const previewRef = useRef<HTMLIFrameElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const handleRun = useCallback(() => {
    const preview = previewRef.current;
    if (!preview) return;
    const doc = preview.contentDocument || preview.contentWindow?.document;
    if (!doc) return;
    doc.open();
    doc.write(code);
    doc.close();

    const styleTag = doc.createElement('style');
    styleTag.textContent = DEFAULT_PREVIEW_CSS;
    doc.head.appendChild(styleTag);
  }, [code]);

  const handleExport = useCallback(() => {
    const preview = previewRef.current;
    if (!preview) return;
    const iDoc = preview.contentDocument || preview.contentWindow?.document;
    if (!iDoc || !iDoc.body) {
      alert('Run your HTML first before exporting.');
      return;
    }
    const result = nodesToJSON(iDoc.body);
    const json = JSON.stringify(result, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'output.json';
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  const handleImportClick = () => fileInputRef.current?.click();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const json = JSON.parse(ev.target?.result as string);
        const bodyHTML = semanticToHTML(json, undefined, '');
        setCode(`<!DOCTYPE html>\n<html>\n<body>\n${bodyHTML}</body>\n</html>`);
      } catch (err) {
        alert('Invalid JSON file — could not import.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleInsertForm = (template: string) => {
    setCode(`<!DOCTYPE html>
<html>
<head>
<title>Form Page</title>
</head>
<body>
${template}
</body>
</html>`);
    setShowInsertMenu(false);
  };

  useEffect(() => { handleRun(); }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setShowInsertMenu(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="flex flex-col h-screen w-full bg-bg-primary text-text-main font-sans overflow-hidden">
      <div className="flex flex-1 h-full w-full">
        <div className={`flex flex-col ${showPreview ? 'w-1/2 border-r' : 'w-full'} border-border-color`}>
          <header className="flex items-center justify-between px-5 h-[50px] bg-bg-header border-b border-border-color">
            <div className="text-[13px] font-semibold uppercase tracking-widest text-text-muted">Editor</div>
            <div className="flex gap-3 items-center">
              <div className="relative" ref={menuRef}>
                <button
                  onClick={() => setShowInsertMenu(!showInsertMenu)}
                  className="px-4 py-1.5 bg-gray-700 hover:bg-gray-600 text-white text-[13px] font-semibold rounded flex items-center gap-2 transition-all active:scale-95"
                >
                  Template <span className="text-[10px] opacity-60">▼</span>
                </button>
                {showInsertMenu && (
                  <div className="absolute top-full left-0 mt-1 w-48 bg-bg-header border border-border-color rounded shadow-2xl z-50 overflow-hidden">
                    <button
                      onClick={() => handleInsertForm(CONTACT_FORM_TEMPLATE)}
                      className="w-full text-left px-4 py-2 hover:bg-accent text-[13px] transition-colors border-b border-border-color"
                    >
                      Contact Form
                    </button>
                    <button
                      onClick={() => handleInsertForm(FEEDBACK_FORM_TEMPLATE)}
                      className="w-full text-left px-4 py-2 hover:bg-accent text-[13px] transition-colors"
                    >
                      Feedback Form
                    </button>
                  </div>
                )}
              </div>
              <button onClick={handleImportClick} className="px-4 py-1.5 bg-gray-700 hover:bg-gray-600 text-white text-[13px] font-semibold rounded transition-all active:scale-95">Import</button>
              <button 
                onClick={() => setShowPreview(!showPreview)} 
                className={`px-4 py-1.5 ${showPreview ? 'bg-accent' : 'bg-gray-700'} hover:opacity-90 text-white text-[13px] font-semibold rounded transition-all active:scale-95`}
              >
                {showPreview ? 'Hide Preview' : 'Show Preview'}
              </button>
              {showPreview && (
                <button onClick={handleRun} className="flex items-center gap-2 px-4 py-1.5 bg-accent hover:bg-accent-hover text-white text-[13px] font-semibold rounded shadow-lg transition-all hover:-translate-y-0.5 active:translate-y-0">
                  <span>▶</span> Run
                </button>
              )}
            </div>
          </header>
          <div className="flex-1 relative bg-bg-secondary">
            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              spellCheck={false}
              className="w-full h-full p-5 bg-transparent text-[#d4d4d4] font-mono text-base leading-relaxed resize-none outline-none caret-accent"
            />
          </div>
        </div>
        {showPreview && (
          <>
            <div className="w-[1px] bg-black hover:bg-accent transition-colors cursor-col-resize" />
            <div className="flex flex-col w-1/2 bg-white text-black">
              <header className="flex items-center justify-between px-5 h-[50px] bg-bg-header border-b border-border-color">
                <div className="text-[13px] font-semibold uppercase tracking-widest text-text-muted">Live Preview</div>
                <button onClick={handleExport} className="px-4 py-1.5 bg-gray-700 hover:bg-gray-600 text-white text-[13px] font-semibold rounded transition-all active:scale-95">Export</button>
              </header>
              <div className="flex-1 overflow-hidden">
                <iframe ref={previewRef} title="preview" className="w-full h-full border-none bg-white" />
              </div>
            </div>
          </>
        )}
      </div>
      <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept=".json" />
    </div>
  );
};

export default Htmleditor;
