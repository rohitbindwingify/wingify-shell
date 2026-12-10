/**
 * Commerce → Search → Configuration (v1, no AI).
 * Body follows the "Search config · builder with live preview" page of the design
 * canvas: settings on the left (5c: one Discovery↔Precision slider, importance per
 * field with Custom, boost, rules, synonyms), live results in the middle, and the
 * Wingz assistant docked on the right (frames 0–4, 3b, 3c). Chrome comes from AppLayout.
 * Everything is client-side over dummy data.
 */

import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CornerUpRight,
  Ellipsis,
  Equal,
  Flag,
  Lightbulb,
  ListFilter,
  Sparkles,
  Target,
  TrendingUp,
  ExternalLink,
  ImageIcon,
  Plus,
  Search,
  Trash2,
  X,
} from "@/components/icons/protoLucide";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import SearchConfigHeader from "@/components/commerce/SearchConfigHeader";
import SearchAssistantPanel, {
  type ImpactRow,
  type SearchAssistantApi,
} from "@/components/commerce/SearchAssistantPanel";
import { NavWingzIcon } from "@/components/icons/sidebarNavIcons";

/* ------------------------------------------------------------------ data */

type AttrKey = "title" | "name" | "description" | "brand" | "category";
type Importance = "high" | "medium" | "low" | "custom";

const ATTR_LABEL: Record<AttrKey, string> = {
  title: "Title",
  name: "Name",
  description: "Description",
  brand: "Brand",
  category: "Category",
};

const IMPORTANCE_WEIGHT: Record<Exclude<Importance, "custom">, number> = {
  high: 1,
  medium: 0.7,
  low: 0.4,
};

type Field = { key: AttrKey; importance: Importance; weight: number; meaning: boolean };

const INITIAL_FIELDS: Field[] = [
  { key: "title", importance: "high", weight: 10, meaning: true },
  { key: "name", importance: "high", weight: 9, meaning: true },
  { key: "description", importance: "medium", weight: 6, meaning: true },
];

// Product photos: DummyJSON (dummyjson.com) demo catalog, stored in public/commerce/products.
const PRODUCTS = [
  { name: "Longines Master Collection", price: "€1,499.99", popularity: 0.4, img: "longines-master-collection" },
  { name: "Brown Leather Belt Watch", price: "€89.99", popularity: 0.7, img: "brown-leather-belt-watch" },
  { name: "Tartan Dress", price: "€39.99", popularity: 0.6, img: "tartan-dress" },
  { name: "Sports Sneakers Off White Red", price: "€119.99", popularity: 0.9, img: "sports-sneakers" },
  { name: "Tropical Earring", price: "€19.99", popularity: 0.8, img: "tropical-earring" },
  { name: "Corset With Black Skirt", price: "€79.99", popularity: 0.3, img: "corset-black-skirt" },
  { name: "Black Women’s Gown", price: "€129.99", popularity: 0.5, img: "black-womens-gown" },
  { name: "Black Sun Glasses", price: "€29.99", popularity: 0.6, img: "black-sun-glasses" },
];

/** Keyword match per attribute + semantic match, per product, for the sample searches. */
type Match = [Partial<Record<AttrKey, number>>, number];
const QUERY_DATA: Record<string, Match[]> = {
  dress: [
    [{}, 0.1], [{}, 0.12], [{ title: 1, name: 1, description: 0.9, category: 1 }, 0.93], [{}, 0.22],
    [{ description: 0.5 }, 0.3], [{ description: 0.9 }, 0.55], [{ description: 0.5, category: 0.9 }, 0.92], [{}, 0.15],
  ],
  "watch for him": [
    [{ description: 0.9, category: 1 }, 0.86], [{ title: 1, name: 1, description: 0.8, category: 1 }, 0.8], [{}, 0.05], [{}, 0.38],
    [{}, 0.08], [{}, 0.05], [{}, 0.06], [{}, 0.4],
  ],
  shades: [
    [{}, 0.1], [{}, 0.14], [{}, 0.05], [{}, 0.12], [{}, 0.2], [{}, 0.05], [{}, 0.06], [{}, 0.62],
  ],
};

const SAMPLE_QUERIES = ["dress", "watch for him", "shades"];

const TOP_SEARCHES = [
  { q: "dress", searches: "1,204", results: 3 },
  { q: "watch for him", searches: "642", results: 2 },
  { q: "shades", searches: "318", results: 1 },
  { q: "sneakers", searches: "287", results: 1 },
];
const NO_RESULT_SEARCHES = [
  { q: "sunglases", searches: "96" },
  { q: "robe noire", searches: "54" },
  { q: "tshirt", searches: "31" },
];

const BALANCE = [
  { label: "Very broad", thr: 0.1, sem: 80, detail: "Shoppers see almost everything related to their search. Great for inspiration, but they’ll scroll more." },
  { label: "Broad", thr: 0.2, sem: 65, detail: "Shoppers find related products even when they use different words, like a gown when they search “dress”." },
  { label: "Balanced", thr: 0.3, sem: 50, detail: "Shoppers get what they typed plus close alternatives. A safe choice for most stores." },
  { label: "Focused", thr: 0.4, sem: 35, detail: "Shoppers see fewer results that closely match their words. Less scrolling, fewer surprises." },
  { label: "Very focused", thr: 0.5, sem: 20, detail: "Shoppers only see very close matches. Some searches may show nothing, so keep an eye on them." },
];

const BOOST_OPTIONS = ["Off", "Low", "Medium", "High"] as const;
const BOOST_FACTOR = [0, 0.05, 0.1, 0.18];
const BOOST_EFFECT = [
  "Products are ordered only by how well they match the search.",
  "If two products match equally well, the more popular one shows first.",
  "Popular products get a clear nudge up among good matches. A good fit for most stores.",
  "Best sellers can jump ahead of slightly better matches. Useful when a few products drive most sales.",
];

const STRATEGIES = [
  { name: "Black Friday – dresses", meta: "3 searches · focused results · 2 pinned products" },
  { name: "Gifts for him", meta: "5 searches · 1 filter" },
];

