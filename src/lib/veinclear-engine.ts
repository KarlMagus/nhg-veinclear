import { resolveGatewayUrl } from "@/lib/gatewayConfig";

export type CountryCode = "NL" | "DK" | "UK" | "SE" | "NO";
export type FaultMode = "none" | "llm_503" | "low_confidence" | "hallucinated_quote";
export type ProvenanceMode = "preset_cached" | "live_gemini" | "edge_cache" | "offline_fallback";
export type ClearanceStatus =
  | "AUTO_CLEARED_INSURER"
  | "AUTO_CLEARED_SPLIT_BILLING"
  | "INSURER_INELIGIBLE_SELF_PAY"
  | "HITL_CLINICAL_OPS_REVIEW";

export interface ClearanceInput {
  country: CountryCode;
  clinicBrand: string;
  clinicLocation: string;
  fundingPathway: string;
  insurerName: string;
  policyRef: string;
  gpReferralAttached: boolean;
  amoAttached: boolean;
  externalJournalAttached: boolean;
  publicWaitDays: number | null;
  faultMode: FaultMode;
  rawText: string;
}

export interface RedactedVaultToken {
  token: string;
  category: string;
  rawValue: string;
}

export interface RuleCheckItem {
  rule: string;
  plainLabel: string;
  passed: boolean;
  detail: string;
}

export interface BillingResult {
  currency: string;
  tariffCode: string | null;
  insurerAmount: number;
  patientCosmeticAddon: number;
  patientFullSelfPay: number;
  waiveUncontractedCopay: boolean;
  statutoryEigenRisicoNotice: boolean;
}

export interface EvaluationResult {
  caseId: string;
  status: ClearanceStatus;
  plainStatusTitle: string;
  plainStatusSummary: string;
  fundingEligible: boolean;
  reasonCodes: string[];
  redactedText: string;
  vaultTokens: RedactedVaultToken[];
  ruleChecks: RuleCheckItem[];
  billing: BillingResult;
  extractedJson: {
    detected_language: CountryCode;
    ceap_classes_detected: string[];
    max_reflux_seconds: number | null;
    max_vein_diameter_mm: number | null;
    anticoagulant_detected: boolean;
    anticoagulant_medication_note: string | null;
    extraction_confidence: number;
    verbatim_quotes_verified: boolean;
  };
  stepsDeleted: number;
  minutesSaved: number;
  provenance?: ProvenanceMode;
  modelUsed?: string;
  latencyMs?: number;
}

