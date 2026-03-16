import { motion } from 'framer-motion';
import { Hash, Type, Calendar, TrendingUp, Layers } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import type { ColumnInfo } from '@/lib/csv-utils';

const typeIcons: Record<string, React.ElementType> = {
  numeric: Hash,
  categorical: Type,
  date: Calendar,
};

const classColors: Record<string, string> = {
  measure: 'default',
  dimension: 'secondary',
  time: 'outline',
};

interface SchemaTableProps {
  columns: ColumnInfo[];
  rowCount: number;
}

export default function SchemaTable({ columns, rowCount }: SchemaTableProps) {
  return (
    <motion.div
      className="glass-card rounded-xl overflow-hidden"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.1 }}
    >
      <div className="p-4 border-b border-border flex items-center gap-2">
        <Layers className="h-5 w-5 text-primary" />
        <span className="font-display font-semibold">Schema Detection</span>
        <Badge variant="secondary" className="ml-auto">{rowCount.toLocaleString()} rows</Badge>
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Column</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Class</TableHead>
            <TableHead>Unique</TableHead>
            <TableHead>Null %</TableHead>
            <TableHead>Sample</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {columns.map((col, i) => {
            const Icon = typeIcons[col.type] || Type;
            return (
              <TableRow key={col.name}>
                <TableCell className="font-medium flex items-center gap-2">
                  <Icon className="h-4 w-4 text-muted-foreground" />
                  {col.name}
                </TableCell>
                <TableCell>{col.type}</TableCell>
                <TableCell>
                  <Badge variant={classColors[col.classification] as any}>{col.classification}</Badge>
                </TableCell>
                <TableCell>{col.uniqueCount}</TableCell>
                <TableCell>
                  <span className={col.nullPercent > 10 ? 'text-destructive font-semibold' : ''}>
                    {col.nullPercent}%
                  </span>
                </TableCell>
                <TableCell className="text-xs text-muted-foreground max-w-[200px] truncate">
                  {col.sample.join(', ')}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </motion.div>
  );
}
