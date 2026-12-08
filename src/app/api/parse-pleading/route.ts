import { NextRequest, NextResponse } from "next/server";
import zlib from "zlib";
import { parseKenyanPleadingText } from "@/lib/pdf-intake-parser";

export const runtime = "nodejs";

function extractStringsFromPdfContent(content: string): string[] {
  const lines: string[] = [];

  // Match PDF text-showing blocks: <HEX> Tj or (TEXT) Tj
  const tokenRegex = /<([0-9A-Fa-f]{2,})>\s*Tj|\(([^()]*)\)\s*Tj/g;
  let match: RegExpExecArray | null;
  while ((match = tokenRegex.exec(content)) !== null) {
    if (match[1]) {
      const decoded = Buffer.from(match[1], "hex").toString("latin1");
      if (/[A-Za-z0-9]/.test(decoded)) lines.push(decoded);
    } else if (match[2]) {
      const decoded = match[2].replace(/\\([nrt()\\])/g, " ");
      if (/[A-Za-z0-9]/.test(decoded)) lines.push(decoded);
    }
  }

  return lines;
}

async function extractTextFromPdfBuffer(buffer: Buffer): Promise<string> {
  // 1. Primary: classic pdf-parse v1.1.1 (Node 20 compatible, no DOMMatrix needed)
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const pdfParse = require("pdf-parse/lib/pdf-parse.js") as (
      buf: Buffer
    ) => Promise<{ text?: string }>;
    const result = await pdfParse(buffer);
    if (result?.text && result.text.trim().length > 15) {
      return result.text;
    }
  } catch {
    // Fall through to stream decompression extractor
  }

  // 2. Fallback: Decompress FlateDecode streams and extract <HEX> / (LITERAL) Tj text
  const rawLatin = buffer.toString("latin1");
  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  const collectedLines: string[] = [];
  let streamMatch: RegExpExecArray | null;

  while ((streamMatch = streamRegex.exec(rawLatin)) !== null) {
    const streamBody = streamMatch[1];
    const streamBuf = Buffer.from(streamBody, "latin1");
    let content = streamBody;
    try {
      content = zlib.inflateSync(streamBuf).toString("latin1");
    } catch {
      // Stream may already be uncompressed
    }
    collectedLines.push(...extractStringsFromPdfContent(content));
  }

  if (collectedLines.length > 0) {
    return collectedLines.join("\n");
  }

  // 3. Last resort: plain literal strings
  const textMatches = rawLatin.match(/\(([^()]{3,200})\)/g) || [];
  return textMatches
    .map((chunk) => chunk.slice(1, -1).replace(/\\[nrt]/g, " "))
    .join(" ");
}

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") || "";

    if (contentType.includes("application/json")) {
      const body = await req.json();
      const sampleText = String(body?.text || "");
      const fileName = String(body?.fileName || "pleading.pdf");
      if (!sampleText.trim()) {
        return NextResponse.json(
          { error: "No pleading text provided." },
          { status: 400 }
        );
      }
      const parsed = await parseKenyanPleadingText(sampleText, fileName);
      return NextResponse.json(parsed);
    }

    const formData = await req.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "Please attach a PDF pleading or eCitizen receipt." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const extractedText = await extractTextFromPdfBuffer(buffer);

    const parsed = await parseKenyanPleadingText(
      extractedText || file.name,
      file.name
    );

    return NextResponse.json(parsed);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to parse uploaded PDF.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
