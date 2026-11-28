const SIGNATURES = [
  {
    mimeType: 'application/pdf',
    extension: '.pdf',
    matches: buffer => buffer.subarray(0, 5).toString('ascii') === '%PDF-'
  },
  {
    mimeType: 'image/png',
    extension: '.png',
    matches: buffer => buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  },
  {
    mimeType: 'image/jpeg',
    extension: '.jpg',
    matches: buffer => buffer.length > 3 && buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255
  }
];

export function detectAllowedFile(buffer) {
  return SIGNATURES.find(signature => signature.matches(buffer)) || null;
}
