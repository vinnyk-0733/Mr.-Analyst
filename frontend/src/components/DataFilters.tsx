import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Filter, X, CalendarIcon } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Calendar } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import type { ColumnInfo } from '@/lib/csv-utils';

export interface FilterState {
  dateRange: { from?: Date; to?: Date };
  dateColumn: string | null;
  categories: Record<string, string[]>; // column -> selected values
}

interface DataFiltersProps {
  columns: ColumnInfo[];
  data: Record<string, any>[];
  filters: FilterState;
  onChange: (filters: FilterState) => void;
}

export function getInitialFilters(): FilterState {
  return { dateRange: {}, dateColumn: null, categories: {} };
}

export function applyFilters(data: Record<string, any>[], filters: FilterState): Record<string, any>[] {
  let filtered = data;

  // Date range filter
  if (filters.dateColumn && (filters.dateRange.from || filters.dateRange.to)) {
    filtered = filtered.filter(row => {
      const val = row[filters.dateColumn!];
      if (!val) return false;
      const d = new Date(val);
      if (isNaN(d.getTime())) return false;
      if (filters.dateRange.from && d < filters.dateRange.from) return false;
      if (filters.dateRange.to && d > filters.dateRange.to) return false;
      return true;
    });
  }

  // Category filters
  for (const [col, selected] of Object.entries(filters.categories)) {
    if (selected.length > 0) {
      filtered = filtered.filter(row => selected.includes(String(row[col])));
    }
  }

  return filtered;
}

export default function DataFilters({ columns, data, filters, onChange }: DataFiltersProps) {
  const [expanded, setExpanded] = useState(true);

  const dateColumns = useMemo(() => columns.filter(c => c.type === 'date'), [columns]);
  const catColumns = useMemo(() => columns.filter(c => c.type === 'categorical'), [columns]);

  // Auto-select first date column if none selected
  const activeDateCol = filters.dateColumn ?? (dateColumns.length > 0 ? dateColumns[0].name : null);

  // Get unique values for each categorical column
  const catValues = useMemo(() => {
    const map: Record<string, string[]> = {};
    catColumns.forEach(col => {
      const unique = [...new Set(data.map(r => String(r[col.name])).filter(Boolean))].sort();
      map[col.name] = unique;
    });
    return map;
  }, [data, catColumns]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.dateRange.from || filters.dateRange.to) count++;
    Object.values(filters.categories).forEach(v => { if (v.length > 0) count++; });
    return count;
  }, [filters]);

  const toggleCategory = (col: string, val: string) => {
    const current = filters.categories[col] || [];
    const next = current.includes(val)
      ? current.filter(v => v !== val)
      : [...current, val];
    onChange({ ...filters, categories: { ...filters.categories, [col]: next } });
  };

  const clearAll = () => onChange(getInitialFilters());

  return (
    <motion.div
      className="glass-card rounded-xl p-4 mb-6"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setExpanded(!expanded)}
            className="flex items-center gap-2 text-sm font-semibold font-display hover:text-primary transition-colors"
          >
            <Filter className="h-4 w-4" />
            Filters
            {activeFilterCount > 0 && (
              <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                {activeFilterCount}
              </Badge>
            )}
          </button>
          {activeFilterCount > 0 && (
            <span className="text-xs text-muted-foreground">
              Showing <span className="font-semibold text-foreground">{applyFilters(data, filters).length}</span> of <span className="font-semibold text-foreground">{data.length}</span> rows
            </span>
          )}
        </div>
        {activeFilterCount > 0 && (
          <Button variant="ghost" size="sm" onClick={clearAll} className="text-xs h-7">
            <X className="h-3 w-3 mr-1" /> Clear all
          </Button>
        )}
      </div>

      {expanded && (
        <motion.div
          className="space-y-4"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          transition={{ duration: 0.2 }}
        >
          {/* Date Range Picker */}
          {dateColumns.length > 0 && (
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-2 block">
                Date Range {activeDateCol && <span className="text-foreground">({activeDateCol})</span>}
              </label>
              <div className="flex flex-wrap gap-2">
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className={cn(
                        "w-[150px] justify-start text-left text-xs h-8",
                        !filters.dateRange.from && "text-muted-foreground"
                      )}
                    >
                      <CalendarIcon className="h-3 w-3 mr-1.5" />
                      {filters.dateRange.from ? format(filters.dateRange.from, "MMM yyyy") : "From"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={filters.dateRange.from}
                      onSelect={(date) =>
                        onChange({
                          ...filters,
                          dateColumn: activeDateCol,
                          dateRange: { ...filters.dateRange, from: date || undefined },
                        })
                      }
                      initialFocus
                      className={cn("p-3 pointer-events-auto")}
                    />
                  </PopoverContent>
                </Popover>

                <span className="self-center text-xs text-muted-foreground">→</span>

                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className={cn(
                        "w-[150px] justify-start text-left text-xs h-8",
                        !filters.dateRange.to && "text-muted-foreground"
                      )}
                    >
                      <CalendarIcon className="h-3 w-3 mr-1.5" />
                      {filters.dateRange.to ? format(filters.dateRange.to, "MMM yyyy") : "To"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={filters.dateRange.to}
                      onSelect={(date) =>
                        onChange({
                          ...filters,
                          dateColumn: activeDateCol,
                          dateRange: { ...filters.dateRange, to: date || undefined },
                        })
                      }
                      initialFocus
                      className={cn("p-3 pointer-events-auto")}
                    />
                  </PopoverContent>
                </Popover>
              </div>
            </div>
          )}

          {/* Categorical Filters */}
          {catColumns.map(col => (
            <div key={col.name}>
              <label className="text-xs font-medium text-muted-foreground mb-2 block capitalize">
                {col.name.replace(/_/g, ' ')}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {(catValues[col.name] || []).map(val => {
                  const selected = (filters.categories[col.name] || []).includes(val);
                  return (
                    <button
                      key={val}
                      onClick={() => toggleCategory(col.name, val)}
                      className={cn(
                        "px-2.5 py-1 rounded-full text-xs font-medium border transition-all duration-200",
                        selected
                          ? "bg-primary text-primary-foreground border-primary shadow-sm shadow-primary/20"
                          : "bg-secondary/50 text-muted-foreground border-border hover:border-primary/40 hover:text-foreground"
                      )}
                    >
                      {val}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </motion.div>
      )}
    </motion.div>
  );
}
