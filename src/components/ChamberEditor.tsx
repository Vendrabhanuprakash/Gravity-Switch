import { useRef, useState } from 'react';
import {
  ArrowLeft,
  Download,
  Play,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { CHAPTER_META } from '../game/content';
import { LEVELS } from '../game/levels';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  ChapterKey,
  LevelDef,
  WALL_THICKNESS,
} from '../game/types';

type ToolKind =
  | 'platform'
  | 'spike'
  | 'crystal'
  | 'zone_up'
  | 'zone_down'
  | 'zone_low'
  | 'portal'
  | 'crate'
  | 'switch'
  | 'door'
  | 'polarity_up'
  | 'polarity_down'
  | 'recharge'
  | 'checkpoint'
  | 'spawn'
  | 'exit';

const TOOL_ITEMS: Array<{ id: ToolKind; label: string; color: string }> = [
  { id: 'platform', label: 'Platform', color: '#38bdf8' },
  { id: 'spike', label: 'Spikes', color: '#f43f5e' },
  { id: 'crystal', label: 'Crystal', color: '#22d3ee' },
  { id: 'zone_up', label: 'Zone Up', color: '#a78bfa' },
  { id: 'zone_down', label: 'Zone Down', color: '#06b6d4' },
  { id: 'zone_low', label: 'Low-G Zone', color: '#818cf8' },
  { id: 'portal', label: 'Portal Pair', color: '#2dd4bf' },
  { id: 'crate', label: 'Crate', color: '#fb923c' },
  { id: 'switch', label: 'Switch', color: '#facc15' },
  { id: 'door', label: 'Door', color: '#94a3b8' },
  { id: 'polarity_up', label: 'Gate (Up)', color: '#c084fc' },
  { id: 'polarity_down', label: 'Gate (Down)', color: '#67e8f9' },
  { id: 'recharge', label: 'Recharge', color: '#34d399' },
  { id: 'checkpoint', label: 'Checkpoint', color: '#4ade80' },
  { id: 'spawn', label: 'Move Spawn', color: '#e2e8f0' },
  { id: 'exit', label: 'Move Exit', color: '#10b981' },
];

function createBlankChamber(): LevelDef {
  return {
    id: 1,
    uid: 'custom',
    chapter: 1,
    theme: 'lab',
    name: 'Custom Chamber',
    sector: 'Developer Chamber Editor',
    difficulty: 'medium',
    objective: 'Play-test custom chamber layout.',
    mechanics: ['custom'],
    parTime: 25,
    accentHue: 'cyan',
    spawn: { x: 92, y: ARENA_HEIGHT - WALL_THICKNESS - 38, gravity: 1 },
    exit: { x: 1130, y: ARENA_HEIGHT - WALL_THICKNESS - 94, w: 62, h: 94 },
    platforms: [
      { id: 'wall-top', x: 0, y: 0, w: ARENA_WIDTH, h: WALL_THICKNESS, tone: 'cyan' },
      { id: 'wall-bottom', x: 0, y: ARENA_HEIGHT - WALL_THICKNESS, w: ARENA_WIDTH, h: WALL_THICKNESS, tone: 'cyan' },
      { id: 'wall-left', x: 0, y: WALL_THICKNESS, w: WALL_THICKNESS, h: ARENA_HEIGHT - WALL_THICKNESS * 2, tone: 'cyan' },
      { id: 'wall-right', x: ARENA_WIDTH - WALL_THICKNESS, y: WALL_THICKNESS, w: WALL_THICKNESS, h: ARENA_HEIGHT - WALL_THICKNESS * 2, tone: 'cyan' },
    ],
    crystals: [{ id: 'c1', x: 640, y: 360 }],
  };
}

interface ChamberEditorProps {
  initialLevel?: LevelDef | null;
  onTestPlay: (level: LevelDef) => void;
  onBack: () => void;
}

