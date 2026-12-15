import type { Lang } from "../../data/catalog";
import { PdfPageTransformTool } from "./PdfPageTransformTool";

export function PdfReverseTool({
  lang,
  initialFile,
}: {
  lang: Lang;
  initialFile?: File | null;
}) {
  return (
    <PdfPageTransformTool
      lang={lang}
      initialFile={initialFile}
      mode="reverse"
    />
  );
}
