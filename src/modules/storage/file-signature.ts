/**
 * Does the start of a file match the content type the browser claimed (Phase 32)? Pure; reads at most the first
 * 16 bytes (`SIGNATURE_BYTES`, fetched with a ranged GET in the confirm step).
 */
export const SIGNATURE_BYTES = 16;

function startsWith(bytes: Uint8Array, sig: number[], offset = 0): boolean {
  if (bytes.length < offset + sig.length) return false;
  return sig.every((b, i) => bytes[offset + i] === b);
}

function ascii(text: string): number[] {
  return [...text].map((c) => c.charCodeAt(0));
}

/** ISO base media (MP4 / MOV): a box type at offset 4. */
const ISO_BOX_TYPES = ['ftyp', 'moov', 'mdat', 'wide', 'free', 'skip'].map(
  ascii,
);

export function matchesSignature(
  contentType: string,
  bytes: Uint8Array,
): boolean {
  switch (contentType) {
    case 'image/jpeg':
      return startsWith(bytes, [0xff, 0xd8, 0xff]);
    case 'image/png':
      return startsWith(
        bytes,
        [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
      );
    case 'image/webp':
      return (
        startsWith(bytes, ascii('RIFF')) && startsWith(bytes, ascii('WEBP'), 8)
      );
    case 'application/pdf':
      return startsWith(bytes, ascii('%PDF-'));
    case 'video/mp4':
    case 'video/quicktime':
      return ISO_BOX_TYPES.some((box) => startsWith(bytes, box, 4));
    default:
      return false;
  }
}
