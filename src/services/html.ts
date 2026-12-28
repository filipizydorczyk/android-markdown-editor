import { Parser } from 'htmlparser2';

export type LinkMetadata = {
  title: string;
  description?: string;
  imageUrl?: string;
};

const MAX_HTML_BYTES = 1024 * 1024;

export async function fetchLinkMetadata(
  url: string,
  signal: AbortSignal,
): Promise<LinkMetadata> {
  const response = await fetch(url, {
    signal,
    credentials: 'omit',
    headers: { Accept: 'text/html, application/xhtml+xml' },
  });
  if (!response.ok) {
    throw new Error(`Page request failed (${response.status})`);
  }

  const contentType = response.headers.get('content-type');
  if (contentType && !/^(text\/html|application\/xhtml\+xml)(\s*;|$)/i.test(contentType)) {
    throw new Error('The link does not point to an HTML page');
  }
  if (!response.body) {
    throw new Error('The page response has no body');
  }

  let title = '';
  let pageTitle = '';
  let description = '';
  let image = '';
  let inTitle = false;
  let finishedHead = false;
  const parser = new Parser({
    onopentag(name, attributes) {
      if (name === 'body') finishedHead = true;
      if (finishedHead) return;
      if (name === 'title') inTitle = true;
      if (name !== 'meta') return;

      const property = (attributes.property || attributes.name || '').toLowerCase();
      const content = attributes.content?.trim();
      if (!content) return;
      if (property === 'og:title' && !title) title = content;
      if (property === 'og:description' && !description) description = content;
      if (property === 'og:image' && !image) image = content;
    },
    ontext(text) {
      if (inTitle && !finishedHead) pageTitle += text;
    },
    onclosetag(name) {
      if (name === 'title') inTitle = false;
      if (name === 'head') finishedHead = true;
    },
  });

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let done = false;
  try {
    while (!finishedHead) {
      const result = await reader.read();
      if (result.done) {
        done = true;
        break;
      }
      bytes += result.value.byteLength;
      if (bytes > MAX_HTML_BYTES) {
        throw new Error('The HTML page is too large to preview');
      }
      parser.write(decoder.decode(result.value, { stream: true }));
    }
    parser.end(decoder.decode());
  } finally {
    if (!done) {
      await reader.cancel();
    }
    reader.releaseLock();
  }

  let imageUrl: string | undefined;
  if (image) {
    try {
      const resolved = new URL(image, response.url || url);
      if (resolved.protocol === 'https:') imageUrl = resolved.href;
    } catch {
      // Ignore malformed image metadata while retaining the rest of the preview.
    }
  }

  return {
    title: title || pageTitle.trim() || url,
    description: description || undefined,
    imageUrl,
  };
}