type Synonym = { type: "oneway" | "mutual"; a: string; b: string };
const INITIAL_SYNONYMS: Synonym[] = [
  { type: "oneway", a: "pairs", b: "shoes" },
  { type: "mutual", a: "shirt", b: "chemise" },
];

/* --------------------------------------------------------------- scoring */

const norm = (t: string) => t.trim().toLowerCase().replace(/[“”"]/g, "");

const fieldWeight = (f: Field) =>
  f.importance === "custom" ? f.weight / 10 : IMPORTANCE_WEIGHT[f.importance];

type Scored = {
  i: number;
  kPts: number;
  sPts: number;
  boost: number;
  total: number;
  where: AttrKey | "";
  via: string;
};

function scoreAll(
  query: string,
  fields: Field[],
  level: number,
  boostLevel: number,
  synonyms: Synonym[],
): Scored[] {
  const q = norm(query);
  const r = BALANCE[level].sem / 100;
  const semOn = fields.some((f) => f.meaning);
  const syn = synonyms.find((s) => norm(s.a) === q || (s.type === "mutual" && norm(s.b) === q));
  const via = syn ? (norm(syn.a) === q ? norm(syn.b) : norm(syn.a)) : "";

  const wordHit = (text: string, name: string) => {
    const words = norm(text).split(/\s+/).filter((w) => w.length > 2);
    const n = name.toLowerCase().replace(/[^a-z0-9 ]/g, " ");
    return words.length ? words.filter((w) => n.includes(w)).length / words.length : 0;
  };
  const matchFor = (term: string, i: number): Match => {
    const known = QUERY_DATA[term];
    if (known) return known[i];
    const hit = wordHit(term, PRODUCTS[i].name);
    return [hit ? { title: hit, name: hit } : {}, hit ? 0.3 + 0.6 * hit : 0.08];
  };

  return PRODUCTS.map((p, i) => {
    const [kw0, sm0] = q ? matchFor(q, i) : [{}, 0];
    const kw = { ...kw0 };
    let sm = sm0;
    let viaHit = false;
    if (via) {
      const [vk, vs] = matchFor(via, i);
      (Object.keys(vk) as AttrKey[]).forEach((a) => {
        if ((vk[a] ?? 0) > (kw[a] ?? 0)) {
          kw[a] = vk[a];
          viaHit = true;
        }
      });
      if (vs > sm) sm = vs;
    }
    let K = 0;
    let where: AttrKey | "" = "";
    fields.forEach((f) => {
      const v = (kw[f.key] ?? 0) * fieldWeight(f);
      if (v > K) {
        K = v;
        where = f.key;
      }
    });
    const kPts = (1 - r) * K;
    const sPts = r * (semOn ? sm : 0);
    const boost = kPts + sPts > 0.05 ? BOOST_FACTOR[boostLevel] * p.popularity : 0;
    return { i, kPts, sPts, boost, total: Math.min(1, kPts + sPts + boost), where, via: viaHit ? via : "" };
  }).sort((a, b) => b.total - a.total);
}

/* ------------------------------------------------------------ small bits */

function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  size = "sm",
}: {
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
  size?: "sm" | "md";
}) {
  return (
    <Tabs value={value} onValueChange={(v) => onChange(v as T)}>
      <TabsList aria-label={label} className={cn(size === "sm" ? "h-8" : "h-9")}>
        {options.map((o) => (
          <TabsTrigger key={o.value} value={o.value} className={cn(size === "sm" && "px-2.5 text-xs")}>
            {o.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}

/* ------------------------------------------------------------------ page */

export default function SearchConfigurationPage() {
  // settings
  const [level, setLevel] = useState(2);
  const [fields, setFields] = useState<Field[]>(INITIAL_FIELDS);
  const [boost, setBoost] = useState(1);
  const [synonyms, setSynonyms] = useState<Synonym[]>(INITIAL_SYNONYMS);
  const [tuned, setTuned] = useState<{ from: number } | null>(null);
  const [tuning, setTuning] = useState(false);
  const [saved, setSaved] = useState(() =>
    JSON.stringify({ level: 2, fields: INITIAL_FIELDS, boost: 1, synonyms: INITIAL_SYNONYMS }),
  );

  // synonyms form
  const [synForm, setSynForm] = useState(false);
  const [synA, setSynA] = useState("");
  const [synB, setSynB] = useState("");
  const [synMutual, setSynMutual] = useState(false);

  // preview
  const [query, setQuery] = useState("dress");
  const [showHidden, setShowHidden] = useState(false);
  const [details, setDetails] = useState(false);
  const [view, setView] = useState<"grid" | "list">("grid");
  const [topTab, setTopTab] = useState<"top" | "zero">("top");

  // assistant (always docked on the right)
  const [aiOpen, setAiOpen] = useState(true);
  const [ask, setAsk] = useState<{ text: string; n: number } | null>(null);
  const [aiTouched, setAiTouched] = useState<"level" | "syn" | null>(null);
  const [settingsTab, setSettingsTab] = useState("rel");

  const snapshot = JSON.stringify({ level, fields, boost, synonyms });
  const dirty = snapshot !== saved;
  const thr = BALANCE[level].thr;

  const scored = useMemo(
    () => scoreAll(query, fields, level, boost, synonyms),
    [query, fields, level, boost, synonyms],
  );
  const visible = scored.filter((s) => s.total >= thr);
  const hidden = scored.filter((s) => s.total < thr);

  const savedState = JSON.parse(saved) as { level: number; fields: Field[]; boost: number; synonyms: Synonym[] };
  const changedQueries = useMemo(() => {
    const set = new Set<string>();
    SAMPLE_QUERIES.forEach((q) => {
      const ids = (lv: number, f: Field[], b: number, s: Synonym[]) =>
        scoreAll(q, f, lv, b, s)
          .filter((x) => x.total >= BALANCE[lv].thr)
          .map((x) => x.i)
          .join(",");
      if (ids(level, fields, boost, synonyms) !== ids(savedState.level, savedState.fields, savedState.boost, savedState.synonyms))
        set.add(q);
    });
    return set;
  }, [level, fields, boost, synonyms, saved]); // eslint-disable-line react-hooks/exhaustive-deps

  const updateField = (key: AttrKey, patch: Partial<Field>) =>
    setFields((fs) => fs.map((f) => (f.key === key ? { ...f, ...patch } : f)));
  const moveField = (idx: number, dir: -1 | 1) =>
    setFields((fs) => {
      const next = [...fs];
      const j = idx + dir;
      if (j < 0 || j >= next.length) return fs;
      [next[idx], next[j]] = [next[j], next[idx]];
      return next;
    });
  const unused = (Object.keys(ATTR_LABEL) as AttrKey[]).filter((k) => !fields.some((f) => f.key === k));

  const autoTune = () => {
    setTuning(true);
    window.setTimeout(() => {
      setTuned({ from: level });
      setLevel(3);
      setTuning(false);
    }, 900);
  };

  const addSynonym = () => {
    if (!synA.trim() || !synB.trim()) return;
    setSynonyms((s) => [...s, { type: synMutual ? "mutual" : "oneway", a: synA.trim(), b: synB.trim() }]);
    setSynA("");
    setSynB("");
    setSynMutual(false);
    setSynForm(false);
  };

  const visibleNames = (lv: number, f: Field[], b: number, syn: Synonym[], q: string) =>
    scoreAll(q, f, lv, b, syn)
      .filter((x) => x.total >= BALANCE[lv].thr)
      .map((x) => PRODUCTS[x.i].name);

  const flash = (what: "level" | "syn") => {
    setAiTouched(what);
    window.setTimeout(() => setAiTouched((t) => (t === what ? null : t)), 2400);
  };

  const assistantApi: SearchAssistantApi = {
    level,
    levelLabel: (lv) => BALANCE[lv].label,
    levelThreshold: (lv) => BALANCE[lv].thr,
    run: (q, lv = level) => {
      const all = scoreAll(q, fields, lv, boost, synonyms);
      const t = BALANCE[lv].thr;
      return {
        count: all.filter((x) => x.total >= t).length,
        names: all.filter((x) => x.total >= t).map((x) => PRODUCTS[x.i].name),
        hidden: all.filter((x) => x.total < t).map((x) => PRODUCTS[x.i].name),
      };
    },
    setLevel: (lv) => {
      setLevel(lv);
      setTuned(null);
      flash("level");
    },
    addSynonym: (syn) => {
      setSynonyms((ss) => (ss.some((x) => norm(x.a) === norm(syn.a) && norm(x.b) === norm(syn.b)) ? ss : [...ss, syn]));
      flash("syn");
    },
    removeSynonym: (syn) =>
      setSynonyms((ss) => ss.filter((x) => !(norm(x.a) === norm(syn.a) && norm(x.b) === norm(syn.b)))),
    preview: (q, hiddenToo) => {
      setQuery(q);
      if (hiddenToo) setShowHidden(true);
    },
    impact: (): ImpactRow[] =>
      TOP_SEARCHES.map(({ q }) => {
        const before = visibleNames(savedState.level, savedState.fields, savedState.boost, savedState.synonyms, q);
        const after = visibleNames(level, fields, boost, synonyms, q);
        return {
          q,
          before: before.length,
          after: after.length,
          lost: before.filter((n) => !after.includes(n)),
          gained: after.filter((n) => !before.includes(n)),
        };
      }),
    noResultSearches: NO_RESULT_SEARCHES,
  };

  const askWingz = (text: string) => {
    setAiOpen(true);
    setAsk((a) => ({ text, n: (a?.n ?? 0) + 1 }));
  };

  return (
    <div className="flex h-full min-h-0 flex-col px-6 pb-6 pt-6">
      <SearchConfigHeader
        dirty={dirty}
        onSave={() => setSaved(snapshot)}
        aiOpen={aiOpen}
        onToggleAI={() => setAiOpen((o) => !o)}
      />

      <h1 className="sr-only">Search configuration</h1>

      <div className="flex min-h-0 flex-1 gap-5">
        {/* ---------------------------------------------------- settings */}
        <aside
          className={cn(
            "flex shrink-0 flex-col overflow-hidden rounded-2xl border border-border bg-card transition-[width] duration-500 ease-in-out motion-reduce:transition-none",
            aiOpen ? "w-[clamp(300px,22vw,360px)]" : "w-[clamp(340px,28vw,440px)]",
          )}
        >
          <Tabs value={settingsTab} onValueChange={setSettingsTab} className="flex min-h-0 flex-1 flex-col">
            {/* compact pill tabs, app-style */}
            <div className="px-3 pt-3">
              <TabsList className="grid h-9 w-full grid-cols-2 rounded-full p-1">
                <TabsTrigger value="rel" className="rounded-full text-xs">Matching</TabsTrigger>
                <TabsTrigger value="syn" className="gap-1.5 rounded-full text-xs">
                  Synonyms
                  <span className="rounded-full bg-background px-1.5 text-[10px] font-semibold tabular-nums text-muted-foreground">
                    {synonyms.length}
                  </span>
                  {aiTouched === "syn" && <span className="size-1.5 rounded-full bg-foreground" aria-label="changed by Wingz" />}
                </TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="rel" className="mt-0 min-h-0 flex-1 overflow-y-auto px-3 pb-4 pt-3">
              <Accordion type="multiple" defaultValue={["match", "fields"]} className="space-y-2">
                {/* ---------- how closely results match */}
                <SettingCard
                  value="match"
                  icon={<Target className="size-4" aria-hidden />}
                  title="How closely results match"
                  summary={`${BALANCE[level].label} · ${visible.length} for “${norm(query) || "…"}”`}
                  highlight={aiTouched === "level"}
                  badge={aiTouched === "level" ? <SetByWingz /> : undefined}
                >
                  <div className="space-y-3">
                    <div className="space-y-3 rounded-xl border border-border px-3 pb-2.5 pt-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <span key={level} className="text-sm font-semibold text-foreground animate-fade-in">
                          {BALANCE[level].label}
                        </span>
                        <span className="text-[11px] tabular-nums text-muted-foreground">{level + 1} of {BALANCE.length}</span>
                      </div>
                      <Slider
                        min={0}
                        max={4}
                        step={1}
                        value={[level]}
                        onValueChange={([v]) => {
                          setLevel(v);
                          setTuned(null);
                        }}
                        aria-label="How closely results match, from broad to focused"
                      />
                      <div className="flex justify-between text-[11px] font-medium text-muted-foreground">
                        <span>Broad</span>
                        <span>Focused</span>
                      </div>
                    </div>

                    <BalanceVisual level={level} query={norm(query)} count={visible.length} />

                    {tuned ? (
                      <div className="flex items-start gap-2.5 rounded-xl bg-success-bg px-3 py-2.5 text-xs leading-4 text-success-fg animate-fade-in-up">
                        <Check className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                        <p className="flex-1">
                          <strong>“{BALANCE[level].label}” works best.</strong> Clicks on “dress” up 6%, no more earrings.
                        </p>
                        <button
                          type="button"
                          className="shrink-0 font-semibold underline underline-offset-2"
                          onClick={() => {
                            setLevel(tuned.from);
                            setTuned(null);
                          }}
                        >
                          Undo
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={autoTune}
                        disabled={tuning}
                        className="group flex w-full items-center gap-3 rounded-xl border border-border bg-background px-3 py-2.5 text-left transition-colors hover:bg-muted disabled:opacity-70"
                      >
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted">
                          <Sparkles className={cn("size-4", tuning && "animate-pulse")} aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold text-foreground">
                            {tuning ? "Testing on top searches…" : "Pick the best for me"}
                          </span>
                          <span className="block text-xs text-muted-foreground">Keeps what shoppers click most</span>
                        </span>
                        <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
                      </button>
                    )}
                  </div>
                </SettingCard>

                {/* ---------- what search looks at */}
                <SettingCard
                  value="fields"
                  icon={<ListFilter className="size-4" aria-hidden />}
                  title="What search looks at"
                  summary={fields.map((f) => ATTR_LABEL[f.key]).join(", ")}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between px-1 text-[11px] font-medium text-muted-foreground">
                      <span>Product detail</span>
                      <span className="flex items-center gap-6">
                        <span>Importance</span>
                        <span title="Also match words with the same meaning, like “sofa” for “couch”">Similar</span>
                      </span>
                    </div>
                    <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-background">
                      {fields.map((f, idx) => (
                        <li key={f.key} className="flex items-center gap-2 py-2 pl-3 pr-1.5">
                          <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{ATTR_LABEL[f.key]}</span>
                          <ImportancePicker
                            field={f}
                            onChange={(patch) => updateField(f.key, patch)}
                          />
                          <Switch
                            checked={f.meaning}
                            onCheckedChange={(c) => updateField(f.key, { meaning: c })}
                            aria-label={`${ATTR_LABEL[f.key]}: also match similar words`}
                            className="scale-75"
                          />
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="size-7" aria-label={`More for ${ATTR_LABEL[f.key]}`}>
                                <Ellipsis aria-hidden />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-40">
                              <DropdownMenuItem disabled={idx === 0} onSelect={() => moveField(idx, -1)}>
                                <ChevronUp aria-hidden /> Move up
                              </DropdownMenuItem>
                              <DropdownMenuItem disabled={idx === fields.length - 1} onSelect={() => moveField(idx, 1)}>
                                <ChevronDown aria-hidden /> Move down
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                disabled={fields.length === 1}
                                onSelect={() => setFields((fs) => fs.filter((x) => x.key !== f.key))}
                              >
                                <Trash2 aria-hidden /> Remove
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </li>
                      ))}
                    </ul>
                    {unused.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span className="mr-0.5 text-xs text-muted-foreground">Add</span>
                        {unused.map((k) => (
                          <button
                            key={k}
                            type="button"
                            onClick={() => setFields((fs) => [...fs, { key: k, importance: "low", weight: 4, meaning: false }])}
                            className="flex h-7 items-center gap-1 rounded-full border border-dashed border-border px-2.5 text-xs font-medium text-foreground transition-colors hover:border-foreground/40 hover:bg-muted"
                          >
                            <Plus className="size-3" aria-hidden />
                            {ATTR_LABEL[k]}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </SettingCard>

                {/* ---------- best sellers */}
                <SettingCard
                  value="boost"
                  icon={<TrendingUp className="size-4" aria-hidden />}
                  title="Show best sellers first"
                  summary={BOOST_OPTIONS[boost] === "Off" ? "Off" : `${BOOST_OPTIONS[boost]} nudge`}
                >
                  <div className="space-y-3">
                    <div role="radiogroup" aria-label="Show best sellers first" className="grid grid-cols-4 gap-1.5">
                      {BOOST_OPTIONS.map((o, i) => (
                        <button
                          key={o}
                          type="button"
                          role="radio"
                          aria-checked={boost === i}
                          onClick={() => setBoost(i)}
                          className={cn(
                            "flex flex-col items-center gap-1.5 rounded-xl border px-1 pb-2 pt-2.5 text-xs font-medium transition-colors",
                            boost === i
                              ? "border-foreground bg-background text-foreground"
                              : "border-transparent bg-muted text-muted-foreground hover:text-foreground",
                          )}
                        >
                          <span className="flex h-4 items-end gap-0.5" aria-hidden>
                            {[1, 2, 3].map((n) => (
                              <span
                                key={n}
                                className={cn("w-1 rounded-sm", n <= i ? "bg-foreground" : "bg-border")}
                                style={{ height: `${n * 5 + 1}px` }}
                              />
                            ))}
                          </span>
                          {o}
                        </button>
                      ))}
                    </div>
                    <p key={boost} className="text-xs leading-4 text-muted-foreground animate-fade-in">
                      {BOOST_EFFECT[boost]}
                    </p>
                    <a
                      href="#"
                      onClick={(e) => e.preventDefault()}
                      className="flex items-center justify-between rounded-xl bg-muted px-3 py-2 text-xs text-foreground transition-colors hover:bg-muted/70"
                    >
                      <span>Choose what “popular” means</span>
                      <span className="flex items-center gap-1 font-semibold">
                        Algo Lab
                        <ExternalLink className="size-3" aria-hidden />
                      </span>
                    </a>
                  </div>
                </SettingCard>

                {/* ---------- per-search rules */}
                <SettingCard
                  value="rules"
                  icon={<Flag className="size-4" aria-hidden />}
                  title="Searches with their own rules"
                  summary={`${STRATEGIES.length} rules`}
                >
                  <div className="space-y-2">
                    <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-background">
                      {STRATEGIES.map((s) => (
                        <li key={s.name}>
                          <button type="button" className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-muted">
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-medium text-foreground">{s.name}</span>
                              <span className="block truncate text-xs text-muted-foreground">{s.meta}</span>
                            </span>
                            <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                          </button>
                        </li>
                      ))}
                      <li>
                        <button type="button" className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-semibold text-foreground transition-colors hover:bg-muted">
                          <Plus className="size-4" aria-hidden />
                          Add rules for a search
                        </button>
                      </li>
                    </ul>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSettingsTab("syn")}
                        className="flex items-center gap-2 rounded-xl bg-muted px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted/70"
                      >
                        <Equal className="size-3.5" aria-hidden />
                        Synonyms
                      </button>
                      <button
                        type="button"
                        title="Send a search straight to a page, like “sale” to your sale page"
                        className="flex items-center gap-2 rounded-xl bg-muted px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted/70"
                      >
                        <CornerUpRight className="size-3.5" aria-hidden />
                        Redirects
                      </button>
                    </div>
                  </div>
                </SettingCard>
              </Accordion>

              <p className="mt-4 flex items-start gap-2 px-1 text-xs leading-4 text-muted-foreground">
                <Lightbulb className="mt-px size-3.5 shrink-0" aria-hidden />
                Spelling mistakes, word order and languages are handled for you.
              </p>
            </TabsContent>

            <TabsContent value="syn" className="mt-0 min-h-0 flex-1 overflow-y-auto px-3 pb-4 pt-3">
              <div className="space-y-3">
                <p className="px-1 text-xs leading-4 text-muted-foreground">
                  Shoppers don’t always use your words. Link words that mean the same, so nobody leaves empty-handed.
                </p>

                {synForm ? (
                  <div className="space-y-3 rounded-2xl border border-border bg-background p-3 animate-fade-in-up">
                    <div className="space-y-1">
                      <Label htmlFor="syn-a" className="text-xs text-muted-foreground">When shoppers type</Label>
                      <Input id="syn-a" value={synA} onChange={(e) => setSynA(e.target.value)} placeholder="shades" className="h-9" autoFocus />
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground" aria-hidden>
                      <span className="h-px flex-1 bg-border" />
                      {synMutual ? <Equal className="size-3.5" /> : <ArrowDown className="size-3.5" />}
                      <span className="h-px flex-1 bg-border" />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="syn-b" className="text-xs text-muted-foreground">Also show results for</Label>
                      <Input id="syn-b" value={synB} onChange={(e) => setSynB(e.target.value)} placeholder="sun glasses" className="h-9" />
                    </div>
                    <Label className="flex cursor-pointer items-center justify-between rounded-xl bg-muted px-3 py-2 text-xs font-medium">
                      Works both ways
                      <Switch checked={synMutual} onCheckedChange={setSynMutual} className="scale-75" />
                    </Label>
                    <div className="grid grid-cols-2 gap-2">
                      <Button variant="secondary" size="sm" onClick={() => setSynForm(false)}>Cancel</Button>
                      <Button size="sm" disabled={!synA.trim() || !synB.trim()} onClick={addSynonym}>Add</Button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-[1fr_auto] gap-2">
                    <Button size="sm" className="gap-1.5 rounded-full" onClick={() => setSynForm(true)}>
                      <Plus aria-hidden />
                      Add synonym
                    </Button>
                    <Button variant="outline" size="sm" className="rounded-full">Import</Button>
                  </div>
                )}

                {synonyms.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-border px-4 py-8 text-center text-xs text-muted-foreground">
                    No synonyms yet. Add one when shoppers use words your catalog doesn’t.
                  </div>
                ) : (
                  <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-background">
                    {synonyms.map((s, i) => (
                      <li key={`${s.a}-${i}`} className="group flex items-center gap-2 py-2.5 pl-3 pr-1.5">
                        <span className="min-w-0 truncate text-sm font-medium text-foreground">{s.a}</span>
                        <span
                          className="flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"
                          title={s.type === "mutual" ? "Works both ways" : "One way"}
                        >
                          {s.type === "mutual" ? <Equal className="size-3" aria-label="both ways" /> : <ArrowRight className="size-3" aria-label="one way" />}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-sm text-foreground">{s.b}</span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-7 opacity-60 transition-opacity group-hover:opacity-100"
                          aria-label={`Delete ${s.a}`}
                          onClick={() => setSynonyms((ss) => ss.filter((_, j) => j !== i))}
                        >
                          <Trash2 aria-hidden />
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="flex items-center gap-3 px-1 text-[11px] text-muted-foreground">
                  <span className="flex items-center gap-1"><ArrowRight className="size-3" aria-hidden /> one way</span>
                  <span className="flex items-center gap-1"><Equal className="size-3" aria-hidden /> both ways</span>
                  <span className="ml-auto">Try them in the preview</span>
                </p>
              </div>
            </TabsContent>
          </Tabs>
        </aside>

        {/* ---------------------------------------------------- preview */}
        <main className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border bg-card">
          <div className="space-y-3 border-b border-border px-5 py-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <h2 className="truncate text-base font-semibold text-foreground">Your search results</h2>
                {dirty && (
                  <Badge tone="amber" size="sm" className="shrink-0">
                    Draft
                  </Badge>
                )}
              </div>
              <Segmented<"grid" | "list">
                label="Layout"
                value={view}
                onChange={setView}
                options={[
                  { value: "grid", label: "Grid" },
                  { value: "list", label: "List" },
                ]}
              />
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <Label className="flex cursor-pointer items-center gap-2 text-sm font-normal">
                <Switch checked={showHidden} onCheckedChange={setShowHidden} />
                Below threshold ({hidden.length})
              </Label>
              <Label className="flex cursor-pointer items-center gap-2 text-sm font-normal">
                <Switch checked={details} onCheckedChange={setDetails} />
                Scoring details
              </Label>
            </div>
          </div>

          <div className="space-y-3 border-b border-border px-5 py-4">
            <div className="flex items-center gap-2">
              <div className="relative min-w-0 max-w-md flex-1">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search results for…"
                  className="pl-9 pr-9"
                  aria-label="Search results for"
                />
                {query && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setQuery("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                )}
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" className="shrink-0 gap-1.5">
                    Top searches
                    <ChevronDown aria-hidden />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-80 p-2">
                  <Segmented<"top" | "zero">
                    label="Search lists"
                    value={topTab}
                    onChange={setTopTab}
                    options={[
                      { value: "top", label: "Top searches" },
                      { value: "zero", label: `No results (${NO_RESULT_SEARCHES.length})` },
                    ]}
                  />
                  <div className="mt-2">
                    {(topTab === "top" ? TOP_SEARCHES : NO_RESULT_SEARCHES).map((t) => (
                      <DropdownMenuItem key={t.q} onSelect={() => setQuery(t.q)} className="flex items-center justify-between gap-3 py-2">
                        <span className="font-medium">{t.q}</span>
                        <span className="text-xs text-muted-foreground">
                          {t.searches} searches
                          {"results" in t ? ` · ${t.results} now` : ""}
                        </span>
                      </DropdownMenuItem>
                    ))}
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-muted-foreground">Try</span>
              {SAMPLE_QUERIES.map((q) => (
                <Button
                  key={q}
                  variant={norm(query) === q ? "secondary" : "outline"}
                  size="sm"
                  className="relative h-7 rounded-full px-3 text-xs"
                  onClick={() => setQuery(q)}
                >
                  {q}
                  {changedQueries.has(q) && (
                    <span className="size-1.5 rounded-full bg-foreground" aria-label="changes with your edits" />
                  )}
                </Button>
              ))}
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
            {!norm(query) ? (
              <div className="flex h-full flex-col items-center justify-center gap-1 py-20 text-center">
                <p className="text-base font-semibold text-foreground">Results show here</p>
                <p className="text-sm text-muted-foreground">Type a search, or pick one above.</p>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-foreground">
                    <strong>{visible.length}</strong> {visible.length === 1 ? "result" : "results"} for “{query}”
                    {hidden.length > 0 && (
                      <span className="text-muted-foreground"> · {hidden.length} below the threshold</span>
                    )}
                  </p>
                  <div className="flex items-center gap-4 text-xs text-muted-foreground">
                    <Legend className="bg-foreground" label="Keyword match" />
                    <Legend className="bg-muted-foreground/50" label="Semantic match" />
                    <span className="flex items-center gap-1.5">
                      <span className="h-3 w-px bg-foreground" aria-hidden />
                      Match threshold
                    </span>
                  </div>
                </div>

                {visible.length === 0 ? (
                  <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-border px-6 py-14 text-center">
                    <div className="space-y-1">
                      <p className="text-base font-semibold text-foreground">No results for “{query}”</p>
                      <p className="text-sm text-muted-foreground">
                        Shoppers see an empty page. Wingz can check the settings that empty a search.
                      </p>
                    </div>
                    <Button variant="outline" className="gap-2" onClick={() => askWingz(`Why does “${norm(query)}” return nothing?`)}>
                      <NavWingzIcon className="size-4" aria-hidden />
                      Ask Wingz why
                    </Button>
                  </div>
                ) : (
                  <ResultList items={visible} view={view} details={details} thr={thr} />
                )}

                {showHidden && hidden.length > 0 && (
                  <div className="space-y-4 border-t border-dashed border-border pt-6">
                    <div>
                      <p className="text-sm font-semibold text-foreground">Below the threshold ({hidden.length})</p>
                      <p className="text-sm text-muted-foreground">
                        Shoppers don’t see these. Slide toward Broad to bring them back.
                      </p>
                    </div>
                    <ResultList items={hidden} view={view} details={details} thr={thr} dimmed />
                  </div>
                )}
              </div>
            )}
          </div>
        </main>

        {/* ---------------------------------------------------- assistant */}
        {/* Stays mounted so the conversation survives closing; width + fade + slide on open/close. */}
        <div
          data-open={aiOpen}
          inert={!aiOpen}
          aria-hidden={!aiOpen}
          className={cn(
            "group/ai flex shrink-0 justify-end overflow-hidden transition-[width,margin,opacity] duration-500 ease-in-out motion-reduce:transition-none",
            aiOpen ? "w-[clamp(320px,24vw,384px)] opacity-100" : "-ml-5 w-0 opacity-0",
          )}
        >
          <SearchAssistantPanel api={assistantApi} ask={ask} onClose={() => setAiOpen(false)} />
        </div>
      </div>
    </div>
  );
}

/** A collapsible settings group, styled like a compact app settings card. */
function SettingCard({
  value,
  icon,
  title,
  summary,
  badge,
  highlight,
  children,
}: {
  value: string;
  icon: React.ReactNode;
  title: string;
  summary: string;
  badge?: React.ReactNode;
  highlight?: boolean;
  children: React.ReactNode;
}) {
  return (
    <AccordionItem
      value={value}
      className={cn(
        "overflow-hidden rounded-2xl border border-border bg-background transition-shadow duration-500",
        highlight && "ring-2 ring-foreground/20",
      )}
    >
      <AccordionTrigger className="gap-3 px-3 py-3 hover:no-underline [&[data-state=open]_.summary]:hidden">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate text-sm font-semibold text-foreground">{title}</span>
            {badge}
          </span>
          <span className="summary block truncate text-xs font-normal text-muted-foreground">{summary}</span>
        </span>
      </AccordionTrigger>
      <AccordionContent className="px-3 pb-3 pt-1">{children}</AccordionContent>
    </AccordionItem>
  );
}

const IMPORTANCE_BARS: Record<Exclude<Importance, "custom">, number> = { high: 3, medium: 2, low: 1 };

/** Importance as signal bars; tap to choose High, Medium, Low or a custom 0–10 value. */
function ImportancePicker({ field, onChange }: { field: Field; onChange: (p: Partial<Field>) => void }) {
  const bars =
    field.importance === "custom" ? Math.max(0, Math.round((field.weight / 10) * 3)) : IMPORTANCE_BARS[field.importance];
  const label = field.importance === "custom" ? `Custom ${field.weight}` : field.importance[0].toUpperCase() + field.importance.slice(1);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`${ATTR_LABEL[field.key]} importance: ${label}`}
          className="flex h-7 w-[84px] items-center gap-1.5 rounded-full bg-muted px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted/70"
        >
          <span className="flex h-3 items-end gap-px" aria-hidden>
            {[1, 2, 3].map((n) => (
              <span key={n} className={cn("w-[3px] rounded-[1px]", n <= bars ? "bg-foreground" : "bg-border")} style={{ height: `${n * 3 + 3}px` }} />
            ))}
          </span>
          <span className="truncate">{label}</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        {(["high", "medium", "low"] as const).map((v) => (
          <DropdownMenuItem key={v} onSelect={() => onChange({ importance: v })} className="justify-between">
            <span className="capitalize">{v}</span>
            {field.importance === v && <Check aria-hidden />}
          </DropdownMenuItem>
        ))}
        <div className="flex items-center justify-between gap-2 px-2 py-1.5 text-sm">
          <span>Custom</span>
          <Input
            type="number"
            min={0}
            max={10}
            step={0.5}
            value={field.weight}
            onKeyDown={(e) => e.stopPropagation()}
            onChange={(e) =>
              onChange({ importance: "custom", weight: Math.max(0, Math.min(10, Number(e.target.value) || 0)) })
            }
            className="h-7 w-16"
            title="Your own importance, from 0 (ignore) to 10 (matters most)"
            aria-label={`${ATTR_LABEL[field.key]} custom importance, 0 to 10`}
          />
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The slider position, shown as what shoppers get: how results are judged and how many they see. */
function BalanceVisual({ level, query, count }: { level: number; query: string; count: number }) {
  const b = BALANCE[level];
  const exact = 100 - b.sem;
  const amount = BALANCE.length - level; // 5 = lots of results, 1 = few
  return (
    <div className="space-y-4 rounded-xl bg-muted px-4 py-4">
      <p key={level} className="text-sm leading-5 text-foreground animate-fade-in">
        {b.detail}
      </p>

      {/* what counts when matching */}
      <div className="space-y-2">
        <p className="text-xs font-medium text-muted-foreground">What a match is based on</p>
        <div
          className="flex h-2.5 overflow-hidden rounded-full bg-background"
          role="img"
          aria-label={`${exact}% exact words, ${b.sem}% similar meaning`}
        >
          <span className="h-full bg-foreground transition-[width] duration-500 ease-in-out" style={{ width: `${exact}%` }} />
          <span className="h-full bg-muted-foreground/40 transition-[width] duration-500 ease-in-out" style={{ width: `${b.sem}%` }} />
        </div>
        <div className="flex justify-between gap-2 whitespace-nowrap text-xs">
          <span className="flex items-center gap-1.5 text-foreground">
            <span className="size-2 rounded-full bg-foreground" aria-hidden />
            Exact words <span className="tabular-nums text-muted-foreground">{exact}%</span>
          </span>
          <span className="flex items-center gap-1.5 text-foreground">
            <span className="size-2 rounded-full bg-muted-foreground/40" aria-hidden />
            Similar meaning <span className="tabular-nums text-muted-foreground">{b.sem}%</span>
          </span>
        </div>
      </div>

      {/* how many results shoppers see */}
      <div className="flex items-end justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">Results shoppers see</p>
          <div
            className="flex h-6 items-end gap-1"
            role="img"
            aria-label={`${amount} of 5: ${amount >= 4 ? "many" : amount === 3 ? "some" : "few"} results`}
            title={`Products need a match score of ${b.thr.toFixed(2)} or more to show`}
          >
            {[1, 2, 3, 4, 5].map((n) => (
              <span
                key={n}
                className={cn(
                  "w-2.5 rounded-sm transition-colors duration-500",
                  n <= amount ? "bg-foreground" : "bg-background",
                )}
                style={{ height: `${8 + n * 3.2}px` }}
              />
            ))}
            <span className="ml-1.5 text-xs font-medium text-foreground">
              {amount >= 4 ? "Many" : amount === 3 ? "Some" : "Few"}
            </span>
          </div>
        </div>
        {query && (
          <p className="text-right text-xs leading-4 text-muted-foreground">
            “{query}” shows
            <br />
            <span key={count} className="text-base font-semibold tabular-nums text-foreground animate-fade-in">
              {count}
            </span>{" "}
            {count === 1 ? "product" : "products"}
          </p>
        )}
      </div>
    </div>
  );
}

function SetByWingz() {
  return (
    <span className="flex items-center gap-1.5 rounded-full bg-background px-2 py-0.5 text-xs font-medium text-foreground shadow-sm animate-fade-in">
      <NavWingzIcon className="size-3" aria-hidden />
      Set by Wingz
    </span>
  );
}

/* ---------------------------------------------------------- result views */

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={cn("size-2 rounded-full", className)} aria-hidden />
      {label}
    </span>
  );
}

function ScoreBar({ s, thr, tall }: { s: Scored; thr: number; tall?: boolean }) {
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  return (
    <div className={cn("relative", tall ? "h-2.5" : "h-1.5")}>
      <div className="absolute inset-0 flex overflow-hidden rounded-full bg-muted">
        <span className="h-full bg-foreground" style={{ width: pct(s.kPts) }} />
        <span className="h-full bg-muted-foreground/50" style={{ width: pct(s.sPts) }} />
        <span className="h-full bg-muted-foreground/25" style={{ width: pct(s.boost) }} />
      </div>
      <span
        className="absolute -bottom-1 -top-1 w-px bg-foreground"
        style={{ left: pct(thr) }}
        title={`Match threshold ${thr.toFixed(2)}`}
        aria-hidden
      />
    </div>
  );
}

function ScoreDetails({ s, thr }: { s: Scored; thr: number }) {
  const parts = [
    {
      label: "Keyword match",
      pts: s.kPts,
      formula: s.where ? `best in ${ATTR_LABEL[s.where]}${s.via ? ` via “${s.via}”` : ""}` : "no word found",
      dot: "bg-foreground",
    },
    { label: "Semantic match", pts: s.sPts, formula: "close in meaning", dot: "bg-muted-foreground/50" },
  ];
  if (s.boost > 0) parts.push({ label: "Popularity", pts: s.boost, formula: "boost", dot: "bg-muted-foreground/25" });
  const shown = s.total >= thr;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm font-semibold">
        <span>Ranking score</span>
        <span className="tabular-nums">{s.total.toFixed(2)}</span>
      </div>
      <ScoreBar s={s} thr={thr} tall />
      <div className="flex gap-4">
        {parts.map((d) => (
          <div key={d.label} className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              <span className={cn("size-2 shrink-0 rounded-full", d.dot)} aria-hidden />
              <span className="truncate">{d.label}</span>
              <span className="ml-auto tabular-nums">{d.pts.toFixed(2)}</span>
            </div>
            <p className="truncate pl-3.5 text-xs text-muted-foreground">{d.formula}</p>
          </div>
        ))}
      </div>
      <p className={cn("flex items-center gap-1.5 text-xs font-medium", shown ? "text-success-fg" : "text-muted-foreground")}>
        {shown && <Check className="size-3.5" aria-hidden />}
        {shown ? "Shown: above the threshold" : `Hidden: ${(thr - s.total).toFixed(2)} under the threshold`}
      </p>
    </div>
  );
}

function ProductThumb({ size, product }: { size: "lg" | "sm"; product: (typeof PRODUCTS)[number] }) {
  const [failed, setFailed] = useState(false);
  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden bg-muted text-muted-foreground",
        size === "lg" ? "aspect-square w-full rounded-lg" : "size-12 rounded-md",
      )}
    >
      {failed ? (
        <ImageIcon className={size === "lg" ? "size-8" : "size-5"} aria-hidden />
      ) : (
        <img
          src={`/commerce/products/${product.img}.webp`}
          alt={product.name}
          loading="lazy"
          onError={() => setFailed(true)}
          className="size-full object-contain mix-blend-multiply"
        />
      )}
    </div>
  );
}

function ResultList({
  items,
  view,
  details,
  thr,
  dimmed,
}: {
  items: Scored[];
  view: "grid" | "list";
  details: boolean;
  thr: number;
  dimmed?: boolean;
}) {
  if (!items.length)
    return <p className="py-10 text-center text-sm text-muted-foreground">No product passes the threshold for this search.</p>;

  if (view === "list")
    return (
      <ul className={cn("divide-y divide-border", dimmed && "opacity-60")}>
        {items.map((s, n) => {
          const p = PRODUCTS[s.i];
          return (
            <li key={s.i} className="flex items-start gap-4 py-4">
              <span className="w-6 pt-3 text-sm font-semibold tabular-nums text-muted-foreground">{dimmed ? "–" : n + 1}</span>
              <ProductThumb size="sm" product={p} />
              <div className="min-w-0 flex-1 pt-1">
                <p className="truncate text-sm font-semibold text-foreground">{p.name}</p>
                <p className="text-sm text-muted-foreground">{p.price}</p>
              </div>
              <div className="w-[360px] shrink-0 pt-2">
                {details ? (
                  <ScoreDetails s={s} thr={thr} />
                ) : (
                  <div className="flex items-center justify-end gap-3">
                    <div className="w-32"><ScoreBar s={s} thr={thr} /></div>
                    <span className="w-9 text-right text-sm font-semibold tabular-nums">{s.total.toFixed(2)}</span>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    );

  return (
    <div
      className={cn(
        "grid gap-5",
        details ? "grid-cols-[repeat(auto-fill,minmax(260px,1fr))]" : "grid-cols-[repeat(auto-fill,minmax(184px,1fr))]",
        dimmed && "opacity-60",
      )}
    >
      {items.map((s, n) => {
        const p = PRODUCTS[s.i];
        return (
          <div key={s.i} className="space-y-3 rounded-xl border border-border p-3">
            <div className="relative">
              <ProductThumb size="lg" product={p} />
              {!dimmed && (
                <span className="absolute left-2 top-2 rounded-md bg-background px-1.5 py-0.5 text-xs font-semibold tabular-nums text-foreground shadow-sm">
                  #{n + 1}
                </span>
              )}
            </div>
            <div>
              <p className="truncate text-sm font-semibold text-foreground">{p.name}</p>
              <p className="text-sm text-muted-foreground">{p.price}</p>
            </div>
            {details ? (
              <ScoreDetails s={s} thr={thr} />
            ) : (
              <div className="flex items-center gap-3">
                <div className="flex-1"><ScoreBar s={s} thr={thr} /></div>
                <span className="text-sm font-semibold tabular-nums">{s.total.toFixed(2)}</span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
