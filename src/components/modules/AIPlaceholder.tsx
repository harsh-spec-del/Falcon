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
        <div className="h-1.5 w-full bg-[#A84A71]" />
        <div className="px-8 py-14">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#FBC3A2] bg-[#FCECF0] text-[#A84A71]">
            <Network className="h-7 w-7" />
          </div>
          <div className="mt-5">
            <Eyebrow dotColor="#6366F1">Module Placeholder</Eyebrow>
          </div>
          <h2 className="font-display mt-2 text-2xl font-bold text-[#2C1421]">
            AI Investigation & Service Map
          </h2>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#64748B]">
            This module is intentionally left as a navigation placeholder. Its internal UI is being built separately by another team member.
          </p>

          <div className="mx-auto mt-6 inline-flex items-center gap-2 rounded-full border border-[#F2DFD5] bg-[#FDF1E8] px-4 py-2 text-xs font-medium text-[#475569]">
            <Users className="h-3.5 w-3.5 text-[#A84A71]" />
            Integration slot reserved in FALCON sidebar navigation
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('incidents-logs')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#A84A71] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#8C385B] transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Incidents & Logs
            </button>
            <button
              type="button"
              onClick={() => onNavigate('overview')}
              className="inline-flex items-center gap-2 rounded-xl border border-[#E6C7BA] bg-white px-4 py-2.5 text-xs font-semibold text-[#2C1421] hover:border-[#A84A71] hover:text-[#A84A71] transition-colors cursor-pointer"
            >
              Go to Overview
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
