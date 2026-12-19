import { ArrowLeft, Network, Users } from 'lucide-react';
import type { NavModule } from '../../types/falcon';
import { Eyebrow } from '../ui/Primitives';

/**
 * Navigation placeholder ONLY.
 * Per project scope, the internal UI for AI Investigation & Service Map is owned by another team member
 * and intentionally NOT designed here.
 */
export function AIPlaceholder({
  onNavigate,
}: {
  onNavigate: (mod: NavModule) => void;
}) {
  return (
    <div className="mx-auto max-w-2xl py-10">
      <div className="card-surface overflow-hidden text-center">
        <div className="h-1.5 w-full bg-[#0038FF]" />
        <div className="px-8 py-14">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#C7D7FE] bg-[#EBF0FF] text-[#0038FF]">
            <Network className="h-7 w-7" />
          </div>
          <div className="mt-5">
            <Eyebrow dotColor="#6366F1">Module Placeholder</Eyebrow>
          </div>
          <h2 className="font-display mt-2 text-2xl font-bold text-[#0D121F]">
            AI Investigation & Service Map
          </h2>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#64748B]">
            This module is intentionally left as a navigation placeholder. Its internal UI is being built separately by another team member.
          </p>

          <div className="mx-auto mt-6 inline-flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2 text-xs font-medium text-[#475569]">
            <Users className="h-3.5 w-3.5 text-[#0038FF]" />
            Integration slot reserved in FALCON sidebar navigation
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('incidents-logs')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0038FF] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#002ED6] transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Incidents & Logs
            </button>
            <button
              type="button"
              onClick={() => onNavigate('overview')}
              className="inline-flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2.5 text-xs font-semibold text-[#0D121F] hover:border-[#0038FF] hover:text-[#0038FF] transition-colors cursor-pointer"
            >
              Go to Overview
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
