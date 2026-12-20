import { useState } from 'react';
import { Check, Download, FileText, Info } from 'lucide-react';
import type { InvestigationResult } from '../../../../types/agent';
import { EmptyState } from '../../../ui/Primitives';
import { MarkdownReport } from '../MarkdownReport';
import { InvestigationStatusBadge } from '../ui';

function safeFilenamePart(value: string): string {
  const cleaned = value.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
  return cleaned || 'investigation';
}

export function ReportTab({
  result,
  markdown,
}: {
  result: InvestigationResult;
  markdown: string;
}) {
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);
  const filename = `investigation-${safeFilenamePart(result.investigation_id)}.md`;
  const hasMarkdown = markdown.trim().length > 0;

  const handleDownload = () => {
    if (!hasMarkdown) return;
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setDownloadNotice(`Download triggered: ${filename}`);
  };

  return (
    <div className="space-y-4" data-testid="tab-report">
      <section className="card-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#C7D7FE] bg-[#EBF0FF] text-[#0038FF]">
              <FileText className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="eyebrow text-[#0038FF]">Investigation Report</p>
              <h2 className="font-display mt-1 text-lg font-bold text-[#0D121F]">
                Deterministic Markdown Report
              </h2>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <InvestigationStatusBadge status={result.status} />
                <span className="font-mono-tabular text-[10.5px] text-[#64748B]">
                  {result.investigation_id} · {markdown.length.toLocaleString('en-US')} characters
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-start gap-1.5 sm:items-end">
            <button
              type="button"
              onClick={handleDownload}
              disabled={!hasMarkdown}
              data-testid="download-report-md"
              className="inline-flex items-center gap-2 rounded-xl bg-[#0038FF] px-4 py-2.5 text-xs font-semibold text-white shadow-[0_8px_20px_-8px_rgba(0,56,255,0.8)] transition-colors hover:bg-[#002ED6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0038FF]/40 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-[#CBD5E1] disabled:shadow-none cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Download .md
            </button>
            {downloadNotice && (
              <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-[#047857]" role="status" aria-live="polite">
                <Check className="h-3 w-3" />
                {downloadNotice}
              </span>
            )}
          </div>
        </div>

        <p className="mt-3 flex items-start gap-2 rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] px-3.5 py-2.5 text-[11.5px] leading-relaxed text-[#475569]">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0038FF]" />
          This tab renders the exact <code className="font-mono-tabular rounded bg-white px-1 py-0.5 text-[10.5px]">report_markdown</code>{' '}
          string returned by Team B — the UI does not generate, rewrite, or fill in report content. The existing Reports
          module and its PDF export are unchanged.
        </p>
      </section>

      <section className="card-surface p-5 sm:p-7">
        {hasMarkdown ? (
          <MarkdownReport markdown={markdown} />
        ) : (
          <EmptyState
            title="No report Markdown returned"
            description="The adapter returned an empty report_markdown value. No report content is fabricated by the UI."
          />
        )}
      </section>
    </div>
  );
}
