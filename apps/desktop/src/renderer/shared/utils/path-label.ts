export function getPathLabel(path: string | null | undefined, emptyLabel = "—"): string {
  if (!path) {
    return emptyLabel;
  }

  return path.split(/[/\\]/).filter(Boolean).at(-1) ?? path;
}

export function getProjectNameFromPath(path: string): string {
  return getPathLabel(path).replace(/\.[^.]+$/, "");
}
