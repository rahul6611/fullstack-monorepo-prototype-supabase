import { useRef, useEffect, useCallback } from 'react';
import {
  MdFormatBold,
  MdFormatItalic,
  MdFormatUnderlined,
  MdFormatListBulleted,
  MdFormatListNumbered,
  MdFormatStrikethrough,
  MdFormatClear,
} from 'react-icons/md';
import './SimpleRichTextEditor.css';

interface SimpleRichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

const EMPTY_HTML = '';

const isEffectivelyEmpty = (html: string) => {
  const stripped = html.replace(/<[^>]*>/g, '').trim();
  return !stripped;
};

const SimpleRichTextEditor = ({ value, onChange, placeholder }: SimpleRichTextEditorProps) => {
  const editorRef = useRef<HTMLDivElement>(null);
  const isTypingRef = useRef(false);

  useEffect(() => {
    const el = editorRef.current;
    if (!el || isTypingRef.current) return;
    if (document.activeElement === el) return;

    const normalized = isEffectivelyEmpty(value) ? EMPTY_HTML : value;
    if (el.innerHTML !== normalized) {
      el.innerHTML = normalized;
    }
  }, [value]);

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (value && !isEffectivelyEmpty(value)) {
      el.innerHTML = value;
    }
  }, []);

  const emitChange = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    isTypingRef.current = true;
    const html = isEffectivelyEmpty(el.innerHTML) ? EMPTY_HTML : el.innerHTML;
    onChange(html);
    requestAnimationFrame(() => {
      isTypingRef.current = false;
    });
  }, [onChange]);

  const exec = useCallback(
    (command: string, val?: string) => {
      const el = editorRef.current;
      if (!el) return;
      el.focus();
      document.execCommand(command, false, val);
      emitChange();
    },
    [emitChange],
  );

  const handleInput = () => {
    emitChange();
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const text = e.clipboardData.getData('text/plain');
    document.execCommand('insertText', false, text);
    emitChange();
  };

  const preventToolbarBlur = (e: React.MouseEvent) => {
    e.preventDefault();
  };

  return (
    <div className="simple-rte">
      <div className="simple-rte-toolbar">
        <button type="button" onMouseDown={preventToolbarBlur} onClick={() => exec('bold')} title="Bold">
          <MdFormatBold />
        </button>
        <button type="button" onMouseDown={preventToolbarBlur} onClick={() => exec('italic')} title="Italic">
          <MdFormatItalic />
        </button>
        <button type="button" onMouseDown={preventToolbarBlur} onClick={() => exec('underline')} title="Underline">
          <MdFormatUnderlined />
        </button>
        <button type="button" onMouseDown={preventToolbarBlur} onClick={() => exec('strikeThrough')} title="Strikethrough">
          <MdFormatStrikethrough />
        </button>
        <span className="simple-rte-toolbar-divider" />
        <button
          type="button"
          onMouseDown={preventToolbarBlur}
          onClick={() => exec('insertUnorderedList')}
          title="Bullet list"
        >
          <MdFormatListBulleted />
        </button>
        <button
          type="button"
          onMouseDown={preventToolbarBlur}
          onClick={() => exec('insertOrderedList')}
          title="Numbered list"
        >
          <MdFormatListNumbered />
        </button>
        <span className="simple-rte-toolbar-divider" />
        <button type="button" onMouseDown={preventToolbarBlur} onClick={() => exec('removeFormat')} title="Clear formatting">
          <MdFormatClear />
        </button>
      </div>
      <div
        ref={editorRef}
        className="simple-rte-editor"
        contentEditable
        suppressContentEditableWarning
        data-placeholder={placeholder}
        onInput={handleInput}
        onPaste={handlePaste}
        role="textbox"
        aria-multiline="true"
      />
    </div>
  );
};

export default SimpleRichTextEditor;
