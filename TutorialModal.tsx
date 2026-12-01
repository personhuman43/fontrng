import React, { useState } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Compass,
  Sparkles,
  FlaskConical,
  Hammer,
  Shield,
  SlidersHorizontal,
  MapPin,
  Trophy,
  BookOpen,
} from 'lucide-react';

interface TutorialModalProps {
  alreadyCompleted?: boolean;
  onClose: () => void;
  onComplete: () => void;
}

interface ChapterDef {
  id: string;
  shortTitle: string;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  render: () => React.ReactNode;
}

const KeyCap: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <kbd className="inline-flex items-center justify-center px-2 py-0.5 text-[11px] font-mono-num font-bold bg-[#F4F1EA] text-[#111111] border border-[#111111]/25 rounded shadow-[0_1px_0_rgba(17,17,17,0.2)]">
    {children}
  </kbd>
);

const CalloutTip: React.FC<{ title: string; children: React.ReactNode; tone?: 'emerald' | 'amber' | 'indigo' }> = ({
  title,
  children,
  tone = 'amber',
}) => {
  const styles =
    tone === 'emerald'
      ? 'bg-emerald-50/90 border-emerald-700/25 text-emerald-950'
      : tone === 'indigo'
      ? 'bg-indigo-50/90 border-indigo-700/25 text-indigo-950'
      : 'bg-amber-50/90 border-amber-700/25 text-amber-950';
  return (
    <div className={`rounded-lg border p-3.5 text-xs leading-relaxed ${styles}`}>
      <div className="font-bold uppercase tracking-wider text-[10px] font-mono-num mb-1">{title}</div>
      <div>{children}</div>
    </div>
  );
};

