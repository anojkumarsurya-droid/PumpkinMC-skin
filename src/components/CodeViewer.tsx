import { useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import type { FileLanguage, GeneratedFile } from '../types/plugin';

interface CodeViewerProps {
  file: GeneratedFile;
}

type TokenKind = 'plain' | 'comment' | 'string' | 'keyword' | 'type' | 'number' | 'macro' | 'section';

interface Token {
  kind: TokenKind;
  text: string;
}

const RUST_KEYWORDS = new Set([
  'use', 'mod', 'pub', 'fn', 'let', 'mut', 'struct', 'enum', 'impl', 'for', 'in',
  'if', 'else', 'match', 'return', 'async', 'await', 'const', 'where', 'crate', 'self',
  'Self', 'true', 'false', 'as', 'ref', 'move', 'loop', 'while', 'break', 'continue',
]);

function tokenizeLine(line: string, lang: FileLanguage): Token[] {
  const trimmed = line.trimStart();

  if (lang === 'text') {
    if (trimmed.startsWith('#')) {
      return [{ kind: 'comment', text: line }];
    }
    return [{ kind: 'plain', text: line }];
  }

  if (lang === 'yaml') {
    if (trimmed.startsWith('#')) {
      return [{ kind: 'comment', text: line }];
    }
    const keyMatch = line.match(/^(\s*-?\s*)([A-Za-z0-9_.-]+)(:)(.*)$/);
    if (keyMatch) {
      return [
        { kind: 'plain', text: keyMatch[1] },
        { kind: 'keyword', text: keyMatch[2] },
        { kind: 'plain', text: keyMatch[3] },
        { kind: 'plain', text: keyMatch[4] },
      ];
    }
    return [{ kind: 'plain', text: line }];
  }

  if ((lang === 'rust' && trimmed.startsWith('//')) || (lang === 'toml' && trimmed.startsWith('#'))) {
    return [{ kind: 'comment', text: line }];
  }

  if (lang === 'toml' && trimmed.startsWith('[') && trimmed.endsWith(']')) {
    return [{ kind: 'section', text: line }];
  }

  if (lang === 'markdown') {
    if (trimmed.startsWith('#')) {
      return [{ kind: 'keyword', text: line }];
    }
    if (trimmed.startsWith('```')) {
      return [{ kind: 'comment', text: line }];
    }
    return [{ kind: 'plain', text: line }];
  }

  const tokens: Token[] = [];
  const regex = /("(?:\\.|[^"\\])*")|(\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_][A-Za-z0-9_]*!?(?=\b|\(|::|\s|,))|(\/\/.*$)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ kind: 'plain', text: line.slice(lastIndex, match.index) });
    }

    const full = match[0];
    if (match[4]) {
      tokens.push({ kind: 'comment', text: full });
    } else if (match[1]) {
      tokens.push({ kind: 'string', text: full });
    } else if (match[2]) {
      tokens.push({ kind: 'number', text: full });
    } else if (match[3]) {
      if (lang === 'rust' && full.endsWith('!')) {
        tokens.push({ kind: 'macro', text: full });
      } else if (lang === 'rust' && RUST_KEYWORDS.has(full)) {
        tokens.push({ kind: 'keyword', text: full });
      } else if (lang === 'rust' && /^[A-Z][A-Za-z0-9_]*$/.test(full)) {
        tokens.push({ kind: 'type', text: full });
      } else if (lang === 'toml' && (full === 'true' || full === 'false')) {
        tokens.push({ kind: 'keyword', text: full });
      } else {
        tokens.push({ kind: 'plain', text: full });
      }
    }

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < line.length) {
    tokens.push({ kind: 'plain', text: line.slice(lastIndex) });
  }

  return tokens;
}

const TOKEN_CLASSES: Record<TokenKind, string> = {
  plain: 'text-[#dce2ec]',
  comment: 'text-[#636e82] italic',
  string: 'text-[#a3be8c]',
  keyword: 'text-[#e66c2c]',
  type: 'text-[#7ab3f0]',
  number: 'text-[#d9a760]',
  macro: 'text-[#d291e4]',
  section: 'text-[#e66c2c] font-medium',
};

export function CodeViewer({ file }: CodeViewerProps) {
  const [copied, setCopied] = useState(false);

  const lines = useMemo(() => {
    return file.content.split('\n').map((raw) => tokenizeLine(raw, file.language));
  }, [file.content, file.language]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(file.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored if blocked in headless sandbox
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#111419] border border-[#262b34] rounded-xl overflow-hidden">
      <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[#262b34] bg-[#14171c]">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 text-sm font-medium text-[#eef1f5]">
            <span className="font-mono truncate">{file.path}</span>
            <span className="text-[#4a5261]" aria-hidden="true">·</span>
            <span className="text-xs text-[#939cad] whitespace-nowrap shrink-0 tabular-nums">
              {lines.length} lines
            </span>
          </div>
          <p className="text-xs text-[#939cad] mt-0.5 truncate">{file.summary}</p>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#2f3642] bg-[#1b1f26] text-[#eef1f5] hover:bg-[#232933] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-[#22c55e]" /> : <Copy className="w-3.5 h-3.5 text-[#939cad]" />}
          <span>{copied ? 'Copied' : 'Copy file'}</span>
        </button>
      </div>

      <div className="overflow-auto flex-1 p-4 font-mono text-[13px] leading-[1.6]">
        <table className="w-full border-collapse">
          <tbody>
            {lines.map((tokens, index) => (
              <tr key={index} className="hover:bg-[#191d24]">
                <td className="select-none pr-4 text-right text-[#4f5869] align-top w-10 tabular-nums">
                  {index + 1}
                </td>
                <td className="whitespace-pre align-top">
                  {tokens.length === 0 ? ' ' : tokens.map((tok, tIdx) => (
                    <span key={tIdx} className={TOKEN_CLASSES[tok.kind]}>
                      {tok.text}
                    </span>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
