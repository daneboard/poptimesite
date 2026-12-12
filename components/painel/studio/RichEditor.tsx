'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Highlight from '@tiptap/extension-highlight';
import { Placeholder } from '@tiptap/extensions';
import { cleanRich, richToText, textToRich, type RichNode } from '@/lib/rich';

/**
 * Editor de texto rico do Studio (Tiptap). Digitar "- " vira lista com marcadores,
 * "1. " lista numerada e "## " intertítulo; colar texto formatado mantém negrito, listas
 * e links. Guarda o JSON (subconjunto de lib/rich.ts) e o texto puro ao lado.
 */
export function RichEditor({ label, rich, text, onChange, placeholder, minRows = 4 }: {
  label: string; rich?: unknown; text: string;
  onChange: (rich: RichNode | null, text: string) => void;
  placeholder?: string; minRows?: number;
}) {
  const sent = useRef<string>('');
  const initial = (cleanRich(rich) || textToRich(text)) as object;
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        code: false, codeBlock: false, blockquote: false, horizontalRule: false,
        link: { openOnClick: false, autolink: true, defaultProtocol: 'https', protocols: ['http', 'https'] },
      }),
      Highlight,
      Placeholder.configure({ placeholder: placeholder || 'Escreva aqui. Comece a linha com “- ” para uma lista.' }),
    ],
    content: initial,
    editorProps: { attributes: { class: 'rte-doc', 'aria-label': label } },
    onUpdate: ({ editor: e }) => {
      const doc = cleanRich(e.getJSON());
      sent.current = JSON.stringify(doc);
      onChange(doc, richToText(doc));
    },
  });

  // o bloco mudou por fora (mover, desfazer, trocar de conteúdo): recarrega o editor
  useEffect(() => {
    if (!editor) return;
    const doc = cleanRich(rich) || (text ? cleanRich(textToRich(text)) : null);
    const key = JSON.stringify(doc);
    if (key === sent.current) return;
    if (key === JSON.stringify(cleanRich(editor.getJSON()))) { sent.current = key; return; }
    sent.current = key;
    editor.commands.setContent((doc || { type: 'doc', content: [{ type: 'paragraph' }] }) as object, { emitUpdate: false });
  }, [editor, rich, text]);

  return (
    <div className="fl">
      <span className="lbl">{label}</span>
      <div className="rte" style={{ ['--rte-min' as string]: `${minRows * 24 + 24}px` }}>
        {editor && <Toolbar editor={editor} />}
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}

const I = ({ children }: { children: ReactNode }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);

function Toolbar({ editor }: { editor: Editor }) {
  const st = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive('bold'), italic: e.isActive('italic'), underline: e.isActive('underline'), strike: e.isActive('strike'),
      highlight: e.isActive('highlight'), link: e.isActive('link'), h2: e.isActive('heading', { level: 2 }), h3: e.isActive('heading', { level: 3 }),
      ul: e.isActive('bulletList'), ol: e.isActive('orderedList'),
    }),
  });
  const [linking, setLinking] = useState<string | null>(null);
  const c = () => editor.chain().focus();
  const btn = (on: boolean, title: string, run: () => void, icon: ReactNode) => (
    <button type="button" className={'rte-b' + (on ? ' on' : '')} title={title} aria-label={title} aria-pressed={on}
      onMouseDown={(e) => e.preventDefault()} onClick={run}>{icon}</button>
  );
  const applyLink = () => {
    const v = (linking || '').trim();
    if (!v) c().extendMarkRange('link').unsetLink().run();
    else c().extendMarkRange('link').setLink({ href: /^(https?:\/\/|\/)/i.test(v) ? v : 'https://' + v }).run();
    setLinking(null);
  };

  return (
    <div className="rte-bar" role="toolbar" aria-label="Formatação do texto">
      {btn(st.bold, 'Negrito (Ctrl+B)', () => c().toggleBold().run(), <I><path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z" strokeWidth="2.6" /></I>)}
      {btn(st.italic, 'Itálico (Ctrl+I)', () => c().toggleItalic().run(), <I><path d="M14 5h-4M14 19h-4M14 5l-4 14" transform="translate(1 0)" /></I>)}
      {btn(st.underline, 'Sublinhado (Ctrl+U)', () => c().toggleUnderline().run(), <I><path d="M7 4v7a5 5 0 0 0 10 0V4M5 20h14" /></I>)}
      {btn(st.strike, 'Tachado', () => c().toggleStrike().run(), <I><path d="M16 6.5C15.3 5 13.8 4 12 4c-2.5 0-4 1.4-4 3.2 0 1.3.8 2.2 2.4 2.8M4 12h16M8.3 17.2C9 18.8 10.4 20 12.4 20c2.6 0 4.1-1.5 4.1-3.4 0-.8-.2-1.4-.7-2" /></I>)}
      {btn(st.highlight, 'Marca-texto', () => c().toggleHighlight().run(), <I><path d="M9 11l-5 5v4h4l5-5M9 11l6-6 4 4-6 6M9 11l4 4" /></I>)}
      <i className="rte-sep" />
      {btn(st.h2, 'Intertítulo', () => c().toggleHeading({ level: 2 }).run(), <b className="rte-t">T</b>)}
      {btn(st.h3, 'Intertítulo menor', () => c().toggleHeading({ level: 3 }).run(), <b className="rte-t sm">T</b>)}
      {btn(st.ul, 'Lista com marcadores', () => c().toggleBulletList().run(), <I><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1" fill="currentColor" /><circle cx="4.5" cy="12" r="1" fill="currentColor" /><circle cx="4.5" cy="18" r="1" fill="currentColor" /></I>)}
      {btn(st.ol, 'Lista numerada', () => c().toggleOrderedList().run(), <I><path d="M10 6h10M10 12h10M10 18h10M4 4.5h1.5V9M4 9h3M4 14.5c.4-.6 1-1 1.7-1 .9 0 1.5.6 1.5 1.3 0 1.4-3.2 2.2-3.2 4.2h3.2" strokeWidth="1.8" /></I>)}
      <i className="rte-sep" />
      {btn(st.link, 'Link', () => setLinking(editor.getAttributes('link').href || ''), <I><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></I>)}
      {btn(false, 'Limpar formatação', () => c().unsetAllMarks().clearNodes().run(), <I><path d="M5 5h11M10 5l-3 14M14 14l6 6M20 14l-6 6" /></I>)}
      {linking !== null && (
        <div className="rte-link">
          <input className="in" autoFocus value={linking} placeholder="https://…" onChange={(e) => setLinking(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyLink(); } if (e.key === 'Escape') setLinking(null); }} />
          <button type="button" className="chip on" onClick={applyLink}>{linking.trim() ? 'Aplicar' : 'Remover link'}</button>
          <button type="button" className="chip" onClick={() => setLinking(null)}>Cancelar</button>
        </div>
      )}
    </div>
  );
}
