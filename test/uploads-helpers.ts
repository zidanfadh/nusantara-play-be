/** Shared parts of the Phase 32 upload e2e tests: tiny files with real signatures and a browser-style POST. */
export const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(64, 1),
]);
export const MP4 = Buffer.concat([
  Buffer.from([0, 0, 0, 0x18]),
  Buffer.from('ftypmp42'),
  Buffer.alloc(64, 2),
]);
export const PDF = Buffer.from('%PDF-1.4\n% test document\n%%EOF\n');
export const HTML = Buffer.from('<html><script>alert(1)</script></html>');

export interface Presign {
  uploadId: string;
  url: string;
  fields: Record<string, string>;
  key: string;
  maxBytes: number;
}

/** The `code` of an upload error answer. */
export const codeOf = (res: { body: unknown }) =>
  (res.body as { code?: string }).code;

/** What a browser does with a presigned POST. */
export async function postToStorage(
  presign: Pick<Presign, 'url' | 'fields'>,
  body: Buffer,
  override: Record<string, string> = {},
): Promise<number> {
  const form = new FormData();
  for (const [k, v] of Object.entries({ ...presign.fields, ...override })) {
    form.append(k, v);
  }
  form.append('file', new Blob([body]), 'upload.bin');
  const res = await fetch(presign.url, { method: 'POST', body: form });
  await res.arrayBuffer();
  return res.status;
}
