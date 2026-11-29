import React, { useState } from 'react';
import { ProjectShard } from '../types';
import { ExternalLink, RotateCw } from 'lucide-react';
import { DEFAULT_CARD_IMAGES, FALLBACK_CARD_IMAGE } from '../backend/projectStorage';
import { ProjectIcon, DEFAULT_CARD_ICON_BY_ID, DEFAULT_CARD_ICON_BY_INDEX } from '../components/ProjectIcon';

interface MobileProjectCardsProps {
  projects: ProjectShard[];
  onSelectProject: (
    project: ProjectShard,
    rect?: DOMRect,
    clickPoint?: { x: number; y: number }
  ) => void;
}

interface MobileCardItemProps {
  project: ProjectShard;
  index: number;
  onOpenDetails: (e: React.MouseEvent<HTMLElement>) => void;
}

const MobileCardItem: React.FC<MobileCardItemProps> = ({
  project,
  index,
  onOpenDetails,
}) => {
  const [flipped, setFlipped] = useState(false);

  const imageSrc =
    project.cardImageUrl || DEFAULT_CARD_IMAGES[project.id] || FALLBACK_CARD_IMAGE;

  const iconName =
    project.cardIcon ||
    DEFAULT_CARD_ICON_BY_ID[project.id] ||
    DEFAULT_CARD_ICON_BY_INDEX[index % DEFAULT_CARD_ICON_BY_INDEX.length] ||
    'Sparkles';

  const codeNumber = project.projectCode || 880 + index;

  return (
    <div
      className="relative w-full h-[220px] select-none [perspective:1000px]"
      onClick={() => setFlipped((prev) => !prev)}
      role="button"
      tabIndex={0}
      aria-pressed={flipped}
      aria-label={project.title}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setFlipped((prev) => !prev);
        }
      }}
    >
      <div
        className="relative w-full h-full rounded-[18px] transition-transform duration-500 ease-out [transform-style:preserve-3d] will-change-transform"
        style={{
          transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
        }}
      >
        {/* ==================== MOBILE CARD FRONT ==================== */}
        <div className="absolute inset-0 rounded-[18px] overflow-hidden border border-purple-500/25 bg-[#06020d] shadow-[0_8px_24px_rgba(0,0,0,0.75)] [backface-visibility:hidden] [-webkit-backface-visibility:hidden]">
          <img
            src={imageSrc}
            alt={project.title}
            className="absolute inset-0 w-full h-full object-cover pointer-events-none"
            draggable={false}
          />

          {/* Dark Obsidian Vignette Overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#020005]/95 via-[#020005]/45 to-transparent pointer-events-none" />
          <div className="absolute inset-0 bg-purple-950/20 pointer-events-none" />

          {/* Top Icon & Project Code */}
          <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between pointer-events-none">
            <div className="w-7 h-7 rounded-xl bg-black/80 border border-purple-500/40 flex items-center justify-center shadow-[0_0_10px_rgba(168,85,247,0.35)]">
              <ProjectIcon
                name={iconName}
                className="w-3.5 h-3.5 text-purple-200 drop-shadow-[0_0_6px_rgba(192,132,252,0.85)]"
              />
            </div>

            <span className="text-[10px] font-mono tracking-wider text-purple-200/90 bg-black/65 px-2 py-0.5 rounded-md border border-purple-800/50">
              #{codeNumber}
            </span>
          </div>

          {/* Bottom Title & English Tag */}
          <div className="absolute bottom-2.5 left-2.5 right-2.5 text-right pointer-events-none">
            <span className="text-[9px] font-mono tracking-wider text-purple-300/80 uppercase block truncate drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
              {project.titleEn}
            </span>
            <h3
              className="text-sm font-bold text-white tracking-tight mt-0.5 truncate drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]"
              style={{ fontFamily: "'Cairo', sans-serif" }}
            >
              {project.title}
            </h3>
          </div>
        </div>

        {/* ==================== MOBILE CARD BACK ==================== */}
        <div
          className="absolute inset-0 rounded-[18px] overflow-hidden border border-purple-500/35 bg-gradient-to-br from-[#0c051a] via-[#05020c] to-[#020005] shadow-[0_8px_24px_rgba(0,0,0,0.8)] p-2.5 flex flex-col justify-between text-right [backface-visibility:hidden] [-webkit-backface-visibility:hidden] [transform:rotateY(180deg)]"
          aria-hidden={!flipped}
        >
          {/* Top Row: Code + English Name (Single Line, Zero Wrap) */}
          <div className="flex items-center justify-between gap-1.5 shrink-0">
            <span className="text-[9px] font-mono tracking-wider text-purple-300 bg-purple-950/75 px-1.5 py-0.5 rounded-md border border-purple-700/50 whitespace-nowrap shrink-0">
              #{codeNumber}
            </span>
            <div className="flex items-center gap-1 min-w-0">
              <span className="text-[9px] font-mono text-slate-300/80 truncate uppercase">
                {project.titleEn}
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-purple-400 shrink-0 shadow-[0_0_6px_#c084fc]" />
            </div>
          </div>

          {/* Middle Content: Title + Concise Description + Single-Row Tags */}
          <div className="my-auto py-1 min-h-0 overflow-hidden flex flex-col justify-center">
            <h4
              className="text-white font-bold text-xs leading-snug truncate mb-1"
              style={{ fontFamily: "'Cairo', sans-serif" }}
            >
              {project.title}
            </h4>
            <p
              className="text-slate-300/85 text-[10px] leading-snug line-clamp-2"
              style={{ fontFamily: "'Cairo', sans-serif" }}
            >
              {project.tagline || project.description}
            </p>

            {project.tags && project.tags.length > 0 && (
              <div className="flex flex-nowrap items-center gap-1 mt-1.5 justify-end overflow-hidden">
                {project.tags.slice(0, 2).map((tag, i) => (
                  <span
                    key={i}
                    className="text-[8px] font-mono px-1.5 py-0.5 rounded-full bg-purple-900/45 text-purple-200 border border-purple-700/35 truncate max-w-[72px]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Bottom Bar: Always-Visible Details Button + Flip Hint */}
          <div className="shrink-0 pt-1.5 border-t border-purple-900/35 flex items-center justify-between gap-1.5">
            <span
              className="text-[9px] text-purple-300/60 flex items-center gap-0.5 shrink-0"
              style={{ fontFamily: "'Cairo', sans-serif" }}
            >
              <RotateCw className="w-2.5 h-2.5" />
            </span>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenDetails(e);
              }}
              className="flex-1 py-1.5 px-2.5 rounded-lg bg-gradient-to-r from-purple-600 to-fuchsia-600 active:scale-95 text-white text-[11px] font-bold shadow-[0_0_12px_rgba(168,85,247,0.45)] transition-all flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
              style={{ fontFamily: "'Cairo', sans-serif" }}
            >
              <span>{project.backCtaLabel || 'عرض التفاصيل'}</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const MobileProjectCards: React.FC<MobileProjectCardsProps> = ({
  projects,
  onSelectProject,
}) => {
  const visibleProjects = projects.filter((project) => !project.hidden);

  return (
    <section
      className="relative z-10 w-full px-3 py-2 select-none"
      id="obsidian-mobile-project-grid"
    >
      <div className="grid grid-cols-2 gap-3 w-full">
        {visibleProjects.map((project, index) => (
          <MobileCardItem
            key={project.id}
            project={project}
            index={index}
            onOpenDetails={(e) => {
              const cardEl = (e.currentTarget.closest('[role="button"]') ||
                e.currentTarget) as HTMLElement;
              const rect = cardEl.getBoundingClientRect();
              const clickPoint = {
                x: e.clientX || rect.left + rect.width / 2,
                y: e.clientY || rect.top + rect.height / 2,
              };
              onSelectProject(project, rect, clickPoint);
            }}
          />
        ))}
      </div>
    </section>
  );
};