export function ChamberEditor({ initialLevel, onTestPlay, onBack }: ChamberEditorProps) {
  const [draft, setDraft] = useState<LevelDef>(() =>
    initialLevel ? structuredClone(initialLevel) : createBlankChamber()
  );
  const [tool, setTool] = useState<ToolKind>('platform');
  const [statusMsg, setStatusMsg] = useState<string>('Click anywhere on the grid to place elements.');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const snap = (v: number) => Math.round(v / 20) * 20;

  const handleCanvasClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(WALL_THICKNESS, Math.min(ARENA_WIDTH - WALL_THICKNESS - 20, snap(((e.clientX - rect.left) / rect.width) * ARENA_WIDTH)));
    const y = Math.max(WALL_THICKNESS, Math.min(ARENA_HEIGHT - WALL_THICKNESS - 20, snap(((e.clientY - rect.top) / rect.height) * ARENA_HEIGHT)));

    setDraft((prev) => {
      const next = structuredClone(prev);
      next.uid = 'custom';
      const uid = `${Date.now().toString(36)}-${Math.floor(Math.random() * 999)}`;

      switch (tool) {
        case 'platform':
          next.platforms.push({ id: `p-${uid}`, x, y, w: 140, h: 28, tone: 'cyan' });
          break;
        case 'spike':
          next.spikes = [...(next.spikes ?? []), { x, y, w: 112, h: 26, dir: y < 360 ? 'down' : 'up' }];
          break;
        case 'crystal':
          next.crystals.push({ id: `c-${uid}`, x, y });
          break;
        case 'zone_up':
          next.gravityZones = [...(next.gravityZones ?? []), { id: `zu-${uid}`, x, y, w: 140, h: 260, effect: 'up' }];
          break;
        case 'zone_down':
          next.gravityZones = [...(next.gravityZones ?? []), { id: `zd-${uid}`, x, y, w: 140, h: 260, effect: 'down' }];
          break;
        case 'zone_low':
          next.gravityZones = [...(next.gravityZones ?? []), { id: `zl-${uid}`, x, y, w: 180, h: 220, effect: 'low' }];
          break;
        case 'portal': {
          const idA = `pa-${uid}`;
          const idB = `pb-${uid}`;
          const bx = Math.min(ARENA_WIDTH - WALL_THICKNESS - 60, x + 220);
          next.portals = [
            ...(next.portals ?? []),
            { id: idA, x, y, w: 38, h: 68, targetId: idB, color: 'teal', dir: 'right' },
            { id: idB, x: bx, y, w: 38, h: 68, targetId: idA, color: 'teal', dir: 'right' },
          ];
          break;
        }
        case 'crate':
          next.gravityCrates = [...(next.gravityCrates ?? []), { id: `cr-${uid}`, x, y: Math.min(ARENA_HEIGHT - WALL_THICKNESS - 42, y) }];
          break;
        case 'switch': {
          const firstDoor = next.mechanicalDoors?.[0]?.id ?? 'door-1';
          next.pressureSwitches = [
            ...(next.pressureSwitches ?? []),
            {
              id: `sw-${uid}`,
              x,
              y: y < 360 ? WALL_THICKNESS : ARENA_HEIGHT - WALL_THICKNESS - 12,
              w: 80,
              h: 12,
              mount: y < 360 ? 'ceiling' : 'floor',
              targetDoorIds: [firstDoor],
            },
          ];
          break;
        }
        case 'door':
          next.mechanicalDoors = [
            ...(next.mechanicalDoors ?? []),
            { id: next.mechanicalDoors?.length ? `door-${uid}` : 'door-1', x, y, w: 28, h: 130 },
          ];
          break;
        case 'polarity_up':
          next.polarityGates = [...(next.polarityGates ?? []), { id: `pu-${uid}`, x, y, w: 26, h: 200, openWhen: 'up' }];
          break;
        case 'polarity_down':
          next.polarityGates = [...(next.polarityGates ?? []), { id: `pd-${uid}`, x, y, w: 26, h: 200, openWhen: 'down' }];
          break;
        case 'recharge':
          next.rechargeStations = [...(next.rechargeStations ?? []), { id: `rs-${uid}`, x, y, cooldown: 1.0 }];
          break;
        case 'checkpoint':
          next.checkpoints = [...(next.checkpoints ?? []), { id: `cp-${uid}`, x, y, gravity: y < 360 ? -1 : 1 }];
          break;
        case 'spawn':
          next.spawn = { x, y: Math.min(ARENA_HEIGHT - WALL_THICKNESS - 38, y), gravity: y < 360 ? -1 : 1 };
          break;
        case 'exit':
          next.exit = { x, y: Math.min(ARENA_HEIGHT - WALL_THICKNESS - 94, y), w: 62, h: 94 };
          break;
      }
      return next;
    });
    setStatusMsg(`Placed ${tool.replace('_', ' ')} at (${x}, ${y}).`);
  };

  const handleLoadCampaignLevel = (id: number) => {
    const lvl = LEVELS.find((l) => l.id === id);
    if (!lvl) return;
    const copy = structuredClone(lvl);
    copy.uid = 'custom';
    setDraft(copy);
    setStatusMsg(`Loaded L${String(lvl.id).padStart(2, '0')} ${lvl.name} for editing.`);
  };

  const handleExportJson = () => {
    const json = JSON.stringify(draft, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${draft.name.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'chamber'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('Exported chamber JSON file.');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as LevelDef;
        if (!parsed.spawn || !parsed.exit || !Array.isArray(parsed.platforms)) {
          throw new Error('Missing required spawn/exit/platforms fields');
        }
        parsed.uid = 'custom';
        setDraft(parsed);
        setStatusMsg(`Imported "${parsed.name || 'Custom Chamber'}".`);
      } catch (err) {
        setStatusMsg(`Import failed: ${(err as Error).message}`);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleUndoLast = () => {
    setDraft((prev) => {
      const next = structuredClone(prev);
      next.uid = 'custom';
      if (tool === 'platform' && next.platforms.length > 4) next.platforms.pop();
      else if (tool === 'spike' && next.spikes?.length) next.spikes.pop();
      else if (tool === 'crystal' && next.crystals.length) next.crystals.pop();
      else if (tool.startsWith('zone_') && next.gravityZones?.length) next.gravityZones.pop();
      else if (tool === 'portal' && next.portals?.length) next.portals.splice(-2, 2);
      else if (tool === 'crate' && next.gravityCrates?.length) next.gravityCrates.pop();
      else if (tool === 'switch' && next.pressureSwitches?.length) next.pressureSwitches.pop();
      else if (tool === 'door' && next.mechanicalDoors?.length) next.mechanicalDoors.pop();
      else if (tool.startsWith('polarity_') && next.polarityGates?.length) next.polarityGates.pop();
      else if (tool === 'recharge' && next.rechargeStations?.length) next.rechargeStations.pop();
      else if (tool === 'checkpoint' && next.checkpoints?.length) next.checkpoints.pop();
      return next;
    });
    setStatusMsg('Removed last item of active tool type.');
  };

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-[#060b18]/98 text-slate-100 safe-pt safe-pb safe-px">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 py-2 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-lg bg-slate-900 border border-slate-700 text-xs font-medium hover:border-cyan-400/60 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <span className="font-display font-bold text-sm sm:text-base text-cyan-300">
            Chamber Editor (Dev)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <select
            aria-label="Load existing level"
            onChange={(e) => handleLoadCampaignLevel(Number(e.target.value))}
            defaultValue=""
            className="min-h-[36px] px-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200"
          >
            <option value="" disabled>Load Level…</option>
            {LEVELS.map((l) => (
              <option key={l.id} value={l.id}>
                L{String(l.id).padStart(3, '0')} · {l.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setDraft(createBlankChamber())}
            className="min-h-[36px] inline-flex items-center gap-1 px-2.5 rounded-lg bg-slate-900 border border-slate-700 text-xs hover:bg-slate-800 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> New
          </button>

          <button
            type="button"
            onClick={handleUndoLast}
            className="min-h-[36px] inline-flex items-center gap-1 px-2.5 rounded-lg bg-slate-900 border border-slate-700 text-xs hover:bg-slate-800 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" /> Pop
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[36px] inline-flex items-center gap-1 px-2.5 rounded-lg bg-slate-900 border border-slate-700 text-xs hover:bg-slate-800 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" /> Import
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportJson}
            className="hidden"
          />

          <button
            type="button"
            onClick={handleExportJson}
            className="min-h-[36px] inline-flex items-center gap-1 px-2.5 rounded-lg bg-slate-900 border border-slate-700 text-xs hover:bg-slate-800 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export
          </button>

          <button
            type="button"
            onClick={() => onTestPlay({ ...draft, uid: 'custom' })}
            className="min-h-[36px] inline-flex items-center gap-1.5 px-3.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs hover:bg-emerald-400 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" /> Play Test
          </button>
        </div>
      </div>

      {/* Main Editor Workspace */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-2 py-2 overflow-hidden">
        {/* Sidebar Tools + Properties */}
        <div className="flex flex-col gap-2 overflow-y-auto game-scroll pr-1">
          <div className="space-y-1.5 rounded-xl bg-slate-900/80 border border-slate-800 p-2.5 text-xs">
            <label className="block">
              <span className="text-slate-400">Name</span>
              <input
                type="text"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                className="mt-0.5 w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-slate-100"
              />
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <label>
                <span className="text-slate-400">Theme</span>
                <select
                  value={draft.theme ?? 'lab'}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      theme: e.target.value as ChapterKey,
                      chapter: CHAPTER_META.find((c) => c.key === e.target.value)?.index ?? 1,
                    })
                  }
                  className="mt-0.5 w-full px-1 py-1 rounded bg-slate-950 border border-slate-700 text-slate-100"
                >
                  {CHAPTER_META.map((c) => (
                    <option key={c.key} value={c.key}>{c.shortName}</option>
                  ))}
                </select>
              </label>
              <label>
                <span className="text-slate-400">Charges</span>
                <input
                  type="number"
                  min={0}
                  max={20}
                  placeholder="∞"
                  value={draft.gravityCharges ?? ''}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      gravityCharges: e.target.value === '' ? undefined : Math.max(0, Number(e.target.value)),
                    })
                  }
                  className="mt-0.5 w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-slate-100"
                />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {TOOL_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTool(item.id)}
                className={`flex items-center gap-1.5 px-2 py-2 rounded-lg border text-[11px] font-medium text-left cursor-pointer transition-colors ${
                  tool === item.id
                    ? 'bg-cyan-500/20 border-cyan-400 text-white'
                    : 'bg-slate-900/75 border-slate-800 text-slate-300 hover:border-slate-600'
                }`}
              >
                <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: item.color }} />
                <span className="truncate">{item.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Interactive 1280x720 SVG Grid */}
        <div className="flex flex-col min-h-0">
          <div className="flex-1 min-h-0 flex items-center justify-center rounded-xl bg-slate-950 border border-slate-800 p-2 overflow-hidden">
            <svg
              viewBox={`0 0 ${ARENA_WIDTH} ${ARENA_HEIGHT}`}
              onClick={handleCanvasClick}
              className="w-full h-full max-w-full max-h-full cursor-crosshair bg-[#0a1324]"
            >
              {/* Gravity zones */}
              {draft.gravityZones?.map((z) => (
                <rect
                  key={z.id}
                  x={z.x}
                  y={z.y}
                  width={z.w}
                  height={z.h}
                  fill={z.effect === 'up' ? 'rgba(167,139,250,0.22)' : z.effect === 'down' ? 'rgba(6,182,212,0.22)' : 'rgba(129,140,248,0.2)'}
                  stroke={z.effect === 'up' ? '#a78bfa' : z.effect === 'down' ? '#22d3ee' : '#818cf8'}
                  strokeDasharray="6 4"
                />
              ))}
              {/* Platforms */}
              {draft.platforms.map((p, idx) => (
                <rect
                  key={p.id ?? idx}
                  x={p.x}
                  y={p.y}
                  width={p.w}
                  height={p.h}
                  fill="#1e293b"
                  stroke="#38bdf8"
                  strokeWidth={2}
                />
              ))}
              {/* Spikes */}
              {draft.spikes?.map((s, idx) => (
                <rect key={idx} x={s.x} y={s.y} width={s.w} height={s.h} fill="rgba(244,63,94,0.65)" stroke="#fb7185" />
              ))}
              {/* Polarity Gates */}
              {draft.polarityGates?.map((g) => (
                <rect
                  key={g.id}
                  x={g.x}
                  y={g.y}
                  width={g.w}
                  height={g.h}
                  fill={g.openWhen === 'up' ? 'rgba(192,132,252,0.45)' : 'rgba(103,232,249,0.45)'}
                  stroke={g.openWhen === 'up' ? '#c084fc' : '#67e8f9'}
                  strokeWidth={2}
                />
              ))}
              {/* Doors & Switches */}
              {draft.mechanicalDoors?.map((d) => (
                <rect key={d.id} x={d.x} y={d.y} width={d.w} height={d.h} fill="#64748b" stroke="#e2e8f0" strokeWidth={2} />
              ))}
              {draft.pressureSwitches?.map((sw) => (
                <rect key={sw.id} x={sw.x} y={sw.y} width={sw.w} height={sw.h} fill="#facc15" />
              ))}
              {/* Crates */}
              {draft.gravityCrates?.map((c) => (
                <rect key={c.id} x={c.x} y={c.y} width={c.w ?? 42} height={c.h ?? 42} fill="#fb923c" stroke="#fed7aa" strokeWidth={2} />
              ))}
              {/* Portals */}
              {draft.portals?.map((p) => (
                <ellipse
                  key={p.id}
                  cx={p.x + (p.w ?? 38) / 2}
                  cy={p.y + (p.h ?? 68) / 2}
                  rx={(p.w ?? 38) / 2}
                  ry={(p.h ?? 68) / 2}
                  fill="rgba(45,212,191,0.3)"
                  stroke="#2dd4bf"
                  strokeWidth={3}
                />
              ))}
              {/* Recharge stations */}
              {draft.rechargeStations?.map((r) => (
                <circle key={r.id} cx={r.x} cy={r.y} r={16} fill="#34d399" opacity={0.8} />
              ))}
              {/* Checkpoints */}
              {draft.checkpoints?.map((cp) => (
                <rect key={cp.id} x={cp.x - 10} y={cp.y - 20} width={20} height={40} fill="#4ade80" opacity={0.75} />
              ))}
              {/* Crystals */}
              {draft.crystals.map((c) => (
                <polygon
                  key={c.id}
                  points={`${c.x},${c.y - 14} ${c.x + 12},${c.y} ${c.x},${c.y + 14} ${c.x - 12},${c.y}`}
                  fill="#22d3ee"
                />
              ))}
              {/* Exit */}
              <rect x={draft.exit.x} y={draft.exit.y} width={draft.exit.w} height={draft.exit.h} fill="rgba(16,185,129,0.35)" stroke="#34d399" strokeWidth={3} />
              <text x={draft.exit.x + draft.exit.w / 2} y={draft.exit.y + draft.exit.h / 2} fill="#a7f3d0" fontSize="14" textAnchor="middle">EXIT</text>
              {/* Spawn */}
              <rect x={draft.spawn.x} y={draft.spawn.y} width={30} height={38} fill="#e0f2fe" stroke="#22d3ee" strokeWidth={3} />
              <text x={draft.spawn.x + 15} y={draft.spawn.y - 6} fill="#bae6fd" fontSize="12" textAnchor="middle">NOVA-7</text>
            </svg>
          </div>
          <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
            <span>{statusMsg}</span>
            <span className="font-mono-num">
              {draft.platforms.length} plats · {draft.crystals.length} crystals · {draft.gravityZones?.length ?? 0} zones · {draft.portals?.length ?? 0} portals
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
