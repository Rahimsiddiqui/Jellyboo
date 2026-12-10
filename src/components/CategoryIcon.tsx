import {
  Briefcase,
  Code2,
  Database,
  FileArchive,
  FileText,
  Film,
  Image,
  Palette,
  Share2,
  ShieldCheck,
  Sparkles,
  Type,
  Wrench,
} from 'lucide-react';

interface CategoryIconProps {
  category: string;
  className?: string;
}

export function CategoryIcon({ category, className = 'w-4 h-4' }: CategoryIconProps) {
  switch (category) {
    case 'images':
      return <Image className={className} />;
    case 'pdf':
      return <FileText className={className} />;
    case 'data':
      return <Database className={className} />;
    case 'developer':
      return <Code2 className={className} />;
    case 'text':
      return <Type className={className} />;
    case 'design':
      return <Palette className={className} />;
    case 'career':
      return <Sparkles className={className} />;
    case 'files':
      return <FileArchive className={className} />;
    case 'utilities':
      return <Wrench className={className} />;
    case 'business':
      return <Briefcase className={className} />;
    case 'social':
      return <Share2 className={className} />;
    case 'security':
      return <ShieldCheck className={className} />;
    case 'media':
      return <Film className={className} />;
    default:
      return <Wrench className={className} />;
  }
}

export function getCategoryTint(category: string): string {
  switch (category) {
    case 'images':
    case 'design':
    case 'text':
    case 'media':
      return 'text-jk-category-make bg-jk-category-make-subtle';
    case 'pdf':
    case 'files':
      return 'text-jk-category-documents bg-jk-category-documents-subtle';
    case 'data':
    case 'developer':
      return 'text-jk-category-code bg-jk-category-code-subtle';
    case 'business':
    case 'career':
    case 'social':
      return 'text-jk-category-work bg-jk-category-work-subtle';
    case 'utilities':
    case 'security':
      return 'text-jk-category-system bg-jk-category-system-subtle';
    default:
      return 'text-jk-category-system bg-jk-category-system-subtle';
  }
}
