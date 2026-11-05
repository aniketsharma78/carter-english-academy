export const publicSettingKeys = [
  "brand",
  "teacher",
  "headline",
  "subheadline",
  "about",
  "qualifications",
  "teacherPhoto",
  "logo",
  "color",
  "accent",
  "whatsapp",
  "contactEmail",
  "seoTitle",
  "seoDescription",
  "instagram",
  "youtube",
  "studentsTaught",
  "successRate",
  "yearsTeaching",
  "rating",
  "heroEyebrow",
  "finalHeadline",
  "finalDescription",
] as const;
export function publicSettings(value: Record<string, unknown>) {
  const safe: Record<string, any> = {};
  for (const key of publicSettingKeys) {
    const v = value[key];
    if (typeof v === "string" || typeof v === "number") safe[key] = v;
  }
  for (const key of ["color", "accent"])
    if (safe[key] && !/^#[0-9a-fA-F]{6}$/.test(safe[key])) delete safe[key];
  for (const key of ["teacherPhoto", "logo", "instagram", "youtube"])
    if (
      safe[key] &&
      !/^https:\/\//.test(safe[key]) &&
      !/^\/(?!\/)/.test(safe[key])
    )
      delete safe[key];
  return safe;
}

export function jsonLd(value: unknown) {
  return JSON.stringify(value).replace(/</g, String.fromCharCode(92) + "u003c");
}
