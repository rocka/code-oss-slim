import { path } from 'zx';
import { fileURLToPath } from 'node:url';

export function scriptArgs(metaUrl) {
  const scriptPath = fileURLToPath(metaUrl);
  const scriptIndex = process.argv.findIndex(arg => {
    const resolved = path.isAbsolute(arg) ? arg : path.resolve(process.cwd(), arg);
    return resolved === scriptPath;
  });
  return scriptIndex >= 0 ? process.argv.slice(scriptIndex + 1) : process.argv.slice(2);
}
