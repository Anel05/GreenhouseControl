import type { ReactNode } from "react";

// Простой и безопасный рендерер Markdown для ответов AI-помощника.
// Поддерживает заголовки (#), **жирный**, *курсив*, `код`, списки (-, *, 1.),
// разделитель (---) и абзацы. HTML из ответа не вставляется — только React-элементы.

type Block =
  | { type: "heading"; level: number; text: string }
  | { type: "ul" | "ol"; items: string[] }
  | { type: "hr" }
  | { type: "p"; text: string };

const BULLET = /^\s*[-*+•]\s+(.*)$/;
const NUMBERED = /^\s*\d+[.)]\s+(.*)$/;
const HEADING = /^\s*(#{1,6})\s+(.*?)\s*#*\s*$/;
const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/;

function parseBlocks(source: string): Block[] {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let paragraph: string[] = [];

  const flushParagraph = () => {
    if (paragraph.length) {
      blocks.push({ type: "p", text: paragraph.join("\n") });
      paragraph = [];
    }
  };

  for (const line of lines) {
    if (!line.trim()) {
      flushParagraph();
      continue;
    }

    const heading = line.match(HEADING);
    if (heading) {
      flushParagraph();
      blocks.push({ type: "heading", level: heading[1].length, text: heading[2] });
      continue;
    }

    if (RULE.test(line)) {
      flushParagraph();
      blocks.push({ type: "hr" });
      continue;
    }

    const bullet = line.match(BULLET);
    const numbered = line.match(NUMBERED);
    if (bullet || numbered) {
      flushParagraph();
      const type = bullet ? "ul" : "ol";
      const text = (bullet ?? numbered)![1];
      const last = blocks[blocks.length - 1];
      if (last && last.type === type) last.items.push(text);
      else blocks.push({ type, items: [text] });
      continue;
    }

    // Строка с отступом сразу после пункта списка — продолжение этого пункта.
    const last = blocks[blocks.length - 1];
    if (!paragraph.length && /^\s+/.test(line) && last && (last.type === "ul" || last.type === "ol")) {
      last.items[last.items.length - 1] += "\n" + line.trim();
      continue;
    }

    paragraph.push(line);
  }

  flushParagraph();
  return blocks;
}

// Жирный, курсив и код внутри строки. Подчёркивания не трогаем, чтобы не ломать имена вроде correct_index.
function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /(\*\*)(.+?)\1|`([^`]+)`|(\*)([^*\s](?:.*?[^*\s])?)\4/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let index = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const key = `${keyPrefix}-${index++}`;
    if (match[2] !== undefined) nodes.push(<strong key={key}>{renderInline(match[2], key)}</strong>);
    else if (match[3] !== undefined) nodes.push(<code key={key}>{match[3]}</code>);
    else nodes.push(<em key={key}>{renderInline(match[5], key)}</em>);
    last = pattern.lastIndex;
  }

  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

// Переносы строк внутри абзаца или пункта.
function renderLines(text: string, keyPrefix: string): ReactNode[] {
  return text.split("\n").flatMap((line, i) =>
    i === 0 ? renderInline(line, `${keyPrefix}-${i}`) : [<br key={`${keyPrefix}-br${i}`} />, ...renderInline(line, `${keyPrefix}-${i}`)]
  );
}

export default function MarkdownText({ text }: { text: string }) {
  const blocks = parseBlocks(text);

  return (
    <div className="ai-md">
      {blocks.map((block, i) => {
        const key = `b${i}`;
        switch (block.type) {
          case "heading": {
            const level = block.level <= 2 ? 3 : block.level === 3 ? 4 : 5;
            const Tag = `h${level}` as "h3" | "h4" | "h5" | "h6";
            return <Tag key={key}>{renderInline(block.text, key)}</Tag>;
          }
          case "hr":
            return <hr key={key} />;
          case "ul":
          case "ol": {
            const List = block.type;
            return (
              <List key={key}>
                {block.items.map((item, j) => (
                  <li key={`${key}-${j}`}>{renderLines(item, `${key}-${j}`)}</li>
                ))}
              </List>
            );
          }
          default:
            return <p key={key}>{renderLines(block.text, key)}</p>;
        }
      })}
    </div>
  );
}
