import { path } from 'zx';

export function normalizePatchContent(content, { sourceName = '<patch>', minimal = true } = {}) {
  if (/^GIT binary patch$/m.test(content)) {
    throw new Error(`binary patch normalization is not supported: ${sourceName}`);
  }
  if (minimal) {
    assertMinimalSafe(content, sourceName);
  }

  const lines = content.replace(/\r\n?/g, '\n').split('\n');
  return lines
    .filter(line => !isNoiseLine(line, minimal))
    .join('\n')
    .replace(/\n*$/, '\n');
}

export function relativePatchName(root, file) {
  return path.relative(root, file) || file;
}

function isNoiseLine(line, minimal) {
  if (isIndexLine(line)) {
    return true;
  }
  if (!minimal) {
    return false;
  }
  return line.startsWith('diff --git ')
    || line === 'new file mode 100644';
}

function isIndexLine(line) {
  return /^index [0-9a-fA-F]+\.\.[0-9a-fA-F]+(?: [0-7]{6})?$/.test(line);
}

function assertMinimalSafe(content, sourceName) {
  const unsupported = [
    /^old mode /m,
    /^new mode /m,
    /^deleted file mode /m,
    /^new file mode (?!100644$)/m,
    /^rename from /m,
    /^rename to /m,
    /^copy from /m,
    /^copy to /m,
    /^similarity index /m,
    /^dissimilarity index /m,
    /^Binary files /m,
  ];

  for (const pattern of unsupported) {
    if (pattern.test(content)) {
      throw new Error(`patch contains metadata that cannot be minimized safely: ${sourceName}`);
    }
  }
}
