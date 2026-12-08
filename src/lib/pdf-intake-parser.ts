import {
  DiaryEventType,
  ParsedPleadingResult,
  PracticeArea,
} from "@/types/wakili";

function cleanLine(val: string): string {
  return val.replace(/\s+/g, " ").trim();
}

function detectDocumentType(text: string): string {
  const upper = text.toUpperCase();
  if (upper.includes("ECITIZEN") || upper.includes("FILING RECEIPT") || upper.includes("CTS RECEIPT")) {
    return "eCitizen Filing Receipt";
  }
  if (upper.includes("CHARGE SHEET")) {
    return "Charge Sheet";
  }
  if (upper.includes("PETITION")) {
    return "Petition";
  }
  if (upper.includes("MEMORANDUM OF CLAIM")) {
    return "Memorandum of Claim";
  }
  if (upper.includes("PLAINT")) {
    return "Plaint";
  }
  return "Court Pleading";
}

function detectCourtStation(text: string): string {
  const patterns: Array<[RegExp, string]> = [
    [/MILIMANI\s+COMMERCIAL(?:\s+AND\s+TAX)?/i, "Milimani Commercial & Tax Division"],
    [/EMPLOYMENT\s+(?:AND|&)\s+LABOUR\s+RELATIONS\s+COURT/i, "Milimani Employment & Labour Relations Court"],
    [/ENVIRONMENT\s+(?:AND|&)\s+LAND\s+COURT.*KIAMBU/i, "Kiambu Environment & Land Court"],
    [/ENVIRONMENT\s+(?:AND|&)\s+LAND\s+COURT/i, "Milimani Environment & Land Court"],
    [/FAMILY\s+DIVISION/i, "Milimani Family Division"],
    [/KIAMBU\s+LAW\s+COURTS/i, "Kiambu Law Courts"],
    [/MOMBASA\s+HIGH\s+COURT/i, "Mombasa High Court"],
    [/KISUMU\s+HIGH\s+COURT/i, "Kisumu High Court"],
    [/NAKURU\s+HIGH\s+COURT/i, "Nakuru High Court"],
    [/HIGH\s+COURT\s+OF\s+KENYA\s+AT\s+([A-Z\s]{3,25})/i, "High Court of Kenya"],
    [/CHIEF\s+MAGISTRATE'?S?\s+COURT\s+AT\s+([A-Z\s]{3,25})/i, "Chief Magistrate's Court"],
  ];

  for (const [regex, fallback] of patterns) {
    const match = text.match(regex);
    if (match) {
      if (match[1] && fallback === "High Court of Kenya") {
        return `High Court at ${cleanLine(match[1])}`;
      }
      if (match[1] && fallback === "Chief Magistrate's Court") {
        return `Chief Magistrate's Court at ${cleanLine(match[1])}`;
      }
      return fallback;
    }
  }
  return "Milimani Law Courts, Nairobi";
}

function detectPracticeArea(text: string, courtStation: string): PracticeArea {
  const upper = `${text} ${courtStation}`.toUpperCase();
  if (upper.includes("EMPLOYMENT") || upper.includes("ELRC")) return "Employment";
  if (upper.includes("LAND") || upper.includes("CONVEYANC") || upper.includes("L.R. NO") || upper.includes("ARDHISASA")) {
    return "Conveyancing";
  }
  if (upper.includes("SUCCESSION") || upper.includes("FAMILY") || upper.includes("MATRIMONIAL")) {
    return "Family";
  }
  if (upper.includes("DEBENTURE") || upper.includes("SHAREHOLD") || upper.includes("COMMERCIAL AGREEMENT")) {
    return "Commercial";
  }
  return "Litigation";
}

function detectCaseNumber(text: string): string {
  const patterns = [
    /\b((?:HC|ELRC|ELC|CMCC|MCLE|MISC|SUCC|CR|PET|CA|HCCOMM|HCCC)[A-Z/]*\s*[/-]?\s*E?\d{1,5}\s*(?:OF|\/)\s*20\d{2})\b/i,
    /CASE\s*(?:NO|NUMBER)\s*[:\-]?\s*([A-Z0-9/\-]{5,30})/i,
    /(?:SUIT|CAUSE|PETITION|FILE)\s*(?:NO|NUMBER)\s*[:\-]?\s*([A-Z0-9/\-]{5,30})/i,
  ];
  for (const regex of patterns) {
    const m = text.match(regex);
    if (m?.[1]) {
      return cleanLine(m[1]).replace(/\s+OF\s+/i, "/").replace(/\s+/g, "");
    }
  }
  return "";
}

function detectParties(text: string): { clientName: string; opposingParty: string } {
  // Match standard Kenyan pleading "BETWEEN ... PLAINTIFF/PETITIONER ... AND ... DEFENDANT/RESPONDENT"
  const betweenMatch = text.match(
    /BETWEEN\s+([\s\S]{3,140}?)\s+(?:PLAINTIFF|PETITIONER|CLAIMANT|APPLICANT|PROSECUTION)[\s\S]{0,60}?\bAND\b\s+([\s\S]{3,140}?)\s+(?:DEFENDANT|RESPONDENT|ACCUSED)/i
  );
  if (betweenMatch) {
    return {
      clientName: cleanLine(betweenMatch[1]).replace(/\.+$/, ""),
      opposingParty: cleanLine(betweenMatch[2]).replace(/\.+$/, ""),
    };
  }

  // Match "X vs Y" or "X v. Y"
  const vsMatch = text.match(
    /([A-Z][A-Za-z0-9\s.&,'-]{3,70}?)\s+(?:vs?\.?|VERSUS)\s+([A-Z][A-Za-z0-9\s.&,'-]{3,70})/
  );
  if (vsMatch) {
    return {
      clientName: cleanLine(vsMatch[1]),
      opposingParty: cleanLine(vsMatch[2]),
    };
  }

  const plaintiffMatch = text.match(/(?:PLAINTIFF|CLAIMANT|PETITIONER|CLIENT)\s*[:\-]\s*([^\n\r]{3,80})/i);
  const defendantMatch = text.match(/(?:DEFENDANT|RESPONDENT|ACCUSED)\s*[:\-]\s*([^\n\r]{3,80})/i);

  return {
    clientName: plaintiffMatch ? cleanLine(plaintiffMatch[1]) : "",
    opposingParty: defendantMatch ? cleanLine(defendantMatch[1]) : "",
  };
}

function detectOpposingCounsel(text: string): string {
  const patterns = [
    /(?:OPPOSING\s+(?:ADVOCATE|COUNSEL)|ADVOCATES?\s+FOR\s+THE\s+(?:DEFENDANT|RESPONDENT))\s*[:\-]?\s*([^\n\r]{4,90})/i,
    /DRAWN\s+(?:&|AND)\s+FILED\s+BY\s*[:\-]?\s*([^\n\r]{4,90})/i,
    /([A-Z][A-Za-z0-9\s,&'-]{3,60}\s+(?:Advocates|LLP|&\s*Co\.?\s*Advocates))/i,
  ];
  for (const regex of patterns) {
    const m = text.match(regex);
    if (m?.[1]) {
      const cleaned = cleanLine(m[1]);
      if (!cleaned.toLowerCase().includes("mwangi, otieno")) {
        return cleaned;
      }
    }
  }
  return "";
}

function detectNextCourtDate(text: string): {
  isoDate: string;
  eventType: DiaryEventType;
  courtroomOrLink: string;
} {
  let eventType: DiaryEventType = "Mention";
  if (/HEARING\s+DATE/i.test(text) || /SET\s+DOWN\s+FOR\s+HEARING/i.test(text)) {
    eventType = "Hearing";
  } else if (/RULING|JUDGMENT/i.test(text)) {
    eventType = "Ruling/Judgment";
  } else if (/FILING\s+DEADLINE|SERVE\s+WITHIN/i.test(text)) {
    eventType = "Filing Deadline";
  }

  // Look for explicit next date mentions like "18th December 2026" or "2026-12-18" or "18/12/2026"
  const monthNames: Record<string, string> = {
    january: "01", jan: "01",
    february: "02", feb: "02",
    march: "03", mar: "03",
    april: "04", apr: "04",
    may: "05",
    june: "06", jun: "06",
    july: "07", jul: "07",
    august: "08", aug: "08",
    september: "09", sep: "09", sept: "09",
    october: "10", oct: "10",
    november: "11", nov: "11",
    december: "12", dec: "12",
  };

  let ymd = "";
  const namedDateMatch = text.match(
    /(?:NEXT\s+(?:COURT|MENTION|HEARING)\s+DATE|APPEAR(?:ANCE)?\s+ON|MENTION\s+ON|HEARING\s+ON|DATE)\s*[:\-]?\s*(\d{1,2})(?:st|nd|rd|th)?\s+(?:day\s+of\s+)?([A-Za-z]+),?\s+(20\d{2})/i
  );
  if (namedDateMatch) {
    const day = namedDateMatch[1].padStart(2, "0");
    const mon = monthNames[namedDateMatch[2].toLowerCase()];
    const year = namedDateMatch[3];
    if (mon) {
      ymd = `${year}-${mon}-${day}`;
    }
  }

  if (!ymd) {
    const slashMatch = text.match(
      /(?:NEXT\s+(?:COURT|MENTION|HEARING)\s+DATE|DATE)\s*[:\-]?\s*(\d{1,2})[\/\-](\d{1,2})[\/\-](20\d{2})/i
    );
    if (slashMatch) {
      ymd = `${slashMatch[3]}-${slashMatch[2].padStart(2, "0")}-${slashMatch[1].padStart(2, "0")}`;
    }
  }

  if (!ymd) {
    const isoMatch = text.match(/(20\d{2}-\d{2}-\d{2})/);
    if (isoMatch) {
      ymd = isoMatch[1];
    }
  }

  if (!ymd) {
    // Default to 14 days from today at 09:00 EAT
    const future = new Date(Date.now() + 14 * 24 * 3600 * 1000);
    ymd = future.toISOString().slice(0, 10);
  }

  const linkMatch = text.match(/https?:\/\/meet\.judiciary\.go\.ke\/[^\s]+/i);
  const roomMatch = text.match(/(Court(?:room)?\s*(?:No\.?)?\s*\d+[^\n\r]{0,35})/i);
  const courtroomOrLink = linkMatch
    ? `${roomMatch ? cleanLine(roomMatch[1]) + " / " : ""}${linkMatch[0]}`
    : roomMatch
    ? cleanLine(roomMatch[1])
    : "Registry / Cause List Confirmation";

  return {
    isoDate: `${ymd}T09:00`,
    eventType,
    courtroomOrLink,
  };
}

export function parseKenyanPleadingWithHeuristics(
  rawText: string,
  fileName = "pleading.pdf"
): ParsedPleadingResult {
  const normalized = rawText.replace(/\r/g, "\n");
  const docType = detectDocumentType(normalized);
  const courtStation = detectCourtStation(normalized);
  const practiceArea = detectPracticeArea(normalized, courtStation);
  const caseNumber = detectCaseNumber(normalized);
  const { clientName, opposingParty } = detectParties(normalized);
  const opposingCounsel = detectOpposingCounsel(normalized);
  const nextDate = detectNextCourtDate(normalized);

  const safeClient = clientName || "New Client (Verify Party Name)";
  const safeOpposing = opposingParty || "Opposing Party (Verify)";
  const title =
    clientName && opposingParty
      ? `${clientName} v. ${opposingParty}`
      : fileName.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ");

  const score = [caseNumber, clientName, opposingParty, courtStation].filter(Boolean).length;
  const confidence: "high" | "medium" | "low" =
    score >= 3 ? "high" : score >= 2 ? "medium" : "low";

  return {
    title,
    case_number: caseNumber || "PENDING/E-FILING/2026",
    court_station: courtStation,
    practice_area: practiceArea,
    client_name: safeClient,
    opposing_party: safeOpposing,
    opposing_counsel: opposingCounsel || "To Be Confirmed",
    next_court_date: nextDate.isoDate,
    event_type: nextDate.eventType,
    courtroom_or_link: nextDate.courtroomOrLink,
    document_type: docType,
    confidence,
    extracted_text_preview: normalized.slice(0, 600).trim(),
    parser_source: "kenyan-legal-heuristics",
  };
}

export async function parseKenyanPleadingText(
  rawText: string,
  fileName = "pleading.pdf"
): Promise<ParsedPleadingResult> {
  const heuristicResult = parseKenyanPleadingWithHeuristics(rawText, fileName);

  // Optional Gemini enhancement when GEMINI_API_KEY is configured
  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey && rawText.trim().length > 40) {
    try {
      const prompt = `You are a Kenyan legal intake assistant. Extract structured JSON from this Kenyan court pleading or eCitizen filing receipt.
Return ONLY valid JSON with keys:
title, case_number, court_station, practice_area (one of: Litigation, Conveyancing, Commercial, Family, Employment), client_name, opposing_party, opposing_counsel, next_court_date (YYYY-MM-DDTHH:mm), event_type (one of: Mention, Hearing, Ruling/Judgment, Filing Deadline), courtroom_or_link, document_type.

Document text:
${rawText.slice(0, 6000)}`;

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
          geminiKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: "application/json" },
          }),
        }
      );

      if (res.ok) {
        const json = await res.json();
        const candidateText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (candidateText) {
          const parsed = JSON.parse(candidateText);
          return {
            ...heuristicResult,
            ...parsed,
            confidence: "high",
            extracted_text_preview: rawText.slice(0, 600).trim(),
            parser_source: "ai",
          };
        }
      }
    } catch {
      // Fall back silently to Kenyan legal heuristics
    }
  }

  return heuristicResult;
}
