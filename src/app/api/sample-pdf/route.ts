import { NextRequest, NextResponse } from "next/server";
import { generateSamplePleadingPdf } from "@/lib/pdf-generator";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const typeParam = req.nextUrl.searchParams.get("type");
  const sampleType =
    typeParam === "ecitizen" || typeParam === "petition" ? typeParam : "plaint";

  const bytes = await generateSamplePleadingPdf(sampleType);
  const filename =
    sampleType === "ecitizen"
      ? "eCitizen-Filing-Receipt-ELRC-E245-2026.pdf"
      : sampleType === "petition"
      ? "Kiambu-ELC-Petition-E034-2026.pdf"
      : "Milimani-Commercial-Plaint-HCCOMM-E589-2026.pdf";

  return new NextResponse(Buffer.from(bytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${filename}"`,
    },
  });
}
