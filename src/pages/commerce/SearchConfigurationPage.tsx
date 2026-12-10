/**
 * Commerce → Search → Configuration (v1, no AI).
 * Body follows the "5c · Search configuration v1" artboard: left settings panel
 * (one Discovery↔Precision slider, importance per field with Custom, boost, rules,
 * synonyms) and a live results preview on the right. Chrome comes from AppLayout.
 * Everything is client-side over dummy data.
 */

import { useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  ImageIcon,
  Info,
  Plus,
  Search,
  Trash2,
  Undo2,
  X,
} from "@/components/icons/protoLucide";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import SearchConfigHeader from "@/components/commerce/SearchConfigHeader";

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

const PRODUCTS = [
  { name: "Longines Master Collection", price: "€1,499.99", popularity: 0.4 },
  { name: "Brown Leather Belt Watch", price: "€89.99", popularity: 0.7 },
  { name: "Tartan Dress", price: "€39.99", popularity: 0.6 },
  { name: "Sports Sneakers Off White Red", price: "€119.99", popularity: 0.9 },
  { name: "Tropical Earring", price: "€19.99", popularity: 0.8 },
  { name: "Corset With Black Skirt", price: "€79.99", popularity: 0.3 },
  { name: "Black Women’s Gown", price: "€129.99", popularity: 0.5 },
  { name: "Black Sun Glasses", price: "€29.99", popularity: 0.6 },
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
  { label: "Max discovery", thr: 0.1, sem: 80, detail: "Shows almost everything related. Expect long result pages." },
  { label: "Discovery", thr: 0.2, sem: 65, detail: "Leans on meaning: related products show up even without the exact words." },
  { label: "Balanced", thr: 0.3, sem: 50, detail: "Keywords and meaning count the same. A good start for most catalogs." },
  { label: "Precision", thr: 0.4, sem: 35, detail: "Leans on keywords: fewer results, closer to what was typed." },
  { label: "Max precision", thr: 0.5, sem: 20, detail: "Only close matches. Some searches may return nothing." },
];

const BOOST_OPTIONS = ["Off", "Low", "Medium", "High"] as const;
const BOOST_FACTOR = [0, 0.05, 0.1, 0.18];
const BOOST_EFFECT = [
  "Popularity does not change the order.",
  "Popular products move up a little when scores are close.",
  "Popular products move up when scores are close.",
  "Popular products move up even past slightly better matches.",
];

const STRATEGIES = [
  { name: "Black Friday – dresses", meta: "3 searches · precision, 2 pins" },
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

function Note({ tone = "neutral", children }: { tone?: "neutral" | "success" | "info"; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "rounded-lg px-4 py-3 text-sm leading-5",
        tone === "neutral" && "bg-muted text-foreground",
        tone === "success" && "bg-success-bg text-success-fg",
        tone === "info" && "bg-info-bg text-info-fg",
      )}
    >
      {children}
    </div>
  );
}

