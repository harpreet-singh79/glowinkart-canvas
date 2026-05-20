"use client";

import { useEffect, useRef } from "react";

type Props = {
  value: string;
  onChange: (value: string) => void;
};

const TOOLBAR = [
  { label: "H2", command: "formatBlock", value: "h2" },
  { label: "H3", command: "formatBlock", value: "h3" },
  { label: "P", command: "formatBlock", value: "p" },
  { label: "Bold", command: "bold" },
  { label: "Italic", command: "italic" },
  { label: "Underline", command: "underline" },
  { label: "UL", command: "insertUnorderedList" },
  { label: "OL", command: "insertOrderedList" },
] as const;

export function RichTextEditor({ value, onChange }: Props) {
  const editorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!editorRef.current) return;
    if (editorRef.current.innerHTML !== value) {
      editorRef.current.innerHTML = value;
    }
  }, [value]);

  const handleCommand = (command: string, commandValue?: string) => {
    if (!editorRef.current) return;
    editorRef.current.focus();
    if (command === "createLink") {
      const url = window.prompt("Enter URL");
      if (url) {
        document.execCommand("createLink", false, url);
      }
      return;
    }
    document.execCommand(command, false, commandValue);
    onChange(editorRef.current.innerHTML);
  };

  return (
    <div className="rounded-md border border-zinc-300 bg-black/20 p-3">
      <div className="flex flex-wrap gap-2">
        {TOOLBAR.map((item) => (
          <button
            key={item.label}
            type="button"
            className="rounded-md border border-zinc-300 px-2 py-1 text-xs"
            onClick={() => handleCommand(item.command, "value" in item ? item.value : undefined)}
          >
            {item.label}
          </button>
        ))}
        <button
          type="button"
          className="rounded-md border border-zinc-300 px-2 py-1 text-xs"
          onClick={() => handleCommand("createLink")}
        >
          Link
        </button>
      </div>
      <div
        ref={editorRef}
        className="mt-3 min-h-[240px] rounded-md border border-zinc-300 bg-transparent px-3 py-2 text-sm text-zinc-100 outline-none"
        contentEditable
        onInput={(event) => onChange((event.target as HTMLDivElement).innerHTML)}
        suppressContentEditableWarning
      />
    </div>
  );
}