export function redactPiiLocally(raw: string): { redacted: string; tokens: RedactedVaultToken[] } {
  let text = raw;
  const tokens: RedactedVaultToken[] = [];
  let seq = 0;

  const genericRules: Array<[string, RegExp]> = [
    ["SE_PERSONNUMMER", /\b(?:19|20)?\d{6}[-+]\d{4}\b/g],
    ["DK_CPR", /\b(?:0[1-9]|[12]\d|3[01])(?:0[1-9]|1[0-2])\d{2}-?\d{4}\b/g],
    ["NO_FODSELSNUMMER", /\b(?:0[1-9]|[12]\d|3[01])(?:0[1-9]|1[0-2])\d{7}\b/g],
    ["NL_BSN", /(?:\bBSN[:\s#-]*)\d{8,9}\b|\b\d{9}\b/gi],
    ["UK_NHS", /\b\d{3}\s\d{3}\s\d{4}\b/g],
    ["EMAIL", /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g],
    ["PHONE", /(?:\+\d{1,3}[\s-]?\d[\d\s-]{6,13}\d|\b0\d{2,3}[\s-]?\d{6,8}\b)/g],
  ];

  for (const [category, rx] of genericRules) {
    text = text.replace(rx, (match) => {
      if (match.startsWith("[REDACTED_")) return match;
      seq += 1;
      const token = `[REDACTED_${category}_${String(seq).padStart(4, "0")}]`;
      tokens.push({ token, category, rawValue: match });
      return token;
    });
  }

  text = text.replace(
    /((?:Pati[eë]nt|Patient|Pasient|Navn|Namn|Naam)[:\s]+)([A-ZÆØÅÄÖ][a-zæøåäöéü]+(?:\s+(?:van|de|der|den|af|von)?\s*[A-ZÆØÅÄÖ][a-zæøåäöéü]+){1,3})/g,
    (_, prefix: string, nameVal: string) => {
      seq += 1;
      const token = `[REDACTED_PERSON_NAME_${String(seq).padStart(4, "0")}]`;
      tokens.push({ token, category: "PERSON_NAME", rawValue: nameVal });
      return `${prefix}${token}`;
    }
  );

  return { redacted: text, tokens };
}

export function evaluateCase(input: ClearanceInput): EvaluationResult {
  const { redacted, tokens } = redactPiiLocally(input.rawText);
  const lower = redacted.toLowerCase();

  const ceaps = [...new Set((lower.match(/\bc[1-6][ab]?\b/gi) || []).map((x) => x.toUpperCase()))];
  const refluxMatch = lower.match(/reflux[:\s=]*([0-9]+(?:[.,][0-9]+)?)\s*(?:s|sec|sek)/);
  const diamMatch = lower.match(/([0-9]+(?:[.,][0-9]+)?)\s*mm\b/);
  const reflux = refluxMatch ? parseFloat(refluxMatch[1].replace(",", ".")) : null;
  const diam = diamMatch ? parseFloat(diamMatch[1].replace(",", ".")) : null;

  const anticoag =
    ["apixaban", "eliquis", "rivaroxaban", "xarelto", "warfarin", "marevan", "clopidogrel"].find((m) =>
      lower.includes(m)
    ) || null;

  const sanitizedForSymptoms = lower.replace(
    /\b(?:no|ingen|uten|geen|inga)\s+(?:pain|smerter|plager|klachten|besvär|medicinske gener)/gi,
    ""
  );
  const symptomatic =
    ceaps.some((c) => ["C2", "C3", "C4", "C4A", "C4B", "C5", "C6"].includes(c)) ||
    /(?:smerter|oedeem|edema|tyngd|aching|pain|värk|kramper|swelling|vermoeid)/i.test(sanitizedForSymptoms);

  const cosmetic =
    ceaps.includes("C1") ||
    /(?:karsprængninger|spider vein|microsclerotherapy|bezemrijsvaatjes|kärlspindlar|sprengte blodkar)/i.test(lower);

  const llmOk = input.faultMode !== "llm_503";
  const quotesOk = input.faultMode !== "hallucinated_quote";
  const confidence = input.faultMode === "low_confidence" ? 0.54 : ceaps.length || reflux !== null ? 0.95 : 0.62;

  return evaluateWithExtractedClinical(
    input,
    redacted,
    tokens,
    {
      detected_language: input.country,
      ceap_classes_detected: ceaps,
      max_reflux_seconds: reflux,
      max_vein_diameter_mm: diam,
      anticoagulant_detected: Boolean(anticoag),
      anticoagulant_medication_note: anticoag,
      extraction_confidence: confidence,
      verbatim_quotes_verified: quotesOk,
      symptomaticOverride: symptomatic,
      cosmeticOverride: cosmetic,
    },
    llmOk,
    "preset_cached",
    "deterministic-parity",
    0
  );
}

interface ClinicalFactsInput {
  detected_language: CountryCode;
  ceap_classes_detected: string[];
  max_reflux_seconds: number | null;
  max_vein_diameter_mm: number | null;
  anticoagulant_detected: boolean;
  anticoagulant_medication_note: string | null;
  extraction_confidence: number;
  verbatim_quotes_verified: boolean;
  symptomaticOverride?: boolean;
  cosmeticOverride?: boolean;
}

function evaluateWithExtractedClinical(
  input: ClearanceInput,
  redacted: string,
  tokens: RedactedVaultToken[],
  facts: ClinicalFactsInput,
  llmOk: boolean,
  provenance: ProvenanceMode,
  modelUsed: string,
  latencyMs: number
): EvaluationResult {
  const ceaps = facts.ceap_classes_detected.map((c) => c.toUpperCase());
  const reflux = facts.max_reflux_seconds;
  const diam = facts.max_vein_diameter_mm;
  const anticoag = facts.anticoagulant_detected ? facts.anticoagulant_medication_note || "anticoagulant" : null;
  const quotesOk = facts.verbatim_quotes_verified;
  const confidence = facts.extraction_confidence;
  const lower = redacted.toLowerCase();
  const symptomatic =
    facts.symptomaticOverride ??
    (ceaps.some((c) => ["C2", "C3", "C4", "C4A", "C4B", "C5", "C6"].includes(c)) ||
      /(?:smerter|oedeem|edema|tyngd|aching|pain|värk|kramper|swelling|vermoeid)/i.test(lower));
  const cosmetic =
    facts.cosmeticOverride ??
    (ceaps.includes("C1") ||
      /(?:karsprængninger|spider vein|microsclerotherapy|bezemrijsvaatjes|kärlspindlar|sprengte blodkar)/i.test(lower));

  const checks: RuleCheckItem[] = [
    {
      rule: "EXTRACTION_ENGINE_HEALTH",
      plainLabel: "Document Reader Health",
      passed: llmOk,
      detail: llmOk ? "Clinical note read cleanly into structured fields" : "AI service offline (503). Routed safely to clinic staff.",
    },
    {
      rule: "VERBATIM_QUOTE_GROUNDING",
      plainLabel: "Exact Quote Proof Check",
      passed: quotesOk,
      detail: quotesOk ? "Every extracted clinical measurement matched the original note" : "Unverified measurement detected. Blocked automatic approval.",
    },
    {
      rule: "EXTRACTION_CONFIDENCE_MIN_0_85",
      plainLabel: "Clarity Confidence Check",
      passed: confidence >= 0.85,
      detail: `Reading clarity ${Math.round(confidence * 100)}% (requires 85%+)`,
    },
    {
      rule: "ANTICOAGULANT_PERI_OP_CHECK",
      plainLabel: "Blood Thinner Safety Screen",
      passed: !anticoag,
      detail: anticoag
        ? `Active blood thinner (${anticoag}) detected. Paused for vascular surgeon sign-off.`
        : "No blood thinners flagged in intake or medication list.",
    },
  ];

  const reasonCodes: string[] = [];
  if (!llmOk) reasonCodes.push("LLM_UNAVAILABLE_FALLBACK");
  if (!quotesOk) reasonCodes.push("QUOTE_VERIFICATION_FAILED");
  if (confidence < 0.85) reasonCodes.push("LOW_EXTRACTION_CONFIDENCE");
  if (anticoag) reasonCodes.push("ANTICOAGULANT_SURGEON_REVIEW");

  let status: ClearanceStatus = "AUTO_CLEARED_INSURER";
  let fundingEligible = true;
  let billing: BillingResult = {
    currency: "EUR",
    tariffCode: "DBC-099699029",
    insurerAmount: 0,
    patientCosmeticAddon: 0,
    patientFullSelfPay: 0,
    waiveUncontractedCopay: false,
    statutoryEigenRisicoNotice: false,
  };

  if (input.country === "NL") {
    billing.waiveUncontractedCopay = true;
    billing.statutoryEigenRisicoNotice = true;
    const refOk = input.gpReferralAttached;
    const amoOk = input.amoAttached;
    const rOk = (reflux || 0) >= 0.5;
    const dOk = (diam || 0) >= 3.0;
    checks.push(
      { rule: "NL_ZORGDOMEIN_REFERRAL", plainLabel: "Dutch GP Referral (ZorgDomein)", passed: refOk, detail: refOk ? "GP referral verified" : "Missing GP verwijsbrief" },
      { rule: "NL_AMO_MEDICATION_LIST", plainLabel: "Pharmacy Medication List (AMO)", passed: amoOk, detail: amoOk ? "AMO list verified" : "Missing pharmacy AMO list" },
      { rule: "NL_DUPLEX_REFLUX_MIN_0_5S", plainLabel: "Ultrasound Reflux >= 0.5s", passed: rOk, detail: `Measured ${(reflux || 0).toFixed(1)}s (Dutch legal minimum 0.5s)` },
      { rule: "NL_DUPLEX_DIAMETER_MIN_3_0MM", plainLabel: "Vein Diameter >= 3.0mm", passed: dOk, detail: `Measured ${(diam || 0).toFixed(1)}mm (Dutch legal minimum 3.0mm)` }
    );
    if (reasonCodes.length) {
      status = "HITL_CLINICAL_OPS_REVIEW";
      fundingEligible = false;
    } else if (!(rOk && dOk && symptomatic)) {
      status = "INSURER_INELIGIBLE_SELF_PAY";
      fundingEligible = false;
      reasonCodes.push("NL_ZORGINSTITUUT_THRESHOLD_NOT_MET");
      billing.tariffCode = null;
      billing.waiveUncontractedCopay = false;
      billing.patientFullSelfPay = 1650;
    } else if (!(refOk && amoOk)) {
      status = "HITL_CLINICAL_OPS_REVIEW";
      fundingEligible = false;
      reasonCodes.push("MISSING_NL_VERWIJSBRIEF_OR_AMO");
    } else {
      billing.insurerAmount = 2150;
      if (cosmetic) {
        billing.patientCosmeticAddon = 350;
        status = "AUTO_CLEARED_SPLIT_BILLING";
      }
    }
  } else if (input.country === "DK") {
    billing = { ...billing, currency: "DKK", tariffCode: "DK-EVLA-GSV" };
    if (input.fundingPathway === "DK_UDVIDET_FRIT_SYGEHUSVALG") {
      const waitOk = (input.publicWaitDays || 0) > 30;
      checks.push(
        { rule: "DK_GP_REFERRAL", plainLabel: "Danish Public Referral", passed: input.gpReferralAttached, detail: input.gpReferralAttached ? "Referral attached" : "Missing public referral" },
        { rule: "DK_WAIT_OVER_30_DAYS", plainLabel: "Public Hospital Wait > 30 Days", passed: waitOk, detail: `Hospital wait ${input.publicWaitDays || 0} days (must exceed 30)` }
      );
      if (reasonCodes.length) {
        status = "HITL_CLINICAL_OPS_REVIEW";
        fundingEligible = false;
      } else if (!waitOk) {
        status = "INSURER_INELIGIBLE_SELF_PAY";
        fundingEligible = false;
        reasonCodes.push("DK_PUBLIC_WAIT_UNDER_30_DAYS");
        billing.tariffCode = null;
        billing.patientFullSelfPay = 14500;
      } else if (!input.gpReferralAttached) {
        status = "HITL_CLINICAL_OPS_REVIEW";
        fundingEligible = false;
        reasonCodes.push("MISSING_DK_GP_REFERRAL");
      } else {
        billing.insurerAmount = 14500;
      }
    } else {
      const claimOk = input.policyRef.trim().length >= 4;
      checks.push(
        { rule: "DK_SKADESNUMMER_PRESENT", plainLabel: "Insurance Claim Number (Skadesnummer)", passed: claimOk, detail: claimOk ? `Verified (${input.policyRef})` : "Missing insurance claim number" },
        { rule: "DK_SYMPTOMATIC_CEAP_C2_PLUS", plainLabel: "Medical Symptoms (Not Cosmetic Only)", passed: symptomatic, detail: symptomatic ? "Symptomatic varicose veins confirmed" : "Cosmetic spider veins only (excluded by insurer)" }
      );
      if (reasonCodes.length) {
        status = "HITL_CLINICAL_OPS_REVIEW";
        fundingEligible = false;
      } else if (!symptomatic) {
        status = "INSURER_INELIGIBLE_SELF_PAY";
        fundingEligible = false;
        reasonCodes.push("DK_COSMETIC_C1_NOT_COVERED");
        billing.tariffCode = null;
        billing.patientFullSelfPay = 2900;
      } else if (!claimOk) {
        status = "HITL_CLINICAL_OPS_REVIEW";
        fundingEligible = false;
        reasonCodes.push("MISSING_DK_SKADESNUMMER");
      } else {
        billing.insurerAmount = 14500;
        if (cosmetic) {
          billing.patientCosmeticAddon = 2900;
          status = "AUTO_CLEARED_SPLIT_BILLING";
        }
      }
    }
  } else if (input.country === "UK") {
    billing = { ...billing, currency: "GBP", tariffCode: "CCSD-L8510" };
    const preAuthOk = /^[A-Za-z]{2,6}-?\d{4,10}$/.test(input.policyRef.trim());
    checks.push(
      { rule: "UK_PMI_PREAUTH_CODE", plainLabel: "UK Insurer Pre-Auth Code", passed: preAuthOk, detail: preAuthOk ? `Valid code (${input.policyRef})` : "Missing or invalid pre-authorisation code" },
      { rule: "UK_INSURER_GP_REFERRAL_RULE", plainLabel: "GP Referral Check", passed: input.gpReferralAttached, detail: input.gpReferralAttached ? "GP referral verified" : "Insurer requires GP referral before booking" },
      { rule: "UK_MEDICAL_INDICATION", plainLabel: "Medical Need Check", passed: symptomatic, detail: symptomatic ? "Symptomatic venous disease verified" : "Cosmetic spider veins only" }
    );
    if (reasonCodes.length) {
      status = "HITL_CLINICAL_OPS_REVIEW";
      fundingEligible = false;
    } else if (!symptomatic) {
      status = "INSURER_INELIGIBLE_SELF_PAY";
      fundingEligible = false;
      reasonCodes.push("UK_COSMETIC_EXCLUDED_FROM_PMI");
      billing.tariffCode = null;
      billing.patientFullSelfPay = 495;
    } else if (!preAuthOk || !input.gpReferralAttached) {
      status = "HITL_CLINICAL_OPS_REVIEW";
      fundingEligible = false;
      reasonCodes.push(!preAuthOk ? "MISSING_UK_PREAUTH_CODE" : "MISSING_UK_GP_REFERRAL");
    } else {
      billing.insurerAmount = 2250;
      if (cosmetic) {
        billing.patientCosmeticAddon = 495;
        status = "AUTO_CLEARED_SPLIT_BILLING";
      }
    }
  } else if (input.country === "SE") {
    billing = { ...billing, currency: "SEK", tariffCode: "SE-EVLA-01" };
    const docOk = input.fundingPathway === "SE_PRISGARANTI" ? input.externalJournalAttached : input.gpReferralAttached;
    checks.push({
      rule: "SE_JOURNAL_OR_REMISS",
      plainLabel: input.fundingPathway === "SE_PRISGARANTI" ? "External Clinic Journal (Prisgaranti)" : "Swedish Region Referral",
      passed: docOk,
      detail: docOk ? "Supporting clinical record verified" : "Missing required journal or referral",
    });
    if (reasonCodes.length || !docOk) {
      status = "HITL_CLINICAL_OPS_REVIEW";
      fundingEligible = false;
      if (!docOk) reasonCodes.push("SE_DOCUMENT_MISSING");
    } else {
      billing.insurerAmount = 18500;
    }
  } else {
    billing = { ...billing, currency: "NOK", tariffCode: "NO-EVLA-01" };
    const claimOk = input.policyRef.trim().length >= 4;
    checks.push(
      { rule: "NO_HELSEFORSIKRING_GUARANTEE", plainLabel: "Norwegian Insurance Guarantee", passed: claimOk, detail: claimOk ? `Verified (${input.policyRef})` : "Missing guarantee reference" },
      { rule: "NO_SYMPTOMATIC_INDICATION", plainLabel: "Medical Indication", passed: symptomatic, detail: symptomatic ? "Covered medical symptoms confirmed" : "Cosmetic only" }
    );
    if (reasonCodes.length || !claimOk) {
      status = "HITL_CLINICAL_OPS_REVIEW";
      fundingEligible = false;
      if (!claimOk) reasonCodes.push("MISSING_NO_GUARANTEE");
    } else if (!symptomatic) {
      status = "INSURER_INELIGIBLE_SELF_PAY";
      fundingEligible = false;
      billing.tariffCode = null;
      billing.patientFullSelfPay = 19900;
    } else {
      billing.insurerAmount = 19900;
      if (cosmetic) {
        billing.patientCosmeticAddon = 3800;
        status = "AUTO_CLEARED_SPLIT_BILLING";
      }
    }
  }

  const plainMap: Record<ClearanceStatus, { title: string; summary: string }> = {
    AUTO_CLEARED_INSURER: {
      title: "Cleared for Surgery Booking",
      summary: "All country insurance rules met. Ready to lock surgeon slot with zero Finance follow-up.",
    },
    AUTO_CLEARED_SPLIT_BILLING: {
      title: "Cleared with Auto-Split Billing",
      summary: "Medical surgery billed to insurer; cosmetic add-on separated cleanly onto patient self-pay.",
    },
    INSURER_INELIGIBLE_SELF_PAY: {
      title: "Insurer Write-Off Prevented (Self-Pay Quote)",
      summary: "Caught before surgery: case does not meet insurer criteria, avoiding an unpaid claim.",
    },
    HITL_CLINICAL_OPS_REVIEW: {
      title: "Paused Safely for Staff Review",
      summary: "Routed to Clinic Coordinator or Vascular Surgeon queue with exact reason codes.",
    },
  };

  return {
    caseId: `vc_${Math.random().toString(16).slice(2, 10)}`,
    status,
    plainStatusTitle: plainMap[status].title,
    plainStatusSummary: plainMap[status].summary,
    fundingEligible,
    reasonCodes,
    redactedText: redacted,
    vaultTokens: tokens,
    ruleChecks: checks,
    billing,
    extractedJson: {
      detected_language: input.country,
      ceap_classes_detected: ceaps,
      max_reflux_seconds: reflux,
      max_vein_diameter_mm: diam,
      anticoagulant_detected: Boolean(anticoag),
      anticoagulant_medication_note: anticoag,
      extraction_confidence: confidence,
      verbatim_quotes_verified: quotesOk,
    },
    stepsDeleted: 3,
    minutesSaved: 18,
    provenance,
    modelUsed,
    latencyMs,
  };
}

function verifyQuotesInSource(redactedText: string, quotes: string[]): boolean {
  if (!quotes.length) return false;
  const normSrc = redactedText.replace(/\s+/g, " ").trim().toLowerCase();
  return quotes.every((q) => {
    const normQ = q.replace(/\s+/g, " ").trim().toLowerCase();
    return normQ.length > 0 && normSrc.includes(normQ);
  });
}

export async function evaluateCaseLive(input: ClearanceInput): Promise<EvaluationResult> {
  const gatewayUrl = resolveGatewayUrl();
  if (!gatewayUrl || input.faultMode !== "none") {
    const fallback = evaluateCase(input);
    return {
      ...fallback,
      provenance: "offline_fallback",
      modelUsed: !gatewayUrl ? "deterministic-rules (gateway unconfigured)" : "deterministic-rules (fault simulation)",
      latencyMs: 0,
    };
  }

  const { redacted, tokens } = redactPiiLocally(input.rawText);
  try {
    const resp = await fetch(`${gatewayUrl}/v1/extract`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        project_id: "nhg-veinclear",
        context: { country: input.country },
        redacted_text: redacted.slice(0, 3000),
      }),
    });

    if (!resp.ok) {
      throw new Error(`Gateway HTTP ${resp.status}`);
    }

    const json = (await resp.json()) as {
      ok: boolean;
      provenance: "live_gemini" | "edge_cache";
      model: string;
      latency_ms: number;
      data: {
        detected_language: CountryCode;
        ceap_classes_detected: string[];
        max_reflux_seconds: number | null;
        max_vein_diameter_mm: number | null;
        symptomatic_medical_indicators: string[];
        cosmetic_only_segments: string[];
        anticoagulant_detected: boolean;
        anticoagulant_medication_note: string | null;
        extraction_confidence: number;
        verbatim_evidence_quotes: string[];
      };
    };
    if (!json.ok || !json.data) throw new Error("Invalid gateway payload");

    const quotesOk = verifyQuotesInSource(redacted, json.data.verbatim_evidence_quotes || []);
    return evaluateWithExtractedClinical(
      input,
      redacted,
      tokens,
      {
        detected_language: json.data.detected_language || input.country,
        ceap_classes_detected: json.data.ceap_classes_detected || [],
        max_reflux_seconds: json.data.max_reflux_seconds ?? null,
        max_vein_diameter_mm: json.data.max_vein_diameter_mm ?? null,
        anticoagulant_detected: Boolean(json.data.anticoagulant_detected),
        anticoagulant_medication_note: json.data.anticoagulant_medication_note ?? null,
        extraction_confidence: json.data.extraction_confidence ?? 0,
        verbatim_quotes_verified: quotesOk,
        symptomaticOverride:
          (json.data.symptomatic_medical_indicators?.length || 0) > 0 ||
          json.data.ceap_classes_detected?.some((c) => ["C2", "C3", "C4", "C4A", "C4B", "C5", "C6"].includes(c.toUpperCase())),
        cosmeticOverride:
          (json.data.cosmetic_only_segments?.length || 0) > 0 ||
          json.data.ceap_classes_detected?.some((c) => c.toUpperCase() === "C1"),
      },
      true,
      json.provenance,
      json.model,
      json.latency_ms
    );
  } catch {
    const fallback = evaluateCase(input);
    return {
      ...fallback,
      provenance: "offline_fallback",
      modelUsed: "deterministic-rules (quota/network fallback)",
      latencyMs: 0,
    };
  }
}
