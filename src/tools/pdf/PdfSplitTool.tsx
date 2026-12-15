import type { Lang } from "../../data/catalog";
import { PdfPageSelectionTool } from "./PdfPageSelectionTool";

export function PdfSplitTool({
  lang,
  initialFile,
}: {
  lang: Lang;
  initialFile?: File | null;
}) {
  return (
    <PdfPageSelectionTool
      lang={lang}
      initialFile={initialFile}
      mode="extract"
    />
  );
}
