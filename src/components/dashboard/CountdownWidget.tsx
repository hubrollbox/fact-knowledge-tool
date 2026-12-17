import { useEffect, useMemo, useState } from 'react';
import { CalendarClock, Trash2, Pencil } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type CountdownMode = 'finished' | 'countup';
export type CountdownVariant = 'compact' | 'medium' | 'hero';

export interface CountdownSettings {
  colorTheme: string;
  showSeconds: boolean;
  modeAfterEnd: CountdownMode;
  systemEvent?: string;
}

export interface CountdownEvent {
  id: string;
  title: string;
  target_date: string;
  settings: CountdownSettings;
}

interface CountdownWidgetProps {
  event: CountdownEvent;
  variant?: CountdownVariant;
  onEdit?: (event: CountdownEvent) => void;
  onDelete?: (event: CountdownEvent) => void;
}

interface TimeLeft {
  value: number;
  label: string;
  max: number;
  ended: boolean;
}

const variantStyles: Record<CountdownVariant, string> = {
  compact: 'min-h-[135px]',
  medium: 'min-h-[160px]',
  hero: 'min-h-[180px] col-span-full',
};

const circleSizeStyles: Record<CountdownVariant, string> = {
  compact: 'h-14 w-14',
  medium: 'h-16 w-16',
  hero: 'h-20 w-20',
};

function calculateTimeLeft(targetDate: string, showSeconds: boolean, modeAfterEnd: CountdownMode): TimeLeft {
  const delta = new Date(targetDate).getTime() - Date.now();
  if (delta <= 0 && modeAfterEnd === 'finished') {
    return { value: 0, label: 'Terminado', max: 1, ended: true };
  }

  const absoluteDelta = Math.abs(delta);
  const totalDays = absoluteDelta / 86400000;
  const totalHours = absoluteDelta / 3600000;
  const totalMinutes = absoluteDelta / 60000;

  if (totalDays >= 7) {
    return { value: Math.floor(totalDays / 7), label: 'Semanas', max: 52, ended: delta <= 0 };
  }
  if (totalDays >= 1) {
    return { value: Math.floor(totalDays), label: 'Dias', max: 7, ended: delta <= 0 };
  }
  if (totalHours >= 1) {
    return { value: Math.floor(totalHours), label: 'Horas', max: 24, ended: delta <= 0 };
  }
  if (totalMinutes >= 1 || !showSeconds) {
    return { value: Math.floor(totalMinutes), label: 'Minutos', max: 60, ended: delta <= 0 };
  }
  return { value: Math.floor(absoluteDelta / 1000), label: 'Segundos', max: 60, ended: delta <= 0 };
}

function useCountdown(targetDate: string, showSeconds: boolean, modeAfterEnd: CountdownMode) {
  const [tick, setTick] = useState(() => Date.now());

  useEffect(() => {
    setTick(Date.now());
    const intervalMs = showSeconds ? 1000 : 60000;
    const interval = window.setInterval(() => setTick(Date.now()), intervalMs);
    return () => window.clearInterval(interval);
  }, [showSeconds, targetDate]);

  return useMemo(() => {
    void tick;
    return calculateTimeLeft(targetDate, showSeconds, modeAfterEnd);
  }, [modeAfterEnd, showSeconds, targetDate, tick]);
}

function CircularUnit({
  label,
  value,
  max,
  color,
  variant,
}: {
  label: string;
  value: number;
  max: number;
  color: string;
  variant: CountdownVariant;
}) {
  const progress = Math.max(0, Math.min(100, (value / max) * 100));

  return (
    <div className="text-center space-y-1">
      <div
        className={cn('rounded-full grid place-items-center border border-border/50', circleSizeStyles[variant])}
        style={{
          background: `conic-gradient(${color} ${progress}%, hsl(var(--muted)) ${progress}% 100%)`,
        }}
      >
        <div className="h-[80%] w-[80%] rounded-full bg-background grid place-items-center">
          <p className="font-bold text-foreground tabular-nums text-base">{value.toString().padStart(2, '0')}</p>
        </div>
      </div>
      <p className="text-[10px] text-muted-foreground uppercase tracking-wide">{label}</p>
    </div>
  );
}

export function CountdownWidget({ event, variant = 'medium', onEdit, onDelete }: CountdownWidgetProps) {
  const time = useCountdown(event.target_date, event.settings.showSeconds, event.settings.modeAfterEnd);

  const accentStyle = useMemo(
    () => ({
      borderColor: event.settings.colorTheme,
      background: `${event.settings.colorTheme}12`,
    }),
    [event.settings.colorTheme],
  );

  return (
    <Card className={cn('border-l-4 transition-all', variantStyles[variant])} style={accentStyle}>
      <CardHeader className="pb-2 pt-3 px-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="text-sm font-semibold leading-tight">{event.title}</CardTitle>
            <p className="text-[11px] text-muted-foreground mt-1 flex items-center gap-1">
              <CalendarClock className="h-3 w-3" />
              {new Date(event.target_date).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' })}
            </p>
          </div>
          <div className="flex items-center gap-1">
            {onEdit && <Button variant="ghost" size="icon" onClick={() => onEdit(event)}><Pencil className="h-4 w-4" /></Button>}
            {onDelete && <Button variant="ghost" size="icon" onClick={() => onDelete(event)}><Trash2 className="h-4 w-4" /></Button>}
          </div>
        </div>
      </CardHeader>
      <CardContent className="px-3 pb-3">
        <div className="flex flex-wrap items-center gap-3">
          <CircularUnit label={time.label} value={time.value} max={time.max} color={event.settings.colorTheme} variant={variant} />
          <Badge variant={time.ended ? 'secondary' : 'default'} className="ml-auto">
            {time.ended
              ? event.settings.modeAfterEnd === 'countup' ? 'A contar desde o fim' : 'Terminado'
              : 'A decorrer'}
          </Badge>
        </div>
      </CardContent>
    </Card>
  );
}
