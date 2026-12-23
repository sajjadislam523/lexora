type Client = { options: { debug?: (connection: number, query: string) => void } };

/**
 * The statements the app's database client sends while `fn` runs. The driver's own lookup of
 * PostgreSQL's array types is left out: it is sent whenever the pool opens another connection,
 * which can happen at any time and isn't one of the app's reads.
 */
export async function statementsOf(db: { $client: unknown }, fn: () => Promise<unknown>) {
  const { options } = db.$client as Client;
  const statements: string[] = [];
  options.debug = (_connection, query) => {
    if (!query.includes("pg_catalog.pg_type")) statements.push(query);
  };
  try {
    await fn();
    return statements;
  } finally {
    delete options.debug;
  }
}
