import { describe, expect, it } from "vitest";
import { validateFktFile } from "../../supabase/functions/_shared/file-validation.ts";

function bytes(values: number[]): Uint8Array {
  return new Uint8Array(values);
}

describe("validateFktFile", () => {
  it("accepts a PDF only when its signature and EOF marker are present", () => {
    const valid = new TextEncoder().encode("%PDF-1.7\nbody\n%%EOF");
    expect(validateFktFile(valid, "relatorio.pdf", 1024).ok).toBe(true);
    const invalid = new TextEncoder().encode("%PDF-1.7\nbody without terminator");
    expect(validateFktFile(invalid, "relatorio.pdf", 1024).ok).toBe(false);
  });

  it("validates JPEG, PNG and WebP signatures and basic structure", () => {
    const jpeg = bytes([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x08, 0x08, 0x00, 0x01, 0x00, 0x01, 0x01, 0x00, 0xff, 0xd9]);
    expect(validateFktFile(jpeg, "foto.jpg", 1024).ok).toBe(true);

    const png = new Uint8Array(57);
    png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const view = new DataView(png.buffer);
    view.setUint32(8, 13, false);
    view.setUint32(12, 0x49484452, false);
    view.setUint32(33, 0, false);
    view.setUint32(37, 0x49444154, false);
    view.setUint32(45, 0, false);
    view.setUint32(49, 0x49454e44, false);
    expect(validateFktFile(png, "foto.png", 1024).ok).toBe(true);

    const webp = new Uint8Array(30);
    webp.set([0x52, 0x49, 0x46, 0x46, 0x16, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);
    webp.set([0x56, 0x50, 0x38, 0x58, 0x0a, 0x00, 0x00, 0x00], 12);
    expect(validateFktFile(webp, "foto.webp", 1024).ok).toBe(true);
  });

  it("accepts UTF-8 text and rejects binary or invalid UTF-8", () => {
    expect(validateFktFile(new TextEncoder().encode("texto válido"), "nota.txt", 1024).ok).toBe(true);
    expect(validateFktFile(bytes([0x61, 0x00, 0x62]), "nota.txt", 1024).ok).toBe(false);
    expect(validateFktFile(bytes([0xc3, 0x28]), "nota.txt", 1024).ok).toBe(false);
  });

  it("enforces the caller's size ceiling and rejects empty files", () => {
    const pdf = new TextEncoder().encode("%PDF-1.7\n%%EOF");
    expect(validateFktFile(pdf, "a.pdf", pdf.length).ok).toBe(true);
    expect(validateFktFile(pdf, "a.pdf", pdf.length - 1)).toEqual({ ok: false, reason: "too_large" });
    expect(validateFktFile(new Uint8Array(), "a.pdf", 1024)).toEqual({ ok: false, reason: "empty" });
  });

  it("rejects extension spoofing and formats outside the approved allowlist", () => {
    const pdf = new TextEncoder().encode("%PDF-1.7\n%%EOF");
    expect(validateFktFile(pdf, "payload.exe", 1024)).toEqual({ ok: false, reason: "unsupported" });
    expect(validateFktFile(pdf, "payload.png", 1024).ok).toBe(false);
    expect(validateFktFile(pdf, "archive.zip", 1024)).toEqual({ ok: false, reason: "unsupported" });
    expect(validateFktFile(pdf, "old.doc", 1024)).toEqual({ ok: false, reason: "unsupported" });
  });
});
