import { ArrowLeft, ArrowUpRight, Star } from 'lucide-react';
import { getCategoryById, getToolsByCategory, type Lang } from '../data/catalog';
import { tr, UI_COPY } from '../data/i18n';
import { CategoryIcon, getCategoryTint } from './CategoryIcon';

interface CategoryToolsPageProps {
  categoryId: string;
  lang: Lang;
  favoriteSlugs: string[];
  onNavigateHome: () => void;
  onSelectTool: (slug: string) => void;
  onToggleFavorite: (slug: string) => void;
}

export function CategoryToolsPage({
  categoryId,
  lang,
  favoriteSlugs,
  onNavigateHome,
  onSelectTool,
  onToggleFavorite,
}: CategoryToolsPageProps) {
  const category = getCategoryById(categoryId);
  if (!category) return null;

  const copy = UI_COPY[lang];
  const tools = getToolsByCategory(category.id);

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-8 py-8 sm:py-12">
      <button
        type="button"
        onClick={onNavigateHome}
        className="inline-flex items-center gap-2 text-sm font-medium text-jk-muted hover:text-jk-brand transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        {copy.home}
      </button>

      <header className="mt-6 mb-8 flex items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <span className={`inline-flex h-12 w-12 items-center justify-center rounded-xl shrink-0 ${getCategoryTint(category.id)}`}>
            <CategoryIcon category={category.id} className="w-6 h-6" />
          </span>
          <div>
            <p className="text-xs font-medium text-jk-muted">
              {tr(lang, 'Tool category', '工具分类')}
            </p>
            <h1 className="font-display text-3xl font-bold text-jk-primary tracking-tight mt-0.5">
              {category.name[lang]}
            </h1>
            <p className="text-sm text-jk-secondary dark:text-jk-muted mt-1">
              {category.desc[lang]}
            </p>
          </div>
        </div>
        <span className="text-xs font-mono tabular-nums text-jk-muted shrink-0">
          {tools.length} {copy.statTools.toLowerCase()}
        </span>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {tools.map((tool) => {
          const isFavorite = favoriteSlugs.includes(tool.slug);
          return (
            <article
              key={tool.slug}
              className="group relative rounded-2xl border border-jk-subtle bg-jk-surface p-5 hover:border-jk-brand/70 focus-within:border-jk-brand/70 transition-colors flex flex-col justify-between gap-4"
            >
              <button
                type="button"
                onClick={() => onSelectTool(tool.slug)}
                className="absolute inset-0 z-0 rounded-2xl"
                aria-label={`${copy.openTool}: ${tool.title[lang]}`}
              />
              <div className="relative z-10 space-y-2 pointer-events-none">
                <h2 className="font-display text-base font-bold text-jk-primary group-hover:text-jk-brand transition-colors">
                  {tool.title[lang]}
                </h2>
                <p className="text-sm text-jk-secondary dark:text-jk-muted leading-relaxed mt-2">
                  {tool.desc[lang]}
                </p>
              </div>
              <div className="relative z-10 pointer-events-none pt-2 border-t border-jk-subtle dark:border-jk-subtle/80 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-jk-brand">
                  {copy.openTool}
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </span>
                <button
                  type="button"
                  onClick={() => onToggleFavorite(tool.slug)}
                  aria-label={`${isFavorite ? copy.favoriteRemove : copy.favoriteAdd}: ${tool.title[lang]}`}
                  aria-pressed={isFavorite}
                  className={`pointer-events-auto inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                    isFavorite
                      ? 'text-jk-brand'
                      : 'text-jk-muted hover:text-jk-brand'
                  }`}
                >
                  <Star className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
