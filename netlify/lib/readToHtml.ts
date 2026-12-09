// The ICP read as email HTML. The read is Markdown in a known shape (## and
// ### headings, bullets, bold, one blockquote per first message, paragraphs),
// so a small converter does, with every piece escaped first. Inline styles,
// because most mail clients drop <style>.

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const inline = (text: string) =>
  escapeHtml(text).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

const P = 'margin:0 0 16px;font-size:16px;line-height:1.6;color:#1a1a1a';

export const readToHtml = (markdown: string) => {
  const out: string[] = [];
  let list: string[] = [];
  let quote: string[] = [];
  let para: string[] = [];

  const flush = () => {
    if (para.length) out.push(`<p style="${P}">${inline(para.join(' '))}</p>`);
    if (list.length) {
      out.push(
        `<ul style="margin:0 0 16px;padding-left:20px">${list
          .map((item) => `<li style="${P};margin-bottom:8px">${inline(item)}</li>`)
          .join('')}</ul>`
      );
    }
    if (quote.length) {
      out.push(
        `<blockquote style="margin:0 0 20px;padding:12px 16px;border-left:3px solid #2f54d8;background:#f4f5f8"><p style="${P};margin:0">${inline(quote.join(' '))}</p></blockquote>`
      );
    }
    para = [];
    list = [];
    quote = [];
  };

  for (const raw of markdown.split('\n')) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    const heading = /^(#{2,3})\s+(.*)$/.exec(line);
    if (heading) {
      flush();
      const size = heading[1].length === 2 ? 22 : 18;
      out.push(
        `<h${heading[1].length} style="margin:28px 0 12px;font-size:${size}px;line-height:1.3;color:#1a1a1a">${inline(heading[2])}</h${heading[1].length}>`
      );
    } else if (/^[-*]\s+/.test(line)) {
      if (para.length || quote.length) flush();
      list.push(line.replace(/^[-*]\s+/, ''));
    } else if (line.startsWith('>')) {
      if (para.length || list.length) flush();
      quote.push(line.replace(/^>\s?/, ''));
    } else {
      if (list.length || quote.length) flush();
      para.push(line);
    }
  }
  flush();
  return out.join('\n');
};

export { escapeHtml };
