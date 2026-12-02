export function descendantIds(folders, roots) {
  const children = new Map();
  for (const folder of folders) {
    if (!children.has(folder.parentId)) children.set(folder.parentId, []);
    children.get(folder.parentId).push(folder.id);
  }
  const visited = new Set(roots);
  const queue = [...visited];
  for (let index = 0; index < queue.length; index++) {
    for (const id of children.get(queue[index]) || []) {
      if (!visited.has(id)) { visited.add(id); queue.push(id); }
    }
  }
  return queue;
}
