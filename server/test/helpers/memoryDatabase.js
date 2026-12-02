// Transactional test double for controller behavior; real SQL migrations are tested separately.
export function memoryDatabase() {
  const rows = Object.fromEntries(["user", "file", "folder", "pendingUpload", "assetDeletion", "refreshToken", "notification"].map((name) => [name, []]));
  const db = { rows };
  const matches = (row, where = {}) => Object.entries(where).every(([key, value]) => {
    if (key === "OR") return value.some((condition) => matches(row, condition));
    if (key === "AND") return value.every((condition) => matches(row, condition));
    const actual = row[key] ?? null;
    if (value && typeof value === "object" && !(value instanceof Date)) {
      return Object.entries(value).every(([operator, expected]) => {
        if (operator === "in") return expected.includes(actual);
        if (operator === "not") return actual !== expected;
        if (operator === "gt") return actual > expected;
        if (operator === "gte") return actual >= expected;
        if (operator === "lt") return actual < expected;
        if (operator === "equals") return value.mode === "insensitive" ? String(actual).toLowerCase() === String(expected).toLowerCase() : actual === expected;
        if (operator === "contains") return String(actual).toLowerCase().includes(String(expected).toLowerCase());
        return operator === "mode";
      });
    }
    return actual === value;
  });
  let sequence = 0;
  for (const model of Object.keys(rows)) {
    const find = (query = {}) => rows[model].filter((row) => matches(row, query.where));
    db[model] = {
      findUnique: async (query) => structuredClone(find(query)[0] || null),
      findFirst: async (query) => structuredClone(find(query)[0] || null),
      findMany: async (query = {}) => structuredClone(find(query).slice(query.skip || 0, query.take === undefined ? undefined : (query.skip || 0) + query.take)),
      count: async (query) => find(query).length,
      aggregate: async (query) => ({ _sum: { size: find(query).reduce((sum, row) => sum + (row.size || 0), 0) }, _count: { id: find(query).length } }),
      create: async ({ data }) => {
        const row = { id: `new-${++sequence}`, createdAt: new Date(), deletedAt: null, purgeRequestedAt: null, deletionBatchId: null, consumedAt: null, ...structuredClone(data) };
        rows[model].push(row); return structuredClone(row);
      },
      update: async ({ where, data }) => {
        const row = find({ where })[0];
        if (!row) throw Object.assign(new Error("Missing record"), { code: "P2025" });
        Object.assign(row, structuredClone(data)); return structuredClone(row);
      },
      updateMany: async ({ where, data }) => { const found = find({ where }); found.forEach((row) => Object.assign(row, structuredClone(data))); return { count: found.length }; },
      deleteMany: async ({ where }) => { const before = rows[model].length; rows[model] = rows[model].filter((row) => !matches(row, where)); return { count: before - rows[model].length }; },
      delete: async ({ where }) => { const found = find({ where })[0]; await db[model].deleteMany({ where }); return found; },
      upsert: async ({ where, create, update }) => find({ where }).length ? db[model].update({ where, data: update }) : db[model].create({ data: create }),
    };
  }
  let queue = Promise.resolve();
  db.$queryRaw = async (strings, userId) => {
    if (!strings.join("").includes('FROM "User"') || !strings.join("").includes("FOR UPDATE")) throw new Error("Expected account row lock");
    return rows.user.filter((user) => user.id === userId).map(({ id }) => ({ id }));
  };
  db.$transaction = (work) => {
    const result = queue.then(async () => {
      const snapshot = structuredClone(rows);
      try { return await work(db); }
      catch (error) { Object.assign(rows, snapshot); throw error; }
    });
    queue = result.catch(() => {});
    return result;
  };
  return db;
}
