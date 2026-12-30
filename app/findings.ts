import records from "../public/survey/findings.json";
import type windows from "../public/survey/windows.json";

type Finding = [
  slug: keyof typeof windows,
  title: string,
  region: string,
  shape: string,
  status: string,
  observation: string,
  followUp: string,
];

export const findings = records as Finding[];
