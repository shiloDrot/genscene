// Folders for long video lists, shared by the studio and the dashboard.
// A video's folder is a path ("Series/Part one"); folders are listed first,
// by name, then the videos with no folder, in the order given.

export type FolderNode<T> = { name: string; path: string; folders: FolderNode<T>[]; items: T[]; count: number };

export const folderTree = <T>(items: T[], folderOf: (item: T) => string | null | undefined): FolderNode<T> => {
  const root: FolderNode<T> = { name: "", path: "", folders: [], items: [], count: 0 };
  for (const item of items) {
    let node = root;
    node.count++;
    for (const name of (folderOf(item) ?? "").split("/").map((s) => s.trim()).filter(Boolean)) {
      let next = node.folders.find((f) => f.name === name);
      if (!next) {
        next = { name, path: node.path ? `${node.path}/${name}` : name, folders: [], items: [], count: 0 };
        node.folders.push(next);
      }
      node = next;
      node.count++;
    }
    node.items.push(item);
  }
  const sort = (n: FolderNode<T>) => {
    n.folders.sort((a, b) => a.name.localeCompare(b.name));
    n.folders.forEach(sort);
  };
  sort(root);
  return root;
};

/** Every folder path in use, sorted - for a "move to folder" picker. */
export const folderPaths = (folders: (string | null | undefined)[]) =>
  [...new Set(folders.flatMap((f) => (f ? f.split("/").map((_, i, a) => a.slice(0, i + 1).join("/")) : [])))].sort((a, b) => a.localeCompare(b));

// Which folders are closed, remembered in this browser.
const KEY = "genscene.closedFolders";
export const closedFolders = (): Set<string> => {
  try {
    return new Set(JSON.parse(localStorage.getItem(KEY) ?? "[]"));
  } catch {
    return new Set();
  }
};
export const saveClosedFolders = (closed: Set<string>) => {
  try {
    localStorage.setItem(KEY, JSON.stringify([...closed]));
  } catch {
    // Private mode or storage full: folders just don't stay closed.
  }
};