const CHAPTERS: ChapterDef[] = [
  {
    id: 'basics',
    shortTitle: '1. Core Loop',
    title: 'Welcome to Font RNG',
    subtitle: 'Move your dot, roll typography from 1 in 2 to 1 in 2,500,000,000, and equip fonts that transform the entire world.',
    icon: Compass,
    render: () => (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-white border border-[#111111]/14 rounded-lg p-3.5 space-y-2">
            <div className="text-xs font-mono-num font-bold uppercase tracking-wider text-[#52525B]">
              Move Around
            </div>
            <p className="text-xs text-[#27272A] leading-relaxed">
              Use <KeyCap>W</KeyCap> <KeyCap>A</KeyCap> <KeyCap>S</KeyCap> <KeyCap>D</KeyCap> or{' '}
              <KeyCap>Arrow Keys</KeyCap>, or <strong>click / drag</strong> anywhere on the arena floor to steer your black dot.
            </p>
          </div>

          <div className="bg-white border border-[#111111]/14 rounded-lg p-3.5 space-y-2">
            <div className="text-xs font-mono-num font-bold uppercase tracking-wider text-[#52525B]">
              Roll Fonts
            </div>
            <p className="text-xs text-[#27272A] leading-relaxed">
              Press <KeyCap>Space</KeyCap> or click <strong>Roll Font</strong> at the bottom dock. Choose{' '}
              <strong>Equip</strong>, <strong>Keep</strong>, or <strong>Delete</strong> after each pull.
            </p>
          </div>

          <div className="bg-white border border-[#111111]/14 rounded-lg p-3.5 space-y-2">
            <div className="text-xs font-mono-num font-bold uppercase tracking-wider text-[#52525B]">
              Interact
            </div>
            <p className="text-xs text-[#27272A] leading-relaxed">
              Walk near an NPC, activity station, or hidden glyph and press <KeyCap>E</KeyCap>, click the prompt, or click them on screen.
            </p>
          </div>
        </div>

        <div className="bg-white border border-[#111111]/14 rounded-lg p-4 space-y-2.5">
          <h4 className="text-sm font-bold text-[#111111]">Why Fonts Matter</h4>
          <ul className="text-xs text-[#3F3F46] space-y-1.5 list-disc pl-4 leading-relaxed">
            <li>
              <strong>Live UI Transformation:</strong> Equipping any font immediately switches the game&apos;s interface typography, your floating player nametag, and your personal accent color for everyone in your server to see.
            </li>
            <li>
              <strong>8 Rarity Tiers:</strong> Pulls range from <em>Common</em> (1 in 2) through <em>Uncommon</em>, <em>Rare</em>, <em>Epic</em>, <em>Legendary</em>, <em>Mythic</em>, <em>Transcendent</em>, and <em>Apex</em> — culminating in <strong>Wingdings (1 in 2,500,000,000)</strong>, which renders genuine Wingdings symbols.
            </li>
            <li>
              <strong>3D Cutscenes &amp; Server Broadcasts:</strong> Rolling any font of <strong>1 in 1,000 or rarer</strong> triggers an interactive 3D Three.js cutscene and broadcasts your pull live across the server.
            </li>
          </ul>
        </div>

        <CalloutTip title="First 60 Seconds Checklist" tone="emerald">
          Press <KeyCap>Space</KeyCap> a few times to test your luck, grab glowing Coins and Potions near the center clearing <strong>(4000, 4000)</strong>, and claim your Day 1 streak inside <strong>Quests</strong> (top-right).
        </CalloutTip>
      </div>
    ),
  },
  {
    id: 'luck',
    shortTitle: '2. Luck & Speed',
    title: 'Luck Formula, Bonus Rolls & Speed',
    subtitle: 'Understand the exact math behind every roll and how Roll Speed accelerates your grind.',
    icon: Sparkles,
    render: () => (
      <div className="space-y-4">
        <div className="bg-[#111111] text-white rounded-lg p-4 space-y-2">
          <div className="text-[10px] font-mono-num uppercase tracking-widest text-amber-300">
            Exact Roll Luck Formula
          </div>
          <div className="text-sm sm:text-base font-mono-num font-bold tracking-tight">
            Final Luck = ((Base Luck × Bonus Roll) + Special Luck) × VIP
          </div>
          <p className="text-xs text-white/75 leading-relaxed">
            Your top-left HUD updates your live Final Luck before every roll, including upcoming 10th-roll spikes.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="bg-white border border-[#111111]/14 rounded-lg p-3.5 space-y-1.5">
            <div className="text-xs font-bold text-[#111111]">Base Luck &amp; Every 10th Roll (2×)</div>
            <p className="text-xs text-[#3F3F46] leading-relaxed">
              Everyone starts at <strong>1.0 Base Luck</strong>. Arm Gears and Base-Luck potions add to Base Luck. On every <strong>10th roll</strong> (10, 20, 30…), Base Luck is doubled (<strong>2×</strong>) — watch the HUD for <span className="font-mono-num font-bold text-amber-700">Bonus: NEXT 2x!</span>
            </p>
          </div>

          <div className="bg-white border border-[#111111]/14 rounded-lg p-3.5 space-y-1.5">
            <div className="text-xs font-bold text-[#111111]">Special Luck (1-Roll Bursts)</div>
            <p className="text-xs text-[#3F3F46] leading-relaxed">
              Special Luck potions add massive flat luck (<strong>+10,000</strong> up to <strong>+400,000</strong>) for your very next single roll. Stack multiple different Special Luck potions before a 10th roll for giant pulls.
            </p>
          </div>

          <div className="bg-white border border-[#111111]/14 rounded-lg p-3.5 space-y-1.5">
            <div className="text-xs font-bold text-[#111111]">Roll Speed &amp; Cooldown</div>
            <p className="text-xs text-[#3F3F46] leading-relaxed">
              Standard roll cooldown starts at <strong>1.20s</strong> at 100% Speed. Speed potions, Haste, Poseidon, Zeus, Warp, and Arm Gears boost Roll Speed and shrink cooldown down to a <strong>0.04s (40ms)</strong> minimum.
            </p>
          </div>

          <div className="bg-white border border-[#111111]/14 rounded-lg p-3.5 space-y-1.5">
            <div className="text-xs font-bold text-[#111111]">VIP ($4.99) &amp; Quick Roll ($0.99)</div>
            <p className="text-xs text-[#3F3F46] leading-relaxed">
              <strong>VIP</strong> grants a permanent <strong>1.2× Final Luck</strong> multiplier (which multiplies even Special Luck!) plus automatic pickup of map Coins &amp; Potions. <strong>Quick Roll</strong> skips the 1.6s spin animation so Roll Speed controls your entire pace.
            </p>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: 'potions',
    shortTitle: '3. Potions',
    title: 'Potions, Alchemists & Stacking Rules',
    subtitle: 'Find free vials on the map, craft daily workhorses at Bob, and brew endgame power at Jared.',
    icon: FlaskConical,
    render: () => (
      <div className="space-y-4">
        <div className="bg-white border border-[#111111]/14 rounded-lg overflow-hidden">
          <div className="px-4 py-2.5 bg-[#F4F1EA] border-b border-[#111111]/10 text-xs font-mono-num font-bold uppercase tracking-wider text-[#111111]">
            Potion Tiers &amp; Sources
          </div>
          <div className="divide-y divide-[#111111]/10 text-xs">
            <div className="p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="font-bold text-emerald-800">Map Pickups</div>
              <div className="sm:col-span-2 text-[#3F3F46]">
                <strong>Luck Potion</strong> (+1 Base Luck · 1m) and <strong>Speed Potion</strong> (+25% Roll Speed · 30s). Essential building blocks for all crafting.
              </div>
            </div>
            <div className="p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="font-bold text-sky-800">Bob (Budget Alchemist)</div>
              <div className="sm:col-span-2 text-[#3F3F46]">
                <strong>Fortune I–III</strong> (+1.5 / +2.0 / +2.5 Base Luck · 5m) and <strong>Haste I–III</strong> (+30% / +40% / +50% Speed · 5m).
              </div>
            </div>
            <div className="p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="font-bold text-rose-800">Jared · 1-Roll Special</div>
              <div className="sm:col-span-2 text-[#3F3F46]">
                <strong>Popping</strong> (+10,000), <strong>Potion Of Le Luck</strong> (+35,000), <strong>Divine</strong> (+100,000), and <strong>Deity</strong> (+400,000 Special Luck for 1 roll).
              </div>
            </div>
            <div className="p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="font-bold text-purple-800">Jared · Godlikes &amp; Warp</div>
              <div className="sm:col-span-2 text-[#3F3F46]">
                4-hour buffs: <strong>Hades</strong> (+3 Luck, -10% Spd), <strong>Poseidon</strong> (-0.25 Luck, +75% Spd), <strong>Zeus</strong> (+2.5 Luck, +35% Spd). Plus <strong>Warp Potion</strong> (+10,000% Roll Speed for 2,000 rolls!).
              </div>
            </div>
          </div>
        </div>

        <CalloutTip title="Important Stacking & Exclusivity Rules" tone="indigo">
          <ul className="space-y-1 list-disc pl-4">
            <li>
              <strong>Mutually Exclusive Families:</strong> You cannot drink two different <em>Fortune</em> tiers (e.g. Fortune I + Fortune II) or two different <em>Haste</em> tiers at the same time. Drinking the <em>same</em> tier extends its timer.
            </li>
            <li>
              <strong>Everything Else Stacks:</strong> Map Luck/Speed, Fortune, Haste, Hades, Poseidon, Zeus, Warp, and different 1-roll Special Luck potions all stack together!
            </li>
            <li>
              <strong>Drink From Inventory:</strong> Open <strong>Inventory → Potions</strong> to inspect active quantities and drink vials.
            </li>
          </ul>
        </CalloutTip>
      </div>
    ),
  },
  {
    id: 'crafting',
    shortTitle: '4. Crafting & Auto-Add',
    title: 'Font Recipes, Depositing & Auto-Add',
    subtitle: 'Every potion and gear requires specific rolled fonts — let Auto-Add collect them while you AFK roll.',
    icon: Hammer,
    render: () => (
      <div className="space-y-4">
        <div className="bg-white border border-[#111111]/14 rounded-lg p-4 space-y-2.5">
          <h4 className="text-sm font-bold text-[#111111]">How Recipe Ingredients Work</h4>
          <p className="text-xs text-[#3F3F46] leading-relaxed">
            Recipes at <strong>Bob</strong>, <strong>Jared</strong>, and <strong>Muhammad</strong> require three things: <strong>Coins</strong>, prerequisite <strong>Potions</strong>, and specific <strong>Rolled Fonts</strong>. For example, crafting <em>Fortune Potion I</em> consumes 40 Coins, 2 Luck Potions, <strong>2× Georgia</strong>, and <strong>1× PT Serif</strong>. Endgame recipes like <em>Deity Potion</em> demand <strong>100× System Sans</strong> plus Mythic/Legendary fonts.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-white border border-[#111111]/14 rounded-lg p-3.5 space-y-1.5">
            <div className="text-xs font-mono-num font-bold text-[#111111]">1. + Add from Bag</div>
            <p className="text-xs text-[#3F3F46] leading-relaxed">
              Click <strong>+ Add</strong> on any recipe card to permanently deposit matching unlocked fonts from your Inventory into that recipe — freeing bag slots right away!
            </p>
          </div>

          <div className="bg-white border border-[#111111]/14 rounded-lg p-3.5 space-y-1.5">
            <div className="text-xs font-mono-num font-bold text-emerald-800">2. Auto-Add Mode</div>
            <p className="text-xs text-[#3F3F46] leading-relaxed">
              Click <strong>Auto-Add</strong> on a recipe you are working toward. While <strong>Auto-Roll</strong> is running, any matching font you roll goes straight into the recipe instead of being deleted or filling your bag.
            </p>
          </div>

          <div className="bg-white border border-[#111111]/14 rounded-lg p-3.5 space-y-1.5">
            <div className="text-xs font-mono-num font-bold text-amber-800">3. Lock Keepsakes</div>
            <p className="text-xs text-[#3F3F46] leading-relaxed">
              Open <strong>Inventory</strong> and click the <strong>Lock</strong> icon on rare or favorite fonts. Locked fonts can never be consumed by crafting, deposited, or salvaged.
            </p>
          </div>
        </div>

        <CalloutTip title="Pro Tip: Track Progress on Your HUD" tone="emerald">
          Once <strong>Auto-Add</strong> is armed, a live progress card appears right beneath your top-left stats HUD showing exact font counts (e.g., <span className="font-mono-num font-bold">42/100 System Sans</span>) with an <KeyCap>X</KeyCap> button to clear it anytime.
        </CalloutTip>
      </div>
    ),
  },
  {
    id: 'gear_inventory',
    shortTitle: '5. Gear & Bag',
    title: 'Arm Gears, Storage & Font Index',
    subtitle: 'Forge permanent dual-arm buffs at Muhammad and manage your growing font collection.',
    icon: Shield,
    render: () => (
      <div className="space-y-4">
        <div className="bg-white border border-[#111111]/14 rounded-lg p-4 space-y-2.5">
          <h4 className="text-sm font-bold text-[#111111]">Muhammad&apos;s Arm Gear Forge (8 Tiers)</h4>
          <p className="text-xs text-[#3F3F46] leading-relaxed">
            Visit <strong>Muhammad</strong> south of spawn at <strong>(4000, 5150)</strong> to forge permanent Arm Gears. Unlike potions, Arm Gears never expire and render directly on your player dot&apos;s left and right sides!
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs font-mono-num">
            <div className="bg-[#FBF9F4] border border-[#111111]/12 rounded px-3 py-2">
              <div className="font-bold text-[#111111]">Tier 1 · Ink Nib Bracer</div>
              <div className="text-[#52525B]">+0.35 Base Luck · +10% Roll Speed</div>
            </div>
            <div className="bg-[#FBF9F4] border border-[#111111]/12 rounded px-3 py-2">
              <div className="font-bold text-[#111111]">Tier 4 · Calligrapher&apos;s Vambrace</div>
              <div className="text-[#52525B]">+2.25 Base Luck · +35% Roll Speed</div>
            </div>
            <div className="bg-[#FBF9F4] border border-[#111111]/12 rounded px-3 py-2">
              <div className="font-bold text-[#111111]">Tier 6 · Obsidian Kerning Coil</div>
              <div className="text-[#52525B]">+5.2 Base Luck · +75% Roll Speed</div>
            </div>
            <div className="bg-[#FBF9F4] border border-[#111111]/12 rounded px-3 py-2">
              <div className="font-bold text-amber-700">Tier 8 · Wingding Singularity Sleeve</div>
              <div className="text-[#52525B]">+14.0 Base Luck · +175% Roll Speed</div>
            </div>
          </div>
          <p className="text-xs text-[#52525B]">
            You have <strong>Left Arm</strong> and <strong>Right Arm</strong> slots — equip two different gears at once to stack both bonuses!
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="bg-white border border-[#111111]/14 rounded-lg p-3.5 space-y-1.5">
            <div className="text-xs font-bold text-[#111111]">Storage &amp; Salvaging</div>
            <p className="text-xs text-[#3F3F46] leading-relaxed">
              Your bag starts at <strong>20 slots</strong> and expands in steps of <strong>+5</strong> up to <strong>500 slots</strong> via Inventory or Shop. Salvage unlocked extras for <strong>4 to 500 Coins</strong> based on rarity.
            </p>
          </div>

          <div className="bg-white border border-[#111111]/14 rounded-lg p-3.5 space-y-1.5">
            <div className="text-xs font-bold text-[#111111]">Font Index &amp; Cutscene Replay</div>
            <p className="text-xs text-[#3F3F46] leading-relaxed">
              Every unique font you roll, buy, or unlock is logged forever in <strong>Inventory → Font Index</strong>. Click <strong>Preview Cutscene</strong> on any discovered 1 in 1,000+ font to replay its 3D reveal anytime.
            </p>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: 'autoroll',
    shortTitle: '6. Auto-Roll',
    title: 'Auto-Roll Rules & Cutscene Filters',
    subtitle: 'Dial in your Settings so Auto-Roll keeps what matters, skips junk, and never slows down.',
    icon: SlidersHorizontal,
    render: () => (
      <div className="space-y-4">
        <div className="bg-white border border-[#111111]/14 rounded-lg p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="space-y-1">
              <div className="font-bold text-[#111111]">Auto-Delete Below (1 in N)</div>
              <p className="text-[#3F3F46] leading-relaxed">
                Defaults to <strong>1 in 1,000</strong>. While Auto-Roll is active, pulls rarer than this threshold stay in your bag, while anything more common is discarded unless saved by Auto-Add or an Override.
              </p>
            </div>
            <div className="space-y-1">
              <div className="font-bold text-[#111111]">Per-Font Keep / Delete Overrides</div>
              <p className="text-[#3F3F46] leading-relaxed">
                Need extra copies of a common font for a craft? Open <strong>Settings → Auto-Roll Rules</strong>, search the font, and set it to <strong>Keep</strong> (or force unwanted rares to <strong>Delete</strong>).
              </p>
            </div>
            <div className="space-y-1">
              <div className="font-bold text-[#111111]">Disable Cutscene Below (1 in N)</div>
              <p className="text-[#3F3F46] leading-relaxed">
                Raise the 3D cutscene floor from <strong>1 in 1,000</strong> up to <strong>1 in 100,000,000</strong>, or choose <strong>All Off</strong> when speed-rolling thousands of pulls.
              </p>
            </div>
            <div className="space-y-1">
              <div className="font-bold text-[#111111]">Full / Mini / Hide Display</div>
              <p className="text-[#3F3F46] leading-relaxed">
                Use the eye button on the bottom Roll Dock (or in Settings) to switch between <strong>Full</strong> card popups, a compact <strong>Mini</strong> badge, or <strong>Hide</strong> during Auto &amp; Quick Roll.
              </p>
            </div>
          </div>
        </div>

        <CalloutTip title="Auto-Equip Rarer Pulls" tone="amber">
          Turn on <strong>Auto-Equip Rarer Pulls</strong> in Settings if you want every kept upgrade to automatically become your active UI &amp; nametag font the moment you roll it.
        </CalloutTip>
      </div>
    ),
  },
  {
    id: 'world',
    shortTitle: '7. Map & Activities',
    title: 'Exploring the 8,000×8,000 Arena',
    subtitle: 'Navigate with the Minimap to discover 4 interactive activity stations and 5 hidden typographic secrets.',
    icon: MapPin,
    render: () => (
      <div className="space-y-4">
        <div className="bg-white border border-[#111111]/14 rounded-lg overflow-hidden">
          <div className="px-4 py-2.5 bg-[#F4F1EA] border-b border-[#111111]/10 text-xs font-mono-num font-bold uppercase tracking-wider text-[#111111]">
            Interactive Stations Around the Map
          </div>
          <div className="divide-y divide-[#111111]/10 text-xs">
            <div className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <div>
                <span className="font-bold text-teal-800">❖ Memory Match</span>{' '}
                <span className="font-mono-num text-[#71717A]">(West · 1750, 4600)</span>
                <p className="text-[#3F3F46] mt-0.5">
                  20 cards (10 pairs) with <strong>10 chances</strong>. Match Coins, Luck/Speed/Fortune/Haste, or Popping Potions!
                </p>
              </div>
              <span className="font-mono-num font-semibold text-[#111111] shrink-0">3h cooldown</span>
            </div>
            <div className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <div>
                <span className="font-bold text-amber-800">★ Daily Shop</span>{' '}
                <span className="font-mono-num text-[#71717A]">(East · 6200, 4100)</span>
                <p className="text-[#3F3F46] mt-0.5">
                  Refreshes every UTC day with <strong>2 exclusive Daily-Shop fonts</strong> (unobtainable by rolling!) and 3 potion bundles.
                </p>
              </div>
              <span className="font-mono-num font-semibold text-[#111111] shrink-0">Daily UTC</span>
            </div>
            <div className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <div>
                <span className="font-bold text-indigo-800">⌨ Typewriter Sprint</span>{' '}
                <span className="font-mono-num text-[#71717A]">(North · 4000, 1450)</span>
                <p className="text-[#3F3F46] mt-0.5">
                  20-second typing challenge. Earn up to 300 Coins + a bonus <strong>Speed Potion</strong> for typing 10+ words.
                </p>
              </div>
              <span className="font-mono-num font-semibold text-[#111111] shrink-0">90s cooldown</span>
            </div>
            <div className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <div>
                <span className="font-bold text-sky-800">◈ Ink Fountain</span>{' '}
                <span className="font-mono-num text-[#71717A]">(Southwest · 2100, 6400)</span>
                <p className="text-[#3F3F46] mt-0.5">
                  Toss <strong>25 Coins</strong> for a shot at Coin jackpots, Luck/Speed/Fortune I/Haste I, or a rare Popping Potion.
                </p>
              </div>
              <span className="font-mono-num font-semibold text-[#111111] shrink-0">30s cooldown</span>
            </div>
          </div>
        </div>

        <CalloutTip title="Minimap & 5 Hidden Secrets" tone="indigo">
          Your <strong>top-left Minimap</strong> shows every NPC dot, station square, and amber rings whenever an NPC quest is ready to turn in. Also keep an eye out near corners and landmarks for <strong>5 hidden glyphs</strong> (<code>¶</code>, <code>©</code>, <code>?</code>, <code>✌︎</code>, <code>⌘</code>)!
        </CalloutTip>
      </div>
    ),
  },
  {
    id: 'quests_cloud',
    shortTitle: '8. Quests & Masters',
    title: 'Daily/Weekly Quests, 3 Masters & Cloud',
    subtitle: 'Conquer exponential quests, earn exclusive NPC fonts, and save your account to the cloud.',
    icon: Trophy,
    render: () => (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="bg-white border border-[#111111]/14 rounded-lg p-3.5 space-y-1.5">
            <div className="text-xs font-bold text-[#111111]">Daily Login &amp; 5×5 Weekly Quests</div>
            <p className="text-xs text-[#3F3F46] leading-relaxed">
              Open <strong>Quests</strong> in the top-right for your daily login streak, 4 Daily Quests, and <strong>25 Weekly Quests</strong> split across 5 exponential tracks: <strong>Rolling</strong>, <strong>Map Items</strong>, <strong>Potions</strong>, <strong>Quests</strong>, and <strong>Minigames</strong>.
            </p>
          </div>

          <div className="bg-white border border-[#111111]/14 rounded-lg p-3.5 space-y-1.5">
            <div className="text-xs font-bold text-[#111111]">Google Cloud Save, Rank &amp; Username</div>
            <p className="text-xs text-[#3F3F46] leading-relaxed">
              Click your name or <strong>Settings → Google Account &amp; Ranks</strong> to sign in with Google, sync progress across devices, customize your username, climb the rarest-font <strong>Leaderboard</strong>, or switch multiplayer servers.
            </p>
          </div>
        </div>

        <div className="bg-white border border-[#111111]/14 rounded-lg overflow-hidden">
          <div className="px-4 py-2.5 bg-[#F4F1EA] border-b border-[#111111]/10 text-xs font-mono-num font-bold uppercase tracking-wider text-[#111111]">
            The 3 Endgame NPC Questline Masters
          </div>
          <div className="divide-y divide-[#111111]/10 text-xs">
            <div className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="font-bold text-indigo-700">Horacio · 55 Rolling Trials (NW · 1650, 2100)</div>
                <div className="text-[#3F3F46]">Focuses on total rolls, rare pulls, and unique font discovery.</div>
              </div>
              <span className="font-mono-num font-bold text-[#111111] bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded shrink-0">
                Horacio Sovereign
              </span>
            </div>
            <div className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="font-bold text-emerald-700">Michael · 50 Potion Trials (NE · 6350, 2200)</div>
                <div className="text-[#3F3F46]">Focuses on collecting, drinking, and crafting Godlike &amp; Deity potions.</div>
              </div>
              <span className="font-mono-num font-bold text-[#111111] bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded shrink-0">
                Michael Elixir
              </span>
            </div>
            <div className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="font-bold text-rose-700">Vincent · 65 All-Rounder Trials (SE · 6250, 6150)</div>
                <div className="text-[#3F3F46]">Covers rolling, minigames, gears, salvaging, Daily Shop, and map scavenging.</div>
              </div>
              <span className="font-mono-num font-bold text-[#111111] bg-rose-50 border border-rose-200 px-2.5 py-1 rounded shrink-0">
                Vincent Omnis
              </span>
            </div>
          </div>
        </div>

        <CalloutTip title="You Can Reopen This Guide Anytime" tone="emerald">
          Click the <strong>Guide</strong> button in the top-right HUD or open <strong>Settings</strong> whenever you want to double-check recipes, coordinates, or luck math. Good luck hunting <strong>Wingdings</strong>!
        </CalloutTip>
      </div>
    ),
  },
];

export const TutorialModal: React.FC<TutorialModalProps> = ({
  alreadyCompleted = false,
  onClose,
  onComplete,
}) => {
  const [stepIdx, setStepIdx] = useState(0);
  const current = CHAPTERS[stepIdx];
  const isFirst = stepIdx === 0;
  const isLast = stepIdx === CHAPTERS.length - 1;
  const Icon = current.icon;

  return (
    <div
      role="dialog"
      aria-label="New Player Tutorial"
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 sm:p-4"
    >
      <div className="bg-[#FBF9F4] border border-[#111111]/20 rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#111111]/12 bg-white shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#111111] text-white flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-[#111111] truncate">
                Font RNG Tutorial &amp; Field Guide
              </h2>
              <div className="text-[11px] font-mono-num text-[#52525B]">
                Chapter {stepIdx + 1} of {CHAPTERS.length} · {current.shortTitle}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Tutorial"
            className="w-9 h-9 rounded-md border border-[#111111]/15 flex items-center justify-center hover:bg-[#EFECE4] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mobile Chapter Strip */}
        <div className="md:hidden px-4 py-2.5 border-b border-[#111111]/10 bg-[#F4F1EA] flex items-center gap-1.5 overflow-x-auto shrink-0">
          {CHAPTERS.map((chap, idx) => (
            <button
              key={chap.id}
              type="button"
              onClick={() => setStepIdx(idx)}
              className={`px-2.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                idx === stepIdx
                  ? 'bg-[#111111] text-white'
                  : 'bg-white text-[#52525B] border border-[#111111]/12'
              }`}
            >
              {chap.shortTitle}
            </button>
          ))}
        </div>

        {/* Body: Desktop Sidebar + Main Content */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          <aside className="hidden md:flex w-56 shrink-0 flex-col gap-1 p-3 border-r border-[#111111]/10 bg-[#F4F1EA] overflow-y-auto">
            {CHAPTERS.map((chap, idx) => {
              const ChapIcon = chap.icon;
              const active = idx === stepIdx;
              return (
                <button
                  key={chap.id}
                  type="button"
                  onClick={() => setStepIdx(idx)}
                  className={`w-full text-left px-3 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2.5 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#111111] text-white shadow-sm'
                      : 'text-[#3F3F46] hover:bg-white/80 hover:text-[#111111]'
                  }`}
                >
                  <ChapIcon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{chap.shortTitle}</span>
                </button>
              );
            })}
          </aside>

          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            <div className="flex items-start gap-3 pb-3 border-b border-[#111111]/10">
              <div className="w-10 h-10 rounded-lg bg-[#EFECE4] border border-[#111111]/12 flex items-center justify-center text-[#111111] shrink-0">
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-[#111111] leading-snug">{current.title}</h3>
                <p className="text-xs text-[#52525B] mt-0.5 leading-relaxed">{current.subtitle}</p>
              </div>
            </div>

            {current.render()}
          </div>
        </div>

        {/* Footer Controls */}
        <div className="px-5 py-3.5 border-t border-[#111111]/12 bg-white flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-2 text-xs font-semibold text-[#52525B] hover:text-[#111111] cursor-pointer"
          >
            {alreadyCompleted ? 'Close' : 'Skip Tutorial'}
          </button>

          <div className="hidden sm:flex items-center gap-1.5" aria-hidden="true">
            {CHAPTERS.map((chap, idx) => (
              <button
                key={chap.id}
                type="button"
                tabIndex={-1}
                onClick={() => setStepIdx(idx)}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  idx === stepIdx ? 'w-5 bg-[#111111]' : 'w-2 bg-[#111111]/20 hover:bg-[#111111]/40'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
              disabled={isFirst}
              className="px-3.5 py-2 text-xs font-semibold rounded-md border border-[#111111]/18 bg-[#F4F1EA] text-[#111111] hover:bg-[#E7E2D6] disabled:opacity-40 flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Previous</span>
            </button>

            {isLast ? (
              <button
                type="button"
                onClick={onComplete}
                className="px-4 py-2 text-xs font-bold rounded-md bg-emerald-700 text-white hover:bg-emerald-800 flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{alreadyCompleted ? 'Done' : 'Finish Tutorial'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.min(CHAPTERS.length - 1, i + 1))}
                className="px-4 py-2 text-xs font-bold rounded-md bg-[#111111] text-white hover:bg-[#27272A] flex items-center gap-1 cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
