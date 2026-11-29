import type { ClearanceInput, CountryCode } from "@/lib/veinclear-engine";

export interface ClinicStoryPreset {
  id: string;
  country: CountryCode;
  brand: string;
  city: string;
  title: string;
  humanSummary: string;
  whyItMatters: string;
  input: ClearanceInput;
}

export const COUNTRY_META: Record<CountryCode, { brand: string; countryName: string; city: string; idName: string }> = {
  NL: { brand: "Vaatzorgkliniek", countryName: "Netherlands", city: "Utrecht", idName: "BSN" },
  DK: { brand: "Dansk Venecenter", countryName: "Denmark", city: "Aarhus", idName: "CPR" },
  UK: { brand: "UK Vein Care", countryName: "United Kingdom", city: "London", idName: "NHS" },
  SE: { brand: "Åderbråcksklinikerna", countryName: "Sweden", city: "Stockholm", idName: "Personnummer" },
  NO: { brand: "Åreknuteklinikkene", countryName: "Norway", city: "Oslo", idName: "Fødselsnummer" },
};

export const CLINIC_STORIES: ClinicStoryPreset[] = [
  {
    id: "nl-clean",
    country: "NL",
    brand: "Vaatzorgkliniek",
    city: "Utrecht",
    title: "Jan (Utrecht): Full Dutch Insurance Clearance",
    humanSummary: "Has GP referral, pharmacy medication list, and ultrasound proving 1.2s reflux and 4.6mm vein diameter.",
    whyItMatters: "Cleared automatically for uncontracted Dutch reimbursement with zero coordinator-to-finance emails.",
    input: {
      country: "NL",
      clinicBrand: "Vaatzorgkliniek",
      clinicLocation: "Utrecht",
      fundingPathway: "NL_ZORGVERZEKERING_UNCONTRACTED",
      insurerName: "CZ Zorgverzekeringen",
      policyRef: "CZ-9981204",
      gpReferralAttached: true,
      amoAttached: true,
      externalJournalAttached: false,
      publicWaitDays: null,
      faultMode: "none",
      rawText:
        "Verwijsbrief ZorgDomein: Patiënt Jan van Dijk, BSN 123456782, tel +31 612345678. Klachten: zware vermoeide benen en oedeem (CEAP C3). Duplex VSM rechts: reflux 1.2s, diameter 4.6mm. AMO gecontroleerd: geen bloedverdunners.",
    },
  },
  {
    id: "nl-apixaban",
    country: "NL",
    brand: "Vaatzorgkliniek",
    city: "Den Bosch",
    title: "Maria (Den Bosch): Blood Thinner Safety Alert",
    humanSummary: "Meets all Dutch insurance rules, but her pharmacy medication list reveals active Apixaban (blood thinner).",
    whyItMatters: "Halts automatic booking immediately and creates a priority vascular surgeon sign-off card.",
    input: {
      country: "NL",
      clinicBrand: "Vaatzorgkliniek",
      clinicLocation: "Den Bosch",
      fundingPathway: "NL_ZORGVERZEKERING_UNCONTRACTED",
      insurerName: "VGZ",
      policyRef: "VGZ-331029",
      gpReferralAttached: true,
      amoAttached: true,
      externalJournalAttached: false,
      publicWaitDays: null,
      faultMode: "none",
      rawText:
        "Patiënt Maria de Vries, BSN 987654321, tel +31 699887766. Verwijsbrief en AMO bijgevoegd. CEAP C4 met oedeem, duplex reflux 1.6s, diameter 5.1mm. AMO toont actief gebruik van apixaban 5mg 2dd.",
    },
  },
  {
    id: "nl-writeoff",
    country: "NL",
    brand: "Vaatzorgkliniek",
    city: "Almere",
    title: "Bram (Almere): Prevent EUR 2,150 Insurer Write-Off",
    humanSummary: "Ultrasound shows 0.3s reflux and 2.4mm vein diameter, below the strict Dutch 0.5s / 3.0mm legal minimum.",
    whyItMatters: "Caught before surgery so Vaatzorgkliniek gives a transparent self-pay quote instead of eating a denied claim.",
    input: {
      country: "NL",
      clinicBrand: "Vaatzorgkliniek",
      clinicLocation: "Almere",
      fundingPathway: "NL_ZORGVERZEKERING_UNCONTRACTED",
      insurerName: "Zilveren Kruis",
      policyRef: "ZK-77412",
      gpReferralAttached: true,
      amoAttached: true,
      externalJournalAttached: false,
      publicWaitDays: null,
      faultMode: "none",
      rawText:
        "Patiënt Bram Bakker, BSN 445566778. Lichte vermoeidheid benen CEAP C2. Duplex VSM toont slechts reflux 0.3s en diameter 2.4mm.",
    },
  },
  {
    id: "dk-split",
    country: "DK",
    brand: "Dansk Venecenter",
    city: "Aarhus",
    title: "Anders (Aarhus): Auto-Split Insurance + Cosmetic Bill",
    humanSummary: "Needs medically covered varicose vein surgery plus cosmetic spider-vein removal that Danica Insurance excludes.",
    whyItMatters: "Deletes Finance Slack ping-pong: plain rules bill Danica DKK 14,500 and quote Anders DKK 2,900 for spider veins.",
    input: {
      country: "DK",
      clinicBrand: "Dansk Venecenter",
      clinicLocation: "Aarhus",
      fundingPathway: "DK_SUNDHEDSFORSIKRING",
      insurerName: "Danica Pension",
      policyRef: "DAN-55109",
      gpReferralAttached: false,
      amoAttached: false,
      externalJournalAttached: false,
      publicWaitDays: null,
      faultMode: "none",
      rawText:
        "Navn: Anders Holm, CPR 030975-4411, tlf +45 22334455. Symptomer med kramper og hævelse svarende til CEAP C2 på venstre ben, GSV reflux 0.9s, diameter 3.9mm. Patienten ønsker desuden fjernelse af overfladiske karsprængninger (CEAP C1).",
    },
  },
  {
    id: "uk-missing-preauth",
    country: "UK",
    brand: "UK Vein Care",
    city: "Manchester",
    title: "Amelia (Manchester): Missing Vitality Pre-Auth Code",
    humanSummary: "Clinical scan confirms varicose vein surgery, but Vitality insurance pre-authorisation code is still missing.",
    whyItMatters: "Stops an unbilled surgery slot from locking and prompts the coordinator with one clean follow-up task.",
    input: {
      country: "UK",
      clinicBrand: "UK Vein Care",
      clinicLocation: "Manchester",
      fundingPathway: "UK_PMI",
      insurerName: "Vitality",
      policyRef: "",
      gpReferralAttached: true,
      amoAttached: false,
      externalJournalAttached: false,
      publicWaitDays: null,
      faultMode: "none",
      rawText:
        "Patient: Amelia Clarke, NHS 943 476 5919, a.clarke@example.co.uk. Pain and aching CEAP C2, GSV reflux 0.9s, diameter 3.8mm. Awaiting Vitality pre-authorisation code.",
    },
  },
  {
    id: "se-prisgaranti",
    country: "SE",
    brand: "Åderbråcksklinikerna",
    city: "Stockholm",
    title: "Erik (Stockholm): Prisgaranti Journal Verified",
    humanSummary: "Submitted external clinic journal with ultrasound measurements for NHG price-match guarantee.",
    whyItMatters: "Strips Swedish Personnummer locally, extracts scan dimensions, and clears booking in seconds.",
    input: {
      country: "SE",
      clinicBrand: "Åderbråcksklinikerna",
      clinicLocation: "Stockholm",
      fundingPathway: "SE_PRISGARANTI",
      insurerName: "Prisgaranti",
      policyRef: "SE-PG-102",
      gpReferralAttached: false,
      amoAttached: false,
      externalJournalAttached: true,
      publicWaitDays: null,
      faultMode: "none",
      rawText:
        "Namn: Erik Lindqvist, personnummer 19840615-2219. Extern journal bifogad för prisgaranti. Tyngdkänsla och värk (CEAP C3), GSV reflux 1.1s, diameter 4.5mm.",
    },
  },
  {
    id: "no-clean",
    country: "NO",
    brand: "Åreknuteklinikkene",
    city: "Oslo",
    title: "Henrik (Oslo): If Vertikal Helse Cleared",
    humanSummary: "Norwegian private health insurance guarantee verified alongside symptomatic Duplex ultrasound scan.",
    whyItMatters: "Removes manual coordinator re-typing across Norwegian clinic booking and billing.",
    input: {
      country: "NO",
      clinicBrand: "Åreknuteklinikkene",
      clinicLocation: "Oslo",
      fundingPathway: "NO_HELSEFORSIKRING",
      insurerName: "If Vertikal Helse",
      policyRef: "VH-661209",
      gpReferralAttached: false,
      amoAttached: false,
      externalJournalAttached: false,
      publicWaitDays: null,
      faultMode: "none",
      rawText:
        "Pasient: Henrik Solberg, fødselsnummer 12088145678, tlf +47 91234567. Smerter og kramper CEAP C3, GSV reflux 1.3s, diameter 4.7mm.",
    },
  },
];
