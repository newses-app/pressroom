/** The URL a Markdown file is served at: index files as their folder, any other as `.html`. */
export function toUrl(filePath: string, indexFile: string): string {
  const slash = filePath.lastIndexOf('/') + 1;
  const path =
    filePath.slice(slash) === indexFile
      ? filePath.slice(0, slash)
      : filePath.replace(/\.md$/, '.html');
  // As browsers encode a path; `?` and `#` would otherwise end it.
  return '/' + encodeURI(path).replace(/[?#]/g, encodeURIComponent);
}
