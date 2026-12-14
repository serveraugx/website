'use client';

import { useRef, useState } from 'react';
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Link from '@tiptap/extension-link';
import Image from '@tiptap/extension-image';
import {
  Bold,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Pilcrow,
  Quote,
  Redo2,
  Undo2,
  Unlink,
} from 'lucide-react';
import { cn } from '@/utils/helpers';
import { MediaLibraryDialog, markDirty } from './MediaLibrary';

function ToolButton({
  onClick,
  active,
  label,
  children,
  disabled,
}: {
  onClick: () => void;
  active?: boolean;
  label: string;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault()} // keep the editor selection
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={cn('p-1.5 text-neutral-700 hover:bg-neutral-200 disabled:opacity-30', active && 'bg-neutral-200 text-brand-dark')}
    >
      {children}
    </button>
  );
}

function Toolbar({ editor, onImage }: { editor: Editor; onImage: () => void }) {
  const setLink = () => {
    const previous = editor.getAttributes('link').href as string | undefined;
    const url = window.prompt('Link address (https://…, /about/vision, mailto:…)', previous ?? 'https://');
    if (url === null) return;
    if (url.trim() === '') editor.chain().focus().extendMarkRange('link').unsetLink().run();
    else editor.chain().focus().extendMarkRange('link').setLink({ href: url.trim() }).run();
  };
  const c = () => editor.chain().focus();

  return (
    <div className="flex flex-wrap items-center gap-0.5 border-b border-neutral-200 bg-neutral-50 p-1">
      <ToolButton label="Paragraph" active={editor.isActive('paragraph')} onClick={() => c().setParagraph().run()}>
        <Pilcrow className="h-4 w-4" />
      </ToolButton>
      <ToolButton label="Heading" active={editor.isActive('heading', { level: 2 })} onClick={() => c().toggleHeading({ level: 2 }).run()}>
        <Heading2 className="h-4 w-4" />
      </ToolButton>
      <ToolButton label="Subheading" active={editor.isActive('heading', { level: 3 })} onClick={() => c().toggleHeading({ level: 3 }).run()}>
        <Heading3 className="h-4 w-4" />
      </ToolButton>
      <span className="mx-1 h-5 w-px bg-neutral-300" />
      <ToolButton label="Bold" active={editor.isActive('bold')} onClick={() => c().toggleBold().run()}>
        <Bold className="h-4 w-4" />
      </ToolButton>
      <ToolButton label="Italic" active={editor.isActive('italic')} onClick={() => c().toggleItalic().run()}>
        <Italic className="h-4 w-4" />
      </ToolButton>
      <ToolButton label="Link" active={editor.isActive('link')} onClick={setLink}>
        <Link2 className="h-4 w-4" />
      </ToolButton>
      <ToolButton label="Remove link" disabled={!editor.isActive('link')} onClick={() => c().unsetLink().run()}>
        <Unlink className="h-4 w-4" />
      </ToolButton>
      <span className="mx-1 h-5 w-px bg-neutral-300" />
      <ToolButton label="Bullet list" active={editor.isActive('bulletList')} onClick={() => c().toggleBulletList().run()}>
        <List className="h-4 w-4" />
      </ToolButton>
      <ToolButton label="Numbered list" active={editor.isActive('orderedList')} onClick={() => c().toggleOrderedList().run()}>
        <ListOrdered className="h-4 w-4" />
      </ToolButton>
      <ToolButton label="Quote" active={editor.isActive('blockquote')} onClick={() => c().toggleBlockquote().run()}>
        <Quote className="h-4 w-4" />
      </ToolButton>
      <ToolButton label="Divider" onClick={() => c().setHorizontalRule().run()}>
        <Minus className="h-4 w-4" />
      </ToolButton>
      <ToolButton label="Insert image" onClick={onImage}>
        <ImagePlus className="h-4 w-4" />
      </ToolButton>
      <span className="mx-1 h-5 w-px bg-neutral-300" />
      <ToolButton label="Undo" disabled={!editor.can().undo()} onClick={() => c().undo().run()}>
        <Undo2 className="h-4 w-4" />
      </ToolButton>
      <ToolButton label="Redo" disabled={!editor.can().redo()} onClick={() => c().redo().run()}>
        <Redo2 className="h-4 w-4" />
      </ToolButton>
    </div>
  );
}

/**
 * WYSIWYG editor. With `name`, its HTML is submitted through a hidden input (cleaned again
 * on the server); with `onChange`, it can be used inside other editors (block editor).
 */
export default function RichTextEditor({
  name,
  defaultValue,
  onChange,
  minHeight = 220,
}: {
  name?: string;
  defaultValue?: string | null;
  onChange?: (html: string) => void;
  minHeight?: number;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [html, setHtml] = useState(defaultValue ?? '');
  const [pickImage, setPickImage] = useState(false);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3, 4] }, code: false, codeBlock: false }),
      Link.configure({ openOnClick: false, autolink: true, HTMLAttributes: { rel: null, target: null } }),
      Image,
    ],
    content: defaultValue ?? '',
    editorProps: {
      attributes: { class: 'prose-site max-w-none px-4 py-3 focus:outline-none text-sm', style: `min-height:${minHeight}px` },
    },
    onUpdate: ({ editor }) => {
      const value = editor.isEmpty ? '' : editor.getHTML();
      setHtml(value);
      onChange?.(value);
      if (name) requestAnimationFrame(() => markDirty(inputRef.current));
    },
  });

  return (
    <div className="border border-neutral-300 bg-white focus-within:border-brand">
      {name && <input ref={inputRef} type="hidden" name={name} value={html} />}
      {editor ? <Toolbar editor={editor} onImage={() => setPickImage(true)} /> : <div className="h-9 border-b bg-neutral-50" />}
      <EditorContent editor={editor} />
      <MediaLibraryDialog
        open={pickImage}
        kind="image"
        onClose={() => setPickImage(false)}
        onSelect={(item) => {
          editor?.chain().focus().setImage({ src: item.path, alt: item.altEn ?? '' }).run();
          setPickImage(false);
        }}
      />
    </div>
  );
}