function SectionTitle({ children, hint }: { children: React.ReactNode; hint?: string }) {
  return (
    <div className="space-y-1">
      <h3 className="text-sm font-semibold text-foreground">{children}</h3>
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ page */

export default function SearchConfigurationPage() {
  // settings
  const [level, setLevel] = useState(2);
  const [fields, setFields] = useState<Field[]>(INITIAL_FIELDS);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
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

  return (
    <div className="flex h-full min-h-0 flex-col px-12 pb-10 pt-10">
      <SearchConfigHeader dirty={dirty} onSave={() => setSaved(snapshot)} />

      {/* page heading */}
      <div className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Search configuration</h1>
      </div>

      <div className="flex min-h-0 flex-1 gap-8">
        {/* ---------------------------------------------------- settings */}
        <aside className="flex w-[520px] shrink-0 flex-col overflow-hidden rounded-2xl border border-border bg-card">
          <Tabs defaultValue="rel" className="flex min-h-0 flex-1 flex-col">
            <div className="px-6 pt-5">
              <TabsList variant="underline" className="w-full">
                <TabsTrigger value="rel">Relevance</TabsTrigger>
                <TabsTrigger value="syn">
                  Synonyms <span className="ml-1.5 text-muted-foreground">{synonyms.length}</span>
                </TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="rel" className="mt-0 min-h-0 flex-1 overflow-y-auto px-6 py-6">
              <div className="space-y-8">
                {/* precision ↔ discovery */}
                <section className="space-y-4">
                  <SectionTitle>Precision or discovery</SectionTitle>
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-foreground">Discovery</span>
                    <Badge variant="outline">{BALANCE[level].label}</Badge>
                    <span className="font-medium text-foreground">Precision</span>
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
                    aria-label="Precision or discovery"
                  />
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>More results, more scroll</span>
                    <span>Fewer, closer results</span>
                  </div>
                  <Note>
                    <p>{BALANCE[level].detail}</p>
                    <p className="mt-1 text-muted-foreground">
                      Match threshold {thr.toFixed(2)} · meaning {BALANCE[level].sem}% · keywords{" "}
                      {100 - BALANCE[level].sem}%
                    </p>
                  </Note>
                  {tuned ? (
                    <Note tone="success">
                      <div className="flex items-start justify-between gap-3">
                        <p>
                          Tested 10 setups on your top 50 searches. <strong>Precision</strong> gave the best
                          click-through: +6% on “dress”, fewer earrings in the results.
                        </p>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="shrink-0 gap-1.5"
                          onClick={() => {
                            setLevel(tuned.from);
                            setTuned(null);
                          }}
                        >
                          <Undo2 aria-hidden />
                          Undo
                        </Button>
                      </div>
                    </Note>
                  ) : (
                    <Button variant="secondary" className="w-full" onClick={autoTune} disabled={tuning}>
                      {tuning ? "Testing 10 setups…" : "Auto-tune on my top searches"}
                    </Button>
                  )}
                </section>

                <Separator />

                {/* searchable fields */}
                <section className="space-y-4">
                  <SectionTitle hint="Where to look for the words of a search, and how much each field counts. “Meaning” also matches related words.">
                    Searchable fields
                  </SectionTitle>
                  <ul className="divide-y divide-border rounded-lg border border-border">
                    {fields.map((f, idx) => (
                      <li key={f.key} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2.5 px-4 py-3">
                        <span className="text-sm font-medium text-foreground">{ATTR_LABEL[f.key]}</span>
                        <div className="col-span-2 row-start-2 flex items-center gap-3">
                        <Segmented<Importance>
                          label={`${ATTR_LABEL[f.key]} importance`}
                          value={f.importance}
                          onChange={(v) => updateField(f.key, { importance: v })}
                          options={[
                            { value: "high", label: "High" },
                            { value: "medium", label: "Medium" },
                            { value: "low", label: "Low" },
                            { value: "custom", label: "Custom" },
                          ]}
                        />
                        {f.importance === "custom" && (
                          <Input
                            type="number"
                            min={0}
                            max={10}
                            step={0.5}
                            value={f.weight}
                            onChange={(e) =>
                              updateField(f.key, {
                                weight: Math.max(0, Math.min(10, Number(e.target.value) || 0)),
                              })
                            }
                            className="h-8 w-16"
                            aria-label={`${ATTR_LABEL[f.key]} weight`}
                          />
                        )}
                        </div>
                        <div className="col-start-2 row-start-1 flex items-center gap-1">
                          <Label className="mr-2 flex cursor-pointer items-center gap-1.5 text-xs font-normal text-muted-foreground">
                            <Checkbox
                              checked={f.meaning}
                              onCheckedChange={(c) => updateField(f.key, { meaning: c === true })}
                            />
                            Meaning
                          </Label>
                          {showAdvanced && (
                            <>
                              <Button variant="ghost" size="icon" className="size-7" aria-label="Move up" disabled={idx === 0} onClick={() => moveField(idx, -1)}>
                                <ChevronUp aria-hidden />
                              </Button>
                              <Button variant="ghost" size="icon" className="size-7" aria-label="Move down" disabled={idx === fields.length - 1} onClick={() => moveField(idx, 1)}>
                                <ChevronDown aria-hidden />
                              </Button>
                            </>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-7"
                            aria-label={`Remove ${ATTR_LABEL[f.key]}`}
                            disabled={fields.length === 1}
                            onClick={() => setFields((fs) => fs.filter((x) => x.key !== f.key))}
                          >
                            <Trash2 aria-hidden />
                          </Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                  <div className="flex items-center justify-between">
                    <Button variant="outline" size="sm" className="gap-1.5" disabled={!unused.length} onClick={() => setAddOpen((o) => !o)}>
                      <Plus aria-hidden />
                      Add other searchable attributes
                    </Button>
                    <Button variant="link" size="sm" className="px-0" onClick={() => setShowAdvanced((v) => !v)}>
                      {showAdvanced ? "Hide order" : "Change order"}
                    </Button>
                  </div>
                  {addOpen && unused.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {unused.map((k) => (
                        <Button
                          key={k}
                          variant="secondary"
                          size="sm"
                          className="gap-1.5"
                          onClick={() => {
                            setFields((fs) => [...fs, { key: k, importance: "low", weight: 4, meaning: false }]);
                            if (unused.length === 1) setAddOpen(false);
                          }}
                        >
                          <Plus aria-hidden />
                          {ATTR_LABEL[k]}
                        </Button>
                      ))}
                    </div>
                  )}
                </section>

                <Separator />

                {/* boost */}
                <section className="space-y-4">
                  <SectionTitle hint="One level, instead of the custom ranking rules on popularity and boosts.">
                    Boost popular products
                  </SectionTitle>
                  <Segmented
                    label="Boost popular products"
                    size="md"
                    value={String(boost)}
                    onChange={(v) => setBoost(Number(v))}
                    options={BOOST_OPTIONS.map((o, i) => ({ value: String(i), label: o }))}
                  />
                  <Note>{BOOST_EFFECT[boost]}</Note>
                  <p className="text-sm text-muted-foreground">
                    Applies to all searches. What counts as popular is set on the algo.{" "}
                    <a href="#" onClick={(e) => e.preventDefault()} className="inline-flex items-center gap-1 font-medium text-foreground underline-offset-2 hover:underline">
                      Edit in the Algo Lab
                      <ExternalLink className="size-3.5" aria-hidden />
                    </a>
                  </p>
                </section>

                <Separator />

                {/* query specific rules */}
                <section className="space-y-4">
                  <SectionTitle hint="For one search or a group of searches: its own precision, pins and filters.">
                    Query specific rules
                  </SectionTitle>
                  <ul className="divide-y divide-border rounded-lg border border-border">
                    {STRATEGIES.map((s) => (
                      <li key={s.name} className="flex items-center gap-3 px-4 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-foreground">{s.name}</p>
                          <p className="text-xs text-muted-foreground">{s.meta}</p>
                        </div>
                        <Button variant="ghost" size="sm">Open</Button>
                      </li>
                    ))}
                  </ul>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" className="gap-1.5">
                      <Plus aria-hidden />
                      Create a custom strategy
                    </Button>
                    <Button variant="outline" size="sm">Synonyms</Button>
                    <Button variant="outline" size="sm">Redirections</Button>
                  </div>
                </section>

                <Note tone="info">
                  <div className="flex gap-2.5">
                    <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
                    <p>
                      <strong>Handled by the engine now.</strong> The order of ranking rules (words, typo,
                      proximity, attribute, exactness) and the typo tables are no longer settings. They are one
                      ranking formula, tuned and tested per language.
                    </p>
                  </div>
                </Note>
              </div>
            </TabsContent>

            <TabsContent value="syn" className="mt-0 min-h-0 flex-1 overflow-y-auto px-6 py-6">
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-4">
                  <p className="text-sm text-muted-foreground">
                    “tshirt = tee-shirt”: a search for one also finds the other.
                  </p>
                  <div className="flex shrink-0 gap-2">
                    <Button variant="outline" size="sm">Import</Button>
                    <Button size="sm" className="gap-1.5" onClick={() => setSynForm(true)}>
                      <Plus aria-hidden />
                      Add synonym
                    </Button>
                  </div>
                </div>

                {synForm && (
                  <div className="space-y-4 rounded-lg border border-border p-4">
                    <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="syn-a">Keyword</Label>
                        <Input id="syn-a" value={synA} onChange={(e) => setSynA(e.target.value)} placeholder="shades" />
                      </div>
                      <span className="pb-2 text-muted-foreground">→</span>
                      <div className="space-y-1.5">
                        <Label htmlFor="syn-b">Synonyms</Label>
                        <Input id="syn-b" value={synB} onChange={(e) => setSynB(e.target.value)} placeholder="sun glasses" />
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <Label className="flex cursor-pointer items-center gap-2 font-normal">
                        <Checkbox checked={synMutual} onCheckedChange={(c) => setSynMutual(c === true)} />
                        Mutual
                      </Label>
                      <div className="flex gap-2">
                        <Button variant="ghost" size="sm" onClick={() => setSynForm(false)}>Cancel</Button>
                        <Button size="sm" disabled={!synA.trim() || !synB.trim()} onClick={addSynonym}>Save rule</Button>
                      </div>
                    </div>
                  </div>
                )}

                <div className="overflow-hidden rounded-lg border border-border">
                  <table className="w-full text-sm">
                    <thead className="bg-muted text-left text-xs text-muted-foreground">
                      <tr>
                        <th className="px-4 py-2.5 font-medium">Type</th>
                        <th className="px-4 py-2.5 font-medium">Keyword</th>
                        <th className="px-4 py-2.5 font-medium">Synonyms</th>
                        <th className="w-10" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {synonyms.map((s, i) => (
                        <tr key={`${s.a}-${i}`}>
                          <td className="px-4 py-3 text-muted-foreground">{s.type === "mutual" ? "Mutual" : "One-way"}</td>
                          <td className="px-4 py-3 font-medium text-foreground">{s.a}</td>
                          <td className="px-4 py-3 text-foreground">{s.b}</td>
                          <td className="pr-2">
                            <Button variant="ghost" size="icon" className="size-7" aria-label={`Delete ${s.a}`} onClick={() => setSynonyms((ss) => ss.filter((_, j) => j !== i))}>
                              <Trash2 aria-hidden />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-xs text-muted-foreground">
                  {synonyms.length} {synonyms.length === 1 ? "rule" : "rules"}
                </p>
              </div>
            </TabsContent>
          </Tabs>
        </aside>

        {/* ---------------------------------------------------- preview */}
        <main className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border px-6 py-4">
            <div className="flex items-center gap-3">
              <h2 className="text-base font-semibold text-foreground">Your search results</h2>
              {dirty && <Badge variant="outline">Showing your unsaved changes</Badge>}
            </div>
            <div className="flex items-center gap-5">
              <Label className="flex cursor-pointer items-center gap-2 text-sm font-normal">
                <Switch checked={showHidden} onCheckedChange={setShowHidden} />
                Show products below threshold ({hidden.length})
              </Label>
              <Label className="flex cursor-pointer items-center gap-2 text-sm font-normal">
                <Switch checked={details} onCheckedChange={setDetails} />
                Scoring details
              </Label>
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
          </div>

          <div className="space-y-4 border-b border-border px-6 py-5">
            <div className="flex items-center gap-3">
              <div className="relative max-w-md flex-1">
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
                  <Button variant="outline" className="gap-1.5">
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

          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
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

                <ResultList items={visible} view={view} details={details} thr={thr} />

                {showHidden && hidden.length > 0 && (
                  <div className="space-y-4 border-t border-dashed border-border pt-6">
                    <div>
                      <p className="text-sm font-semibold text-foreground">Below the threshold ({hidden.length})</p>
                      <p className="text-sm text-muted-foreground">
                        Shoppers don’t see these. Move the slider toward Discovery to bring them back.
                      </p>
                    </div>
                    <ResultList items={hidden} view={view} details={details} thr={thr} dimmed />
                  </div>
                )}
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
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

function ProductThumb({ size }: { size: "lg" | "sm" }) {
  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center bg-muted text-muted-foreground",
        size === "lg" ? "aspect-square w-full rounded-lg" : "size-12 rounded-md",
      )}
    >
      <ImageIcon className={size === "lg" ? "size-8" : "size-5"} aria-hidden />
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
              <ProductThumb size="sm" />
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
              <ProductThumb size="lg" />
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
