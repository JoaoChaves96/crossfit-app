/**
 * Whether the Swagger UI and `/api-docs-json` are served.
 *
 * Off in production by default: the document lists every route and DTO, which is
 * an unforced disclosure on a public API. Local development and tests are
 * unaffected (`NODE_ENV` is not `production`), and the type generator reads the
 * LOCAL backend, so nothing in the workflow needs the deployed docs.
 *
 * An explicit `API_DOCS_ENABLED` always wins, in either direction: `true` turns
 * the docs on in a deployed environment for a debugging session, `false` turns
 * them off locally.
 */
export function apiDocsEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.API_DOCS_ENABLED !== undefined) return env.API_DOCS_ENABLED === 'true';
  return env.NODE_ENV !== 'production';
}
