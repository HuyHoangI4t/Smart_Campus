export interface ArticleContentParagraph {
  type: "heading" | "bullet" | "text";
  text: string;
}

export function parseArticleContent(rawText?: string): ArticleContentParagraph[] {
  if (!rawText) return [];

  const cleaned = rawText
    .replace(/THÔNG BÁO\s*V\/v/gi, "THÔNG BÁO\nV/v")
    .replace(/(\.|\s|\))(\d+\.\s+[A-ZÀ-Ỹ0-9])/g, (match, prefix, heading) => prefix + "\n\n" + heading)
    .replace(/;\s*-\s*/g, ";\n• ")
    .replace(/:\s*-\s*/g, ":\n• ")
    .replace(/\.\s*-\s*/g, ".\n• ")
    .trim();

  return cleaned
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      if (/^\d+\.\s+[A-ZÀ-Ỹ0-9]/.test(line) || /^THÔNG BÁO/i.test(line)) {
        return { type: "heading", text: line };
      }
      if (/^[•\-\*]\s*/.test(line)) {
        return { type: "bullet", text: line.replace(/^[•\-\*]\s*/, "") };
      }
      return { type: "text", text: line };
    });
}
