import { execFileSync } from 'node:child_process';
import { statSync } from 'node:fs';

const git = (...args: string[]): string =>
  execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });

// A content file's text: everything below its frontmatter.
const textOf = (file: string): string => file.replace(/^---\n[\s\S]*?\n---\n/, '');

// When a file's text last changed, as a date: the newest commit that changed
// it below its frontmatter, read from git at build time. A commit that touched
// only the frontmatter doesn't count, so a housekeeping change to a field
// doesn't make a page look freshly written. A file not yet committed has no
// commit, so it falls back to the file's own modification date; with neither,
// undefined, and the page says nothing rather than failing the build.
export function lastUpdated(path: string): string | undefined {
  try {
    const commits = git('log', '--format=%H %cs', '--', path).trim().split('\n').filter(Boolean);
    for (const commit of commits) {
      const [hash, date] = commit.split(' ');
      let before: string | undefined;
      try {
        before = textOf(git('show', `${hash}^:${path}`));
      } catch {
        before = undefined; // The commit that added the file.
      }
      if (before === undefined || before !== textOf(git('show', `${hash}:${path}`))) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(date)) return date;
      }
    }
  } catch {
    // No git, or no history: fall through to the file's own date.
  }
  try {
    return statSync(path).mtime.toISOString().slice(0, 10);
  } catch {
    return undefined;
  }
}
