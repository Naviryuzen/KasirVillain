import { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface ResponsiveLayoutProps {
  children: ReactNode;
  className?: string;
  container?: boolean;
}

export function ResponsiveLayout({
  children,
  className,
  container = true
}: ResponsiveLayoutProps) {
  return (
    <div className={cn(
      'min-h-screen bg-background w-full overflow-hidden',
      container && 'responsive-container mx-auto',
      className
    )}>
      {children}
    </div>
  );
}

interface ResponsivePageHeaderProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
}

export function ResponsivePageHeader({ 
  title, 
  description, 
  actions, 
  className 
}: ResponsivePageHeaderProps) {
  return (
    <div className={cn(
      'flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 py-2 sm:py-4',
      className
    )}>
      <div className="min-w-0 flex-1">
        <h1 className="responsive-text text-lg sm:text-xl md:text-2xl lg:text-3xl font-bold tracking-tight">
          {title}
        </h1>
        {description && (
          <p className="responsive-text mt-1 text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-shrink-0 items-center gap-2">
          {actions}
        </div>
      )}
    </div>
  );
}

interface ResponsiveSectionProps {
  title?: string;
  description?: string;
  children: ReactNode;
  className?: string;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

export function ResponsiveSection({ 
  title, 
  description, 
  children, 
  className,
  padding = 'md'
}: ResponsiveSectionProps) {
  const paddingClass = {
    none: '',
    sm: 'p-2 sm:p-3',
    md: 'p-3 sm:p-4 md:p-6',
    lg: 'p-4 sm:p-6 md:p-8'
  }[padding];

  return (
    <div className={cn('space-y-4', className)}>
      {title && (
        <div className="px-2 sm:px-0">
          <h2 className="responsive-text text-lg sm:text-xl font-semibold">
            {title}
          </h2>
          {description && (
            <p className="responsive-text mt-1 text-muted-foreground">
              {description}
            </p>
          )}
        </div>
      )}
      <div className={paddingClass}>
        {children}
      </div>
    </div>
  );
}

interface ResponsiveGridProps {
  children: ReactNode;
  cols?: 1 | 2 | 3 | 4 | 5 | 6;
  gap?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function ResponsiveGrid({
  children,
  cols = 4,
  gap = 'md',
  className
}: ResponsiveGridProps) {
  const gridClass = {
    1: 'grid-cols-1',
    2: 'grid-cols-1 sm:grid-cols-2',
    3: 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3',
    4: 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4',
    5: 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5',
    6: 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6'
  }[cols];

  const gapClass = {
    sm: 'gap-2 sm:gap-3',
    md: 'gap-2 sm:gap-3 md:gap-4',
    lg: 'gap-3 sm:gap-4 md:gap-6'
  }[gap];

  return (
    <div className={cn('grid', gridClass, gapClass, className)}>
      {children}
    </div>
  );
}

interface ResponsiveCardProps {
  children: ReactNode;
  className?: string;
  padding?: 'sm' | 'md' | 'lg';
}

export function ResponsiveCard({ 
  children, 
  className,
  padding = 'md'
}: ResponsiveCardProps) {
  const paddingClass = {
    sm: 'p-2 sm:p-3',
    md: 'p-3 sm:p-4 md:p-6',
    lg: 'p-4 sm:p-6 md:p-8'
  }[padding];

  return (
    <div className={cn(
      'responsive-card bg-card text-card-foreground rounded-lg border shadow-sm',
      paddingClass,
      className
    )}>
      {children}
    </div>
  );
}

interface ResponsiveTableProps {
  children: ReactNode;
  className?: string;
}

export function ResponsiveTable({ children, className }: ResponsiveTableProps) {
  return (
    <div className={cn('responsive-table-container w-full', className)}>
      <table className="w-full caption-bottom text-sm">
        {children}
      </table>
    </div>
  );
}

interface ResponsiveDialogProps {
  children: ReactNode;
  className?: string;
}

export function ResponsiveDialog({ children, className }: ResponsiveDialogProps) {
  return (
    <div className={cn('responsive-dialog', className)}>
      {children}
    </div>
  );
}
