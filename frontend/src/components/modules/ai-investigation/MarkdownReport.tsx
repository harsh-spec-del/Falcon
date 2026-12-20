import type { ReactNode } from 'react';

/**
 * Lightweight, XSS-safe renderer for Team B's deterministic
 * `report_markdown` output. It never uses `dangerouslySetInnerHTML`:
 * Markdown is parsed into React elements and every value is rendered as text.
 *
 * Supported syntax (the subset emitted by Team B's reporter):
 *   # / ## / ### headings, `- ` bullets with `  - ` nested bullets,
 *   numbered lists, paragraphs, **bold**, *italic*, and `inline code`.
 */

type ListItem = { text: string; children: string[] };

type ReportBlock =
  | { type: 'heading'; level: 1 | 2 | 3; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'list'; ordered: boolean; items: ListItem[] };

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /`([^`]+)`|\*\*([^*]+)\*\*|\*([^*]+)\*/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null = null;
  let index = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const key = `${keyPrefix}-${index}`;
    index += 1;

    if (match[1] !== undefined) {
      nodes.push(
        <code
          key={key}
          className="font-mono-tabular rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5 text-[11.5px] font-semibold text-[#0F172A] break-words"
        >
          {match[1]}
        </code>,
      );
    } else if (match[2] !== undefined) {
      nodes.push(
        <strong key={key} className="font-bold text-[#0D121F]">
          {renderInline(match[2], key)}
        </strong>,
      );
    } else if (match[3] !== undefined) {
      nodes.push(
        <em key={key} className="italic text-[#475569]">
          {renderInline(match[3], key)}
        </em>,
      );
    }

    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

function parseMarkdown(markdown: string): ReportBlock[] {
  const lines = markdown.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const blocks: ReportBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i += 1;
      continue;
    }

    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    if (heading) {
      blocks.push({
        type: 'heading',
        level: heading[1].length as 1 | 2 | 3,
        text: heading[2].trim(),
      });
      i += 1;
      continue;
    }

    if (/^-\s+/.test(line)) {
      const items: ListItem[] = [];
      while (i < lines.length) {
        const current = lines[i];
        const topBullet = /^-\s+(.*)$/.exec(current);
        const nestedBullet = /^\s{2,}-\s+(.*)$/.exec(current);
        if (topBullet) {
          items.push({ text: topBullet[1], children: [] });
          i += 1;
        } else if (nestedBullet && items.length > 0) {
          items[items.length - 1].children.push(nestedBullet[1]);
          i += 1;
        } else {
          break;
        }
      }
      blocks.push({ type: 'list', ordered: false, items });
      continue;
    }

    if (/^\d+\.\s+/.test(line)) {
      const items: ListItem[] = [];
      while (i < lines.length) {
        const current = lines[i];
        const topNumbered = /^\d+\.\s+(.*)$/.exec(current);
        const nestedBullet = /^\s{2,}-\s+(.*)$/.exec(current);
        if (topNumbered) {
          items.push({ text: topNumbered[1], children: [] });
          i += 1;
        } else if (nestedBullet && items.length > 0) {
          items[items.length - 1].children.push(nestedBullet[1]);
          i += 1;
        } else {
          break;
        }
      }
      blocks.push({ type: 'list', ordered: true, items });
      continue;
    }

    // Paragraph: collect consecutive plain lines until a blank line or block start.
    const paragraphLines: string[] = [line.trim()];
    i += 1;
    while (i < lines.length) {
      const current = lines[i];
      if (
        !current.trim() ||
        /^(#{1,3})\s+/.test(current) ||
        /^-\s+/.test(current) ||
        /^\d+\.\s+/.test(current)
      ) {
        break;
      }
      paragraphLines.push(current.trim());
      i += 1;
    }
    blocks.push({ type: 'paragraph', text: paragraphLines.join(' ') });
  }

  return blocks;
}

function renderList(items: ListItem[], ordered: boolean, keyPrefix: string): ReactNode {
  const ListTag = ordered ? 'ol' : 'ul';
  return (
    <ListTag
      key={keyPrefix}
      className={
        ordered
          ? 'mt-3 space-y-2 pl-6 text-[12.5px] leading-relaxed text-[#334155] marker:font-mono-tabular marker:text-[11px] marker:font-bold marker:text-[#0038FF] list-decimal'
          : 'mt-2 space-y-1.5 pl-5 text-[12.5px] leading-relaxed text-[#334155] marker:text-[#94A3B8] list-disc'
      }
    >
      {items.map((item, itemIndex) => {
        const itemKey = `${keyPrefix}-item-${itemIndex}`;
        return (
          <li key={itemKey} className="break-words pl-0.5">
            <span>{renderInline(item.text, itemKey)}</span>
            {item.children.length > 0 && (
              <ul className="mt-1.5 list-[circle] space-y-1 pl-5 marker:text-[#94A3B8]">
                {item.children.map((child, childIndex) => (
                  <li key={`${itemKey}-child-${childIndex}`} className="break-words">
                    {renderInline(child, `${itemKey}-child-${childIndex}`)}
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ListTag>
  );
}

export function MarkdownReport({ markdown }: { markdown: string }) {
  const blocks = parseMarkdown(markdown);

  return (
    <div className="min-w-0 text-[#334155]" data-testid="report-markdown">
      {blocks.map((block, blockIndex) => {
        const key = `md-block-${blockIndex}`;
        if (block.type === 'heading') {
          if (block.level === 1) {
            return (
              <h2
                key={key}
                className="font-display border-b border-[#E2E8F0] pb-3 text-lg font-extrabold leading-snug tracking-tight text-[#0D121F] sm:text-xl"
              >
                {renderInline(block.text, key)}
              </h2>
            );
          }
          if (block.level === 2) {
            return (
              <h3
                key={key}
                className="font-display mt-7 border-b border-[#EEF2F7] pb-2 text-[15px] font-bold leading-snug text-[#0D121F]"
              >
                {renderInline(block.text, key)}
              </h3>
            );
          }
          return (
            <h4
              key={key}
              className="font-display mt-5 text-[13px] font-bold leading-snug text-[#0D121F]"
            >
              {renderInline(block.text, key)}
            </h4>
          );
        }

        if (block.type === 'paragraph') {
          return (
            <p key={key} className="mt-2.5 break-words text-[12.5px] leading-relaxed text-[#334155]">
              {renderInline(block.text, key)}
            </p>
          );
        }

        return renderList(block.items, block.ordered, key);
      })}
    </div>
  );
}
