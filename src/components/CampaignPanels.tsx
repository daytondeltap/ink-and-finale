import { X } from "lucide-react";
import devil from "@/assets/boss-devil.png";
import leshy from "@/assets/boss-leshy.png";
import gabriel from "@/assets/boss-gabriel.png";
import { CAMPAIGNS, CAMPAIGN_IDS, type CampaignId, type Encounter } from "@/lib/campaigns";

const portraits = { devil, leshy, gabriel };

export function BossPortrait({ id, featured = false, className = "" }: { id: CampaignId; featured?: boolean; className?: string }) {
  return <img className={`boss-portrait ${featured ? "boss-portrait-featured" : ""} ${className}`} src={portraits[id]} alt={CAMPAIGNS[id].boss} width={80} height={88} />;
}

export function CampaignForecast({ encounter }: { encounter: Encounter }) {
  return (
    <aside className="campaign-hud mb-4" aria-label="Next campaign boss">
      <h3 className="font-pixel text-[10px] neon-text-yellow">ROUND {encounter.round} · {encounter.name}</h3>
      <p className="mt-1 font-display text-lg">{encounter.rule}</p>
    </aside>
  );
}

export function CampaignMenu({ onStart, onClose }: {
  onStart: (id: CampaignId | null) => void;
  onClose: () => void;
}) {
  return (
    <section className="pixel-panel campaign-menu mx-auto w-full max-w-5xl p-4 sm:p-6">
      <header className="mb-4 flex items-center justify-between gap-2">
        <h2 className="font-pixel text-base neon-text-yellow">CAMPAIGNS</h2>
        <button className="pixel-btn p-2" aria-label="Close campaigns" onClick={onClose}><X size={16} /></button>
      </header>
      <p className="mb-3 font-display text-lg text-muted-foreground">Four bosses · Clear round 20 to finish · Continue your build in Endless</p>
      <div className="grid gap-3 md:grid-cols-3">
        {CAMPAIGN_IDS.map(id => {
          const path = CAMPAIGNS[id];
          return (
            <article key={id} className="campaign-card" style={{ borderTopColor: path.color }}>
              <header className="flex min-w-0 items-center gap-3">
                <BossPortrait id={id} />
                <div className="min-w-0">
                  <h3 className="font-pixel text-xs leading-relaxed" style={{ color: path.color }}>{path.name}</h3>
                  <p className="font-display text-base text-muted-foreground">{path.inspiration} · {path.boss}</p>
                </div>
              </header>
              <ol className="my-3 space-y-2 font-display text-base leading-none">
                {path.encounters.map(fight => (
                  <li key={fight.round} className="leading-snug">
                    <strong className="text-foreground">R{fight.round} · {fight.name}</strong>
                    <span className="block text-muted-foreground">{fight.rule}</span>
                  </li>
                ))}
              </ol>
              <button className="pixel-btn mt-auto w-full px-2 py-3 text-[10px]" onClick={() => onStart(id)}>
                Start {path.name}
              </button>
            </article>
          );
        })}
      </div>
      <button className="pixel-btn mt-4 px-4 py-2 text-[10px]" onClick={() => onStart(null)}>Start Endless</button>
    </section>
  );
}
