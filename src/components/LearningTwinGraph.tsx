import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Background,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Circle,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { api } from '../lib/firebase.ts';
import { useTheme } from '../context/ThemeContext.tsx';
import type { LearningTwinNodeData, LearningTwinPayload } from '../types/eduverse.ts';

type TwinNode = Node<LearningTwinNodeData & Record<string, unknown>, 'conceptNode'>;

function ConceptGraphNode({ data, selected }: NodeProps<TwinNode>) {
  const statusStyles =
    data.status === 'mastered'
      ? 'border-emerald-500/60 bg-emerald-50/90 dark:bg-emerald-950/80'
      : data.status === 'gap_detected'
        ? 'border-red-500/65 bg-red-50/90 dark:bg-red-950/80'
        : data.status === 'developing'
          ? 'border-amber-500/60 bg-amber-50/90 dark:bg-amber-950/80'
          : 'border-slate-300 dark:border-white/15 bg-white/90 dark:bg-slate-900/85';

  const Icon =
    data.status === 'mastered'
      ? CheckCircle2
      : data.status === 'gap_detected'
        ? AlertTriangle
        : data.status === 'developing'
          ? TrendingUp
          : Circle;

  const iconColor =
    data.status === 'mastered'
      ? 'text-emerald-600 dark:text-emerald-400'
      : data.status === 'gap_detected'
        ? 'text-red-600 dark:text-red-400'
        : data.status === 'developing'
          ? 'text-amber-600 dark:text-amber-400'
          : 'text-slate-400 dark:text-slate-500';

  return (
    <div
      className={`w-60 rounded-2xl border-2 p-3.5 shadow-md backdrop-blur-md transition-all ${statusStyles} ${
        selected ? 'ring-4 ring-sky-500/35' : ''
      }`}
    >
      <Handle type="target" position={Position.Left} className="w-2.5 h-2.5 bg-slate-400" />
      <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular text-slate-600 dark:text-slate-300">
        <span className="font-bold">
          {data.subjectCode} · Sem {data.semester}
        </span>
        <span className="font-bold">
          {data.masteryScore !== null ? `${data.masteryScore}%` : 'Unassessed'}
        </span>
      </div>
      <div className="mt-1.5 flex items-start gap-2">
        <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconColor}`} />
        <p className="font-display text-xs font-bold text-slate-900 dark:text-white leading-snug">
          {data.conceptName}
        </p>
      </div>
      <Handle type="source" position={Position.Right} className="w-2.5 h-2.5 bg-blue-500" />
    </div>
  );
}

const nodeTypes = { conceptNode: ConceptGraphNode };

export function LearningTwinGraph() {
  const { isDark } = useTheme();
  const [twin, setTwin] = useState<LearningTwinPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [onlyGaps, setOnlyGaps] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const { data } = await api.get<LearningTwinPayload>('/learning-twin');
        if (active) {
          setTwin(data);
          const firstGap =
            data.nodes.find((n) => n.status === 'gap_detected') ?? data.nodes[0] ?? null;
          setSelectedNodeId(firstGap?.id ?? null);
        }
      } catch (err) {
        console.error('Failed to load Learning Twin:', err);
        if (active) setError('Unable to load your Learning Twin graph.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const { flowNodes, flowEdges } = useMemo(() => {
    if (!twin) return { flowNodes: [] as TwinNode[], flowEdges: [] as Edge[] };

    const visibleNodes = onlyGaps
      ? twin.nodes.filter((n) => n.status === 'gap_detected' || n.status === 'developing')
      : twin.nodes;

    const visibleSet = new Set(visibleNodes.map((n) => n.id));
    // Group by semester column for clean left-to-right prerequisite progression
    const semBuckets = new Map<number, LearningTwinNodeData[]>();
    for (const n of visibleNodes) {
      const list = semBuckets.get(n.semester) ?? [];
      list.push(n);
      semBuckets.set(n.semester, list);
    }

    const sortedSemesters = Array.from(semBuckets.keys()).sort((a, b) => a - b);
    const positionedNodes: TwinNode[] = [];

    sortedSemesters.forEach((sem, colIdx) => {
      const items = semBuckets.get(sem) ?? [];
      items.forEach((item, rowIdx) => {
        positionedNodes.push({
          id: item.id,
          type: 'conceptNode',
          position: { x: colIdx * 310 + 20, y: rowIdx * 130 + 20 },
          data: item as LearningTwinNodeData & Record<string, unknown>,
          selected: item.id === selectedNodeId,
        });
      });
    });

    const mappedEdges: Edge[] = twin.edges
      .filter((e) => visibleSet.has(e.source) && visibleSet.has(e.target))
      .map((e) => {
        const sourceNode = twin.nodes.find((n) => n.id === e.source);
        const isWeakEdge = sourceNode?.status === 'gap_detected';
        return {
          id: e.id,
          source: e.source,
          target: e.target,
          animated: isWeakEdge,
          style: {
            stroke: isWeakEdge ? '#ef4444' : isDark ? '#64748b' : '#94a3b8',
            strokeWidth: isWeakEdge ? 2.5 : 1.5,
          },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: isWeakEdge ? '#ef4444' : isDark ? '#64748b' : '#94a3b8',
          },
        };
      });

    return { flowNodes: positionedNodes, flowEdges: mappedEdges };
  }, [twin, onlyGaps, selectedNodeId, isDark]);

  const selectedNode = twin?.nodes.find((n) => n.id === selectedNodeId) ?? null;
  const rootCauseNode = selectedNode?.rootCauseConceptId
    ? twin?.nodes.find((n) => n.id === selectedNode.rootCauseConceptId) ?? null
    : null;

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="h-[580px] rounded-3xl liquid-glass animate-pulse" />
      </div>
    );
  }

  if (error || !twin) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="p-6 rounded-2xl bg-red-500/12 border border-red-500/35 text-red-700 dark:text-red-300 text-sm">
          {error ?? 'Learning Twin unavailable.'}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="animate-win-popup flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            Learning Twin Knowledge Graph
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Cross-semester VTU prerequisite map (Semesters 1–7). Click any node to inspect
            mastery evidence and root-cause dependencies.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setOnlyGaps((v) => !v)}
            className={`fluent-reveal px-4 py-2 rounded-2xl text-xs font-semibold border cursor-pointer transition-all ${
              onlyGaps
                ? 'bg-red-500/15 border-red-500/40 text-red-700 dark:text-red-300'
                : 'liquid-glass-subtle text-slate-700 dark:text-slate-200'
            }`}
          >
            {onlyGaps ? 'Showing Weak Concepts Only' : 'Filter: Weak Concepts'}
          </button>

          <Link
            to="/remediation"
            className="tactile-btn fluent-reveal inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-[0_8px_20px_rgba(37,99,235,0.35)]"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Remediation Path ({twin.remediationPath.length})</span>
          </Link>
        </div>
      </div>

      {/* Dual-coded legend */}
      <div className="flex flex-wrap items-center gap-6 text-xs text-slate-600 dark:text-slate-300">
        <span className="inline-flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> Mastered (≥78%)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <TrendingUp className="w-4 h-4 text-amber-600 dark:text-amber-400" /> Developing (55–77%)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400" /> Gap Detected (&lt;55%)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Circle className="w-4 h-4 text-slate-400 dark:text-slate-500" /> Unassessed
        </span>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-stretch">
        {/* Interactive React Flow Canvas */}
        <div className="lg:col-span-8 animate-win-popup win-stagger-1 h-[560px] rounded-3xl liquid-glass overflow-hidden">
          {flowNodes.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center p-8 text-center">
              <p className="font-display font-bold text-slate-800 dark:text-white">
                No weak concepts detected yet
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Take a diagnostic assessment or toggle off the weak-concept filter to view the full
                VTU prerequisite graph.
              </p>
            </div>
          ) : (
            <ReactFlow
              nodes={flowNodes}
              edges={flowEdges}
              nodeTypes={nodeTypes}
              onNodeClick={(_event, node) => setSelectedNodeId(node.id)}
              fitView
              minZoom={0.35}
              maxZoom={1.4}
            >
              <Background gap={20} color={isDark ? '#1e293b' : '#e2e8f0'} />
              <Controls />
              <MiniMap
                nodeColor={(n) => {
                  const st = (n.data as unknown as LearningTwinNodeData).status;
                  if (st === 'mastered') return '#10b981';
                  if (st === 'gap_detected') return '#ef4444';
                  if (st === 'developing') return '#f59e0b';
                  return isDark ? '#475569' : '#cbd5e1';
                }}
              />
            </ReactFlow>
          )}
        </div>

        {/* Selected Node Diagnostic Evidence Drawer */}
        <aside className="lg:col-span-4 animate-win-popup win-stagger-2 liquid-glass rounded-3xl p-6 flex flex-col justify-between">
          {selectedNode ? (
            <div className="space-y-4">
              <div>
                <p className="font-mono-tabular text-xs font-semibold text-blue-600 dark:text-sky-400">
                  {selectedNode.subjectCode} · Module {selectedNode.moduleNumber} · Sem{' '}
                  {selectedNode.semester}
                </p>
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white mt-1">
                  {selectedNode.conceptName}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                  {selectedNode.description}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4 py-3 border-y border-slate-200/70 dark:border-white/10">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Current Mastery</p>
                  <p className="font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white">
                    {selectedNode.masteryScore !== null ? `${selectedNode.masteryScore}%` : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Status</p>
                  <p className="text-sm font-bold text-slate-900 dark:text-white mt-1 capitalize">
                    {selectedNode.status.replace('_', ' ')}
                  </p>
                </div>
              </div>

              {selectedNode.keyFormula && (
                <div className="p-3 rounded-2xl bg-slate-950/90 border border-white/10 text-slate-100 font-mono text-xs overflow-x-auto">
                  {selectedNode.keyFormula}
                </div>
              )}

              {selectedNode.gapReason && (
                <div className="p-3.5 rounded-2xl bg-red-500/12 border border-red-500/35 text-xs text-red-800 dark:text-red-200 space-y-1.5">
                  <p className="font-bold">Diagnostic Evidence</p>
                  <p>{selectedNode.gapReason}</p>
                </div>
              )}

              {rootCauseNode && (
                <button
                  type="button"
                  onClick={() => setSelectedNodeId(rootCauseNode.id)}
                  className="fluent-reveal w-full p-3 rounded-2xl bg-amber-500/12 border border-amber-500/35 text-left cursor-pointer"
                >
                  <p className="text-[11px] font-bold text-amber-800 dark:text-amber-300">
                    Upstream Root Prerequisite
                  </p>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white mt-0.5 flex items-center justify-between">
                    <span>
                      {rootCauseNode.subjectCode}: {rootCauseNode.conceptName}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </p>
                </button>
              )}

              {selectedNode.misconceptionPatterns.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Observed Error Patterns
                  </p>
                  <p className="text-xs font-mono text-slate-600 dark:text-slate-300">
                    {selectedNode.misconceptionPatterns.join(' · ')}
                  </p>
                </div>
              )}

              <div>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                  Learning Objectives
                </p>
                <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300 list-disc pl-4">
                  {selectedNode.learningObjectives.map((obj) => (
                    <li key={obj}>{obj}</li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Select a concept node to inspect details.
            </p>
          )}

          {selectedNode && (
            <div className="mt-6 pt-4 border-t border-slate-200/70 dark:border-white/10 flex flex-col gap-2.5">
              <Link
                to={`/remediation?conceptId=${selectedNode.id}`}
                className="tactile-btn fluent-reveal w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-[0_8px_20px_rgba(37,99,235,0.34)]"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Open Lesson &amp; AI Tutor</span>
              </Link>
              <Link
                to={`/assessment/${selectedNode.subjectId}?type=diagnostic`}
                className="fluent-reveal w-full inline-flex items-center justify-center px-4 py-2 rounded-2xl liquid-glass-subtle text-slate-700 dark:text-slate-200 text-xs font-semibold"
              >
                Take {selectedNode.subjectCode} Diagnostic
              </Link>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
