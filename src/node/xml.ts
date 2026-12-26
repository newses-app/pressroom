const ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};

export function escapeXml(text: string): string {
  return text.replace(/[&<>"']/g, (character) => ENTITIES[character] ?? character);
}

/** An element with text, or nothing without it. */
export function element(name: string, text: string | undefined): string {
  return text ? `<${name}>${escapeXml(text)}</${name}>` : '';
}

/** The start of a document, with the stylesheet browsers show it with. */
export function xmlHeader(stylesheet: string | undefined): string {
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    (stylesheet ? `<?xml-stylesheet type="text/xsl" href="${escapeXml(stylesheet)}"?>\n` : '')
  );
}
