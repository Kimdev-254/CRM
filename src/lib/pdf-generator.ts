import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import {
  computeMatterLedgerSummary,
  formatKES,
  formatNairobiDate,
} from "@/lib/legal-utils";
import { Contact, Firm, LedgerEntry, Matter } from "@/types/wakili";

export async function generateFeeNotePdf(params: {
  firm: Firm;
  matter: Matter;
  client?: Contact;
  entries: LedgerEntry[];
  includeVat?: boolean;
}): Promise<Uint8Array> {
  const { firm, matter, client, entries, includeVat = true } = params;
  const summary = computeMatterLedgerSummary(entries);

  const doc = await PDFDocument.create();
  const page = doc.addPage([595.28, 841.89]); // A4
  const { width, height } = page.getSize();

  const fontSerifBold = await doc.embedFont(StandardFonts.TimesRomanBold);
  const fontSans = await doc.embedFont(StandardFonts.Helvetica);
  const fontSansBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const ink = rgb(0.08, 0.08, 0.075);
  const forest = rgb(0.11, 0.26, 0.2);
  const muted = rgb(0.42, 0.41, 0.39);
  const gold = rgb(0.69, 0.55, 0.34);
  const border = rgb(0.86, 0.84, 0.79);
  const cream = rgb(0.98, 0.976, 0.96);

  // Top Header Band
  page.drawRectangle({
    x: 0,
    y: height - 108,
    width,
    height: 108,
    color: forest,
  });

  page.drawText(firm.name.toUpperCase(), {
    x: 42,
    y: height - 42,
    size: 16,
    font: fontSerifBold,
    color: rgb(0.98, 0.976, 0.96),
  });

  page.drawText(firm.physical_address, {
    x: 42,
    y: height - 60,
    size: 9,
    font: fontSans,
    color: rgb(0.85, 0.89, 0.86),
  });

  page.drawText(
    `LSK Practice No: ${firm.lsk_practice_no}   |   KRA PIN: ${firm.kra_pin}`,
    {
      x: 42,
      y: height - 76,
      size: 8.5,
      font: fontSansBold,
      color: gold,
    }
  );

  // Title
  let y = height - 142;
  page.drawText("ADVOCATES FEE NOTE & DISBURSEMENT STATEMENT", {
    x: 42,
    y,
    size: 13,
    font: fontSerifBold,
    color: ink,
  });

  page.drawText(`Issued: ${formatNairobiDate(new Date().toISOString())}`, {
    x: width - 190,
    y,
    size: 9,
    font: fontSans,
    color: muted,
  });

  y -= 18;
  page.drawLine({
    start: { x: 42, y },
    end: { x: width - 42, y },
    thickness: 1,
    color: gold,
  });

  // Client & Matter Box
  y -= 22;
  page.drawRectangle({
    x: 42,
    y: y - 72,
    width: width - 84,
    height: 80,
    color: cream,
    borderColor: border,
    borderWidth: 1,
  });

  page.drawText("CLIENT:", {
    x: 54,
    y: y - 10,
    size: 8,
    font: fontSansBold,
    color: muted,
  });
  page.drawText(client?.name || "Client on Record", {
    x: 118,
    y: y - 10,
    size: 9.5,
    font: fontSansBold,
    color: ink,
  });

  page.drawText("CLIENT KRA / ID:", {
    x: 54,
    y: y - 26,
    size: 8,
    font: fontSansBold,
    color: muted,
  });
  page.drawText(
    `${client?.kra_pin || "N/A"}  |  Phone: ${client?.phone || "N/A"}`,
    {
      x: 138,
      y: y - 26,
      size: 8.5,
      font: fontSans,
      color: ink,
    }
  );

  page.drawText("MATTER REF:", {
    x: 54,
    y: y - 42,
    size: 8,
    font: fontSansBold,
    color: muted,
  });
  page.drawText(`${matter.matter_ref}   (${matter.practice_area})`, {
    x: 118,
    y: y - 42,
    size: 9,
    font: fontSansBold,
    color: forest,
  });

  page.drawText("CAUSE / FILE:", {
    x: 54,
    y: y - 58,
    size: 8,
    font: fontSansBold,
    color: muted,
  });
  page.drawText(
    `${matter.title} [${matter.case_number || "Pending"}] — ${matter.court_station}`.slice(
      0,
      78
    ),
    {
      x: 118,
      y: y - 58,
      size: 8.5,
      font: fontSans,
      color: ink,
    }
  );

  // Ledger Table Header
  y -= 104;
  page.drawText("ITEMIZED OFFICE FEES & CLIENT TRUST LEDGER", {
    x: 42,
    y,
    size: 10,
    font: fontSansBold,
    color: forest,
  });

  y -= 16;
  page.drawRectangle({
    x: 42,
    y: y - 16,
    width: width - 84,
    height: 20,
    color: forest,
  });

  page.drawText("Date", { x: 48, y: y - 10, size: 8, font: fontSansBold, color: cream });
  page.drawText("Account", { x: 115, y: y - 10, size: 8, font: fontSansBold, color: cream });
  page.drawText("Type", { x: 185, y: y - 10, size: 8, font: fontSansBold, color: cream });
  page.drawText("Description & Ref", { x: 255, y: y - 10, size: 8, font: fontSansBold, color: cream });
  page.drawText("Amount (KES)", { x: width - 115, y: y - 10, size: 8, font: fontSansBold, color: cream });

  y -= 30;
  const sortedEntries = [...entries]
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    .slice(0, 14);

  for (const item of sortedEntries) {
    if (y < 180) break;
    const dateStr = item.created_at.slice(0, 10);
    const acct = item.account_type === "CLIENT_TRUST" ? "TRUST" : "OFFICE";
    const desc = `${item.description} (${item.payment_method} ${item.reference_code})`.slice(
      0,
      44
    );

    page.drawText(dateStr, { x: 48, y, size: 8, font: fontSans, color: muted });
    page.drawText(acct, {
      x: 115,
      y,
      size: 8,
      font: fontSansBold,
      color: acct === "TRUST" ? forest : ink,
    });
    page.drawText(item.entry_type, { x: 185, y, size: 7.5, font: fontSans, color: ink });
    page.drawText(desc, { x: 255, y, size: 8, font: fontSans, color: ink });
    page.drawText(formatKES(item.amount_kes), {
      x: width - 115,
      y,
      size: 8,
      font: fontSansBold,
      color: ink,
    });

    y -= 6;
    page.drawLine({
      start: { x: 42, y },
      end: { x: width - 42, y },
      thickness: 0.5,
      color: border,
    });
    y -= 14;
  }

  // Totals Summary Box
  y -= 10;
  const vatAmount = includeVat ? Math.round(summary.officeFeeNotes * 0.16) : 0;
  const grossOfficeTotal = summary.officeFeeNotes + vatAmount;
  const balanceDue = Math.max(0, grossOfficeTotal - summary.officePayments);

  page.drawRectangle({
    x: width - 275,
    y: y - 106,
    width: 233,
    height: 114,
    color: cream,
    borderColor: gold,
    borderWidth: 1,
  });

  const rows: Array<[string, string, boolean]> = [
    ["Office Fee Notes Subtotal:", formatKES(summary.officeFeeNotes), false],
    [includeVat ? "VAT (16% Statutory):" : "VAT (Exempt / Zero):", formatKES(vatAmount), false],
    ["Less Office Payments:", `-${formatKES(summary.officePayments)}`, false],
    ["NET FEE BALANCE DUE:", formatKES(balanceDue), true],
    ["Client Trust Balance Held:", formatKES(summary.trustBalance), false],
  ];

  let ry = y - 12;
  for (const [label, val, bold] of rows) {
    page.drawText(label, {
      x: width - 265,
      y: ry,
      size: bold ? 9 : 8,
      font: bold ? fontSansBold : fontSans,
      color: bold ? forest : ink,
    });
    page.drawText(val, {
      x: width - 120,
      y: ry,
      size: bold ? 9.5 : 8,
      font: bold ? fontSansBold : fontSans,
      color: bold ? forest : ink,
    });
    ry -= 20;
  }

  // Payment Instructions Footer
  page.drawText("PAYMENT CHANNELS (LSK DUAL ACCOUNT COMPLIANT)", {
    x: 42,
    y: 88,
    size: 8.5,
    font: fontSansBold,
    color: forest,
  });
  page.drawText(
    "Office Fees: M-Pesa Paybill 522533 Acc: MOA-OFFICE  |  Trust Deposits: KCB Milimani Client Trust Acc 1204882910",
    {
      x: 42,
      y: 74,
      size: 8,
      font: fontSans,
      color: muted,
    }
  );
  page.drawText(
    `Generated by WakiliGO CRM for ${firm.name}. E&OE.`,
    {
      x: 42,
      y: 54,
      size: 7.5,
      font: fontSans,
      color: muted,
    }
  );

  return doc.save({ useObjectStreams: false });
}

