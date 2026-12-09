export function retentionDate(examAtIso: string | Date, years: number): string {
  const d = new Date(examAtIso);
  d.setFullYear(d.getFullYear() + years);
  return d.toISOString().slice(0, 10);
}

export function formatProtocol(year: number, sequence: number): string {
  return `RX-${year}-${String(sequence).padStart(6, "0")}`;
}

export function examYear(examAtIso: string | Date): number {
  return new Date(examAtIso).getFullYear();
}
