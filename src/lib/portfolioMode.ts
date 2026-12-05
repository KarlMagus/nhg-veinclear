export function isPortfolioMode(): boolean {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).get("mode") === "portfolio";
}

export function neutralizeNhg(text: string, portfolio: boolean): string {
  if (!portfolio) return text;
  return text
    .replace(/Nordic Health Group/gi, "a 5-country vascular clinic network")
    .replace(/NHG VeinClear/gi, "Multi-Country Clinical Intake & Insurance Clearance")
    .replace(/VeinClear/gi, "Clinical Intake Clearance")
    .replace(/\bNHG\b/g, "the clinic network");
}
