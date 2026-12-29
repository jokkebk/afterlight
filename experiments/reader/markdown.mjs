// Deliberately small Markdown subset. Raw HTML is always text; no remote media.
export const escapeHTML = s => s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function safeLink(url) {
  return /^(https?:\/\/|mailto:|#)/i.test(url) && !/[\u0000-\u0020]/.test(url) ? url : null;
}
function inline(s) {
  const token = /(`[^`]+`|!?\[[^\]]+\]\([^\s)]+\)|\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let out = '', end = 0;
  for (const m of s.matchAll(token)) {
    out += escapeHTML(s.slice(end, m.index)); const t = m[0];
    if (t.startsWith('`')) out += `<code>${escapeHTML(t.slice(1,-1))}</code>`;
    else if (t.startsWith('**')) out += `<strong>${escapeHTML(t.slice(2,-2))}</strong>`;
    else if (t.startsWith('*')) out += `<em>${escapeHTML(t.slice(1,-1))}</em>`;
    else {
      const [, label, url] = t.match(/!?\[([^\]]+)\]\(([^)]+)\)/), href = safeLink(url);
      out += t.startsWith('!') ? `<span>[Image: ${escapeHTML(label)}]</span>` : href ? `<a href="${escapeHTML(href)}" ${href.startsWith('#')?'':'target="_blank" rel="noopener noreferrer"'}>${escapeHTML(label)}</a>` : escapeHTML(label);
    }
    end = m.index + t.length;
  }
  return out + escapeHTML(s.slice(end));
}
export function markdown(source) {
  const lines = source.replace(/\r\n?/g,'\n').split('\n'), out = [], headings = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    if (/^```/.test(line)) {
      const code = []; i++; while (i < lines.length && !/^```/.test(lines[i])) code.push(lines[i++]);
      if (i < lines.length) i++;
      out.push(`<pre><code>${escapeHTML(code.join('\n'))}</code></pre>`); continue;
    }
    const h = line.match(/^(#{1,6})\s+(.+)$/);
    if (h) { const id = 'section-'+headings.length; headings.push({id,text:h[2],level:h[1].length}); out.push(`<h${h[1].length} id="${id}">${inline(h[2])}</h${h[1].length}>`); i++; continue; }
    if (/^\s*([-*_])(?:\s*\1){2,}\s*$/.test(line)) {out.push('<hr>'); i++; continue;}
    if (/^>\s?/.test(line)) { const q=[]; while (i<lines.length && /^>\s?/.test(lines[i])) q.push(lines[i++].replace(/^>\s?/,'')); out.push(`<blockquote>${inline(q.join(' '))}</blockquote>`); continue; }
    if (/^\s*(?:[-+*]|\d+\.)\s/.test(line)) {
      const ordered = /^\s*\d+\./.test(line), tag=ordered?'ol':'ul', items=[];
      const re=ordered?/^\s*\d+\.\s+/:/^\s*[-+*]\s+/;
      while(i<lines.length && re.test(lines[i])) items.push(`<li>${inline(lines[i++].replace(re,''))}</li>`);
      out.push(`<${tag}>${items.join('')}</${tag}>`); continue;
    }
    if (line.includes('|') && i+1<lines.length && /^\s*\|?\s*:?-{3,}/.test(lines[i+1])) {
      const cells = s => s.trim().replace(/^\||\|$/g,'').split('|').map(s=>s.trim());
      const header=cells(line); i+=2; const rows=[];
      while(i<lines.length && lines[i].includes('|') && lines[i].trim()) rows.push(cells(lines[i++]));
      out.push(`<table><thead><tr>${header.map(c=>`<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(c=>`<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`); continue;
    }
    const paragraph=[line]; i++;
    while(i<lines.length && lines[i].trim() && !/^(#{1,6}\s|```|>\s?|\s*(?:[-+*]|\d+\.)\s)/.test(lines[i])) paragraph.push(lines[i++]);
    out.push(`<p>${inline(paragraph.join(' '))}</p>`);
  }
  return {html:out.join('\n'),headings};
}
