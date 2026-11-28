import { apiDocsEnabled } from './api-docs.config';

const env = (vars: Record<string, string>) => vars as unknown as NodeJS.ProcessEnv;

describe('apiDocsEnabled', () => {
  it('is on outside production, so local dev and tests keep their docs', () => {
    expect(apiDocsEnabled(env({}))).toBe(true);
    expect(apiDocsEnabled(env({ NODE_ENV: 'development' }))).toBe(true);
    expect(apiDocsEnabled(env({ NODE_ENV: 'test' }))).toBe(true);
  });

  it('is off in production by default', () => {
    expect(apiDocsEnabled(env({ NODE_ENV: 'production' }))).toBe(false);
  });

  it('lets API_DOCS_ENABLED=true turn it on in production', () => {
    expect(
      apiDocsEnabled(env({ NODE_ENV: 'production', API_DOCS_ENABLED: 'true' })),
    ).toBe(true);
  });

  it('lets API_DOCS_ENABLED=false turn it off locally', () => {
    expect(apiDocsEnabled(env({ API_DOCS_ENABLED: 'false' }))).toBe(false);
  });

  it('treats any value other than the string "true" as off once set', () => {
    // A typo must fail closed: "1" or "TRUE" is not an opt-in.
    expect(apiDocsEnabled(env({ NODE_ENV: 'production', API_DOCS_ENABLED: '1' }))).toBe(false);
    expect(apiDocsEnabled(env({ API_DOCS_ENABLED: 'TRUE' }))).toBe(false);
  });
});
