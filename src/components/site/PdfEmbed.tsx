import { Download, ExternalLink, FileText } from 'lucide-react';
import type { PdfFile } from '@/lib/pdf';
import { ui, type Locale } from '@/lib/i18n';

/**
 * A PDF shown inside the page (like the old site's file blocks), with Open/Download buttons.
 * Phones can't display PDFs inline reliably, so they get the buttons only.
 */
export default function PdfEmbed({ file, locale }: { file: PdfFile; locale: Locale }) {
  const t = ui(locale);
  return (
    <figure className="my-6 border border-line bg-surface">
      <figcaption className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
        <FileText className="h-6 w-6 shrink-0 text-brand" aria-hidden />
        <span className="min-w-0 flex-1 font-semibold text-ink-strong">{file.name}</span>
        <span className="flex gap-2">
          <a href={file.src} target="_blank" rel="noopener" className="inline-flex items-center gap-2 border border-line px-3 py-1.5 text-sm text-ink hover:border-brand hover:text-brand-dark">
            <ExternalLink className="h-4 w-4" aria-hidden /> {t.openPdf}
          </a>
          <a href={file.src} download className="btn-primary px-3 py-1.5 text-sm">
            <Download className="h-4 w-4" aria-hidden /> {t.downloadPdf}
          </a>
        </span>
      </figcaption>
      <object data={`${file.src}#view=FitH`} type="application/pdf" aria-label={file.name} className="hidden h-[75vh] w-full md:block">
        <p className="p-4 text-sm">
          {t.pdfFallback}{' '}
          <a href={file.src} className="text-brand-dark underline">
            {file.name}
          </a>
        </p>
      </object>
    </figure>
  );
}
