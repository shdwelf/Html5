/** Data-only HTML parsing. This returns source TEXT, never a live DOM, iframe or
 * a sanitizer result. Non-CSS active markup is deliberately preserved as text. */
import { parse, serialize } from 'parse5';
import { suiteText } from './acme-suite-core.mjs';
export function stripCssSource(input) {
  suiteText(input);
  const document = parse(input), pending = [[document, 0]];
  let nodes = 0, removedElements = 0, removedAttributes = 0;
  while (pending.length) {
    const [node, depth] = pending.pop();
    if (++nodes > 12000 || depth > 96) throw Error('HTML source tree exceeds 12,000 nodes / 96 levels.');
    if (node.attrs) {
      removedAttributes += node.attrs.filter(a => a.name.toLowerCase() === 'style').length;
      node.attrs = node.attrs.filter(a => a.name.toLowerCase() !== 'style');
    }
    if (node.childNodes) {
      node.childNodes = node.childNodes.filter(child => {
        const tag = child.tagName?.toLowerCase(), rel = child.attrs?.find(a => a.name.toLowerCase() === 'rel')?.value ?? '';
        const remove = tag === 'style' || (tag === 'link' && rel.toLowerCase().split(/\s+/u).includes('stylesheet'));
        if (remove) removedElements++;
        return !remove;
      });
      for (const child of node.childNodes) pending.push([child, depth + 1]);
    }
    if (node.content) pending.push([node.content, depth + 1]); // HTML template contents too.
  }
  const source = serialize(document);
  if (source.length > 1048576) throw Error('CSS-stripped source exceeds 1 MiB.');
  return { source, removedElements, removedAttributes, sanitized: false, format: 'HTML source text only; scripts/handlers/URLs may remain' };
}
