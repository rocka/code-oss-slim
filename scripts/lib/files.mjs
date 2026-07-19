import { fs, path } from 'zx';

export function toPosixPath(value) {
  return value.replaceAll('\\', '/');
}

export async function pathSizeBytes(target) {
  let total = 0;
  for await (const file of walk(target)) {
    total += (await fs.lstat(file)).size;
  }
  return total;
}

export async function pathHumanSize(target) {
  return await fs.pathExists(target) ? humanSize(await pathSizeBytes(target)) : '-';
}

export function humanSize(bytes) {
  const units = ['B', 'KiB', 'MiB', 'GiB'];
  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex++;
  }
  return unitIndex === 0 ? `${value} ${units[unitIndex]}` : `${value.toFixed(1)} ${units[unitIndex]}`;
}

export async function* walk(target) {
  if (!await fs.pathExists(target)) {
    return;
  }
  const stat = await fs.lstat(target);
  if (stat.isFile()) {
    yield target;
    return;
  }
  if (stat.isSymbolicLink()) {
    yield target;
    return;
  }
  if (!stat.isDirectory()) {
    return;
  }
  for (const entry of await fs.readdir(target, { withFileTypes: true })) {
    const fullPath = path.join(target, entry.name);
    if (entry.isDirectory()) {
      yield* walk(fullPath);
    } else if (entry.isFile()) {
      yield fullPath;
    }
  }
}

export async function* walkEntries(target) {
  if (!await fs.pathExists(target)) {
    return;
  }

  yield target;

  const stat = await fs.lstat(target);
  if (!stat.isDirectory() || stat.isSymbolicLink()) {
    return;
  }

  for (const entry of await fs.readdir(target, { withFileTypes: true })) {
    yield* walkEntries(path.join(target, entry.name));
  }
}
