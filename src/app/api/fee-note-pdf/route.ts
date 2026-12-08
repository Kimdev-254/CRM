import { NextRequest, NextResponse } from "next/server";
import { generateFeeNotePdf } from "@/lib/pdf-generator";
import { Contact, Firm, LedgerEntry, Matter } from "@/types/wakili";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      firm: Firm;
      matter: Matter;
      client?: Contact;
      entries: LedgerEntry[];
      includeVat?: boolean;
    };

    if (!body?.firm || !body?.matter) {
      return NextResponse.json(
        { error: "Missing firm or matter details." },
        { status: 400 }
      );
    }

    const pdfBytes = await generateFeeNotePdf({
      firm: body.firm,
      matter: body.matter,
      client: body.client,
      entries: body.entries || [],
      includeVat: body.includeVat ?? true,
    });

    const safeRef = body.matter.matter_ref.replace(/[^a-zA-Z0-9_-]/g, "-");
    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="Fee-Note-${safeRef}.pdf"`,
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to generate Fee Note PDF.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