export async function generateSamplePleadingPdf(
  sampleType: "plaint" | "ecitizen" | "petition"
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595.28, 841.89]);
  const { height } = page.getSize();
  const fontBold = await doc.embedFont(StandardFonts.TimesRomanBold);
  const font = await doc.embedFont(StandardFonts.TimesRoman);

  const linesByType: Record<"plaint" | "ecitizen" | "petition", string[]> = {
    plaint: [
      "REPUBLIC OF KENYA",
      "IN THE HIGH COURT OF KENYA AT NAIROBI",
      "MILIMANI COMMERCIAL AND TAX DIVISION",
      "CIVIL SUIT NO. HCCOMM/E589/2026",
      "",
      "BETWEEN",
      "KILIMANI FRESH PRODUCE EXPORTS LTD ...................... PLAINTIFF",
      "AND",
      "MOMBASA COLD CHAIN LOGISTICS LTD ...................... DEFENDANT",
      "",
      "PLAINT (FAST TRACK)",
      "1. The Plaintiff is a limited liability company incorporated in Kenya.",
      "2. The Defendant breached the Cold Storage Services Agreement dated",
      "   14th March 2026 resulting in loss of export avocados valued at KES 8,450,000.",
      "3. Next Mention Date: 19th December 2026 at 9:00 AM",
      "   Courtroom 6 / https://meet.judiciary.go.ke/milimani-comm-6",
      "",
      "DRAWN AND FILED BY:",
      "Ochieng & Associates Advocates, Upper Hill, Nairobi",
    ],
    ecitizen: [
      "JUDICIARY OF KENYA - ECITIZEN CTS FILING RECEIPT",
      "RECEIPT NO: ECIT-2026-992104",
      "COURT STATION: EMPLOYMENT AND LABOUR RELATIONS COURT AT NAIROBI",
      "CASE NUMBER: ELRC/E245/2026",
      "DOCUMENT TYPE: MEMORANDUM OF CLAIM",
      "",
      "BETWEEN",
      "MERCY AKINYI OJWANG ...................... CLAIMANT",
      "AND",
      "NAIROBI METRO HOSPITALITY GROUP LTD ...................... RESPONDENT",
      "",
      "ASSESSED FILING FEE: KES 3,550.00 (PAID VIA MPESA UC91T2K8P4)",
      "NEXT MENTION DATE: 22nd December 2026",
      "COURTROOM: ELRC Court 3 / https://meet.judiciary.go.ke/elrc-3",
      "OPPOSING COUNSEL: Daly & Inamdar Advocates",
    ],
    petition: [
      "REPUBLIC OF KENYA",
      "IN THE ENVIRONMENT AND LAND COURT AT KIAMBU",
      "PETITION NO. ELCPET/E034/2026",
      "",
      "BETWEEN",
      "THIKA ROAD RESIDENTS WELFARE ASSOCIATION ...................... PETITIONER",
      "AND",
      "COUNTY GOVERNMENT OF KIAMBU ...................... RESPONDENT",
      "",
      "CONSTITUTIONAL PETITION & NOTICE OF MOTION",
      "Subject: Unlawful revocation of public utility parcel L.R. Kiambu/Mun/1904",
      "HEARING DATE: 18th December 2026",
      "Courtroom 2, Kiambu Law Courts",
      "Opposing Advocate: County Attorney Chambers, Kiambu",
    ],
  };

  let y = height - 64;
  for (let i = 0; i < linesByType[sampleType].length; i++) {
    const line = linesByType[sampleType][i];
    const isHeading = i < 4 || line === "BETWEEN" || line === "AND" || line.includes("PLAINT") || line.includes("RECEIPT");
    page.drawText(line, {
      x: 56,
      y,
      size: isHeading ? 12 : 10.5,
      font: isHeading ? fontBold : font,
      color: rgb(0.08, 0.08, 0.08),
    });
    y -= isHeading ? 22 : 18;
  }

  return doc.save({ useObjectStreams: false });
}
