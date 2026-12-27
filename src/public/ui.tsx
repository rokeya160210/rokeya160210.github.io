import { useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, Building2, Check, Clock, Download, ExternalLink, Eye, EyeOff, FileText, Mail, MapPin, Menu, Pencil, Phone, Plus, Search, Trash2, X, type LucideIcon } from 'lucide-react';

const icons: Record<string, LucideIcon> = {
  menu: Menu, close: X, download: Download, mail: Mail, phone: Phone, pin: MapPin, clock: Clock, building: Building2, external: ExternalLink,
  search: Search, up: ArrowUp, down: ArrowDown, edit: Pencil, trash: Trash2, eye: Eye, eyeOff: EyeOff, plus: Plus, check: Check, file: FileText,
};

export function Icon({ name, className = 'size-5' }: { name: string; className?: string }) {
  const Glyph = icons[name];
  return <Glyph className={`shrink-0 ${className}`} strokeWidth={1.8} aria-hidden="true" />;
}

/** Plain text with blank lines between paragraphs and "- " for bullets. Never renders HTML. */
export function RichText({ text, className = '' }: { text: string | null; className?: string }) {
  if (!text?.trim()) return null;
  return (
    <div className={`space-y-3 ${className}`}>
      {text.trim().split(/\n\s*\n/).map((block, i) => {
        const parts: ReactNode[] = [];
        let bullets: string[] = [];
        let lines: string[] = [];
        const flush = () => {
          if (lines.length) parts.push(<p key={parts.length} className="whitespace-pre-line">{lines.join('\n')}</p>);
          if (bullets.length) parts.push(
            <ul key={parts.length} className="list-disc space-y-1 pl-5 marker:text-gold-500">{bullets.map((b, j) => <li key={j}>{b}</li>)}</ul>);
          lines = []; bullets = [];
        };
        for (const line of block.split('\n')) {
          const bullet = line.match(/^\s*[-•]\s+(.*)/);
          if (bullet) { if (lines.length) flush(); bullets.push(bullet[1]); }
          else { if (bullets.length) flush(); lines.push(line); }
        }
        flush();
        return <div key={i} className="space-y-2">{parts}</div>;
      })}
    </div>
  );
}

export function CopyButton({ text }: { text: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  return (
    <button type="button" className="btn btn-secondary mt-3" onClick={() => {
      navigator.clipboard.writeText(text).then(() => setState('copied'), () => setState('failed'));
      setTimeout(() => setState('idle'), 2500);
    }}>
      <span aria-live="polite">{state === 'copied' ? 'Copied' : state === 'failed' ? 'Select the text to copy it' : 'Copy citation'}</span>
    </button>
  );
}

export function Ext({ href, children, className = 'link' }: { href: string; children: ReactNode; className?: string }) {
  return <a href={href} className={className} target="_blank" rel="noopener noreferrer">{children}<span className="sr-only"> (opens in a new tab)</span></a>;
}
