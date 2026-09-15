import { Award } from "@/components/icons";
import { Card, CardContent } from "@/components/ui/card";
import type { Progress, EarnedBadge } from "@/lib/data/gamification";

const XP_ICON = "https://res.cloudinary.com/dqkt0g0he/image/upload/v1784614860/xp_l9spmi.png";

/** Your progress: level bar + earned badges shelf (FE-P5-01). */
export function ProgressCard({
  progress,
  badges,
}: {
  progress: Progress;
  badges: EarnedBadge[];
}) {
  const { level } = progress;
  const span = level.xpIntoLevel + level.xpForNext;
  const pct = span > 0 ? Math.round((level.xpIntoLevel / span) * 100) : 0;

  return (
    <Card className="mb-6">
      <CardContent className="p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={XP_ICON} alt="" className="h-11 w-11 shrink-0 object-contain" aria-hidden />
            <div>
              <p className="text-sm text-muted-foreground">Your progress</p>
              <p className="text-2xl font-bold tracking-tight">
                Level {level.level}
                <span className="ml-2 text-base font-medium text-muted-foreground">
                  {progress.totalXp} XP
                </span>
              </p>
            </div>
          </div>
          <p className="text-right text-sm text-muted-foreground">
            {level.xpForNext} XP to level {level.level + 1}
          </p>
        </div>

        <div
          className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Progress to level ${level.level + 1}`}
        >
          <div
            className="h-full rounded-full bg-linear-to-r from-g-blue to-g-green transition-[width] duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>

        {badges.length > 0 ? (
          <div className="mt-4">
            <p className="mb-2 text-sm text-muted-foreground">
              Badges ({badges.length})
            </p>
            <ul className="flex flex-wrap gap-2">
              {badges.map((b) => (
                <li
                  key={b.id}
                  title={b.description ?? b.name}
                  className="flex items-center gap-1.5 rounded-full border bg-card px-3 py-1 text-sm"
                >
                  {b.icon && /^https?:\/\//.test(b.icon) ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={b.icon} alt="" className="h-6 w-6 object-contain" />
                  ) : (
                    <Award className="h-5 w-5 text-primary" aria-hidden />
                  )}
                  {b.name}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">
            Earn XP by getting assignments approved — badges unlock as you go.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
