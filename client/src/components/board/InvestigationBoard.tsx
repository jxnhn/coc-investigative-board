import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ConnectionMode,
  ReactFlow,
  ReactFlowProvider,
  SelectionMode,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type Edge,
  type Node,
  type OnNodeDrag,
} from '@xyflow/react';
import { Lock, LogOut, Pencil, Trash2, Users, X } from 'lucide-react';
import { api } from '../../api';
import { getSocket } from '../../socket';
import {
  PIN_COLORS,
  STRING_COLORS,
  type AuthUser,
  type BoardEdgeDTO,
  type BoardNodeDTO,
  type BoardNodeType,
  type LineStyle,
  type OnlineUser,
  type PublicEvidence,
} from '../../types';
import { DossierViewerModal } from '../drawer/DossierViewerModal';
import { EvidenceDrawer } from '../drawer/EvidenceDrawer';
import { boardNodeTypes, type BoardNodeActions } from './BoardNodes';
import { BoardSidebar, type ActiveTool, type ToolSettings } from './BoardSidebar';
import { RemoteCursors, type RemoteCursor } from './RemoteCursors';
import { boardEdgeTypes } from './StringEdge';

interface InvestigationBoardProps {
  user: AuthUser;
  onOpenKeeperPanel?: () => void;
  onLogout: () => void;
}

interface NodeSnapshot {
  id: string;
  type: BoardNodeType;
  position: { x: number; y: number };
  width: number | null;
  height: number | null;
  parentId: string | null;
  zIndex: number;
  evidenceId: string | null;
  data: Record<string, unknown>;
}

interface EdgeSnapshot {
  id: string;
  source: string;
  target: string;
  sourceHandle: string | null;
  targetHandle: string | null;
  color: string;
  lineStyle: LineStyle;
  label: string;
}

type UndoAction =
  | { kind: 'create_nodes'; nodeIds: string[] }
  | { kind: 'delete_nodes'; nodes: NodeSnapshot[]; edges: EdgeSnapshot[] }
  | { kind: 'move_nodes'; previous: Array<{ id: string; position: { x: number; y: number }; parentId: string | null }> }
  | { kind: 'update_node_data'; id: string; previousData: Record<string, unknown> }
  | { kind: 'create_edge'; edgeId: string }
  | { kind: 'delete_edge'; edge: EdgeSnapshot };

function extractNodeData(node: Node): Record<string, unknown> {
  const { actions: _actions, evidence: _evidence, evidenceId: _evId, ...clean } = (node.data ?? {}) as Record<
    string,
    unknown
  >;
  return clean;
}

function snapshotFromNode(node: Node): NodeSnapshot {
  const width =
    typeof node.style?.width === 'number'
      ? node.style.width
      : typeof node.measured?.width === 'number' && node.type !== 'evidence' && node.type !== 'pin'
        ? node.measured.width
        : null;
  const height =
    typeof node.style?.height === 'number'
      ? node.style.height
      : typeof node.measured?.height === 'number' && node.type !== 'evidence' && node.type !== 'pin'
        ? node.measured.height
        : null;

  return {
    id: node.id,
    type: (node.type as BoardNodeType) || 'stickyNote',
    position: { x: node.position.x, y: node.position.y },
    width,
    height,
    parentId: node.parentId ?? null,
    zIndex: typeof node.zIndex === 'number' ? node.zIndex : 10,
    evidenceId: typeof node.data?.evidenceId === 'string' ? node.data.evidenceId : null,
    data: extractNodeData(node),
  };
}

function snapshotFromEdge(edge: Edge): EdgeSnapshot {
  return {
    id: edge.id,
    source: edge.source,
    target: edge.target,
    sourceHandle: edge.sourceHandle ?? null,
    targetHandle: edge.targetHandle ?? null,
    color: typeof edge.data?.color === 'string' ? edge.data.color : '#a62121',
    lineStyle: (edge.data?.lineStyle as LineStyle) || 'solid',
    label: typeof edge.data?.label === 'string' ? edge.data.label : '',
  };
}

function dtoToFlowEdge(dto: BoardEdgeDTO): Edge {
  return {
    id: dto.id,
    source: dto.source,
    target: dto.target,
    sourceHandle: dto.sourceHandle ?? undefined,
    targetHandle: dto.targetHandle ?? undefined,
    type: 'stringEdge',
    data: {
      color: dto.color,
      lineStyle: dto.lineStyle,
      label: dto.label,
    },
  };
}

const BoardInner: React.FC<InvestigationBoardProps> = ({
  user,
  onOpenKeeperPanel,
  onLogout,
}) => {
  const reactFlow = useReactFlow();
  const [boardTitle, setBoardTitle] = useState('Quadro de Investigação');
  const [titleDraft, setTitleDraft] = useState('Quadro de Investigação');
  const isEditingTitleRef = useRef(false);
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [evidences, setEvidences] = useState<PublicEvidence[]>([]);
  const [onlineUsers, setOnlineUsers] = useState<OnlineUser[]>([]);
  const [remoteCursors, setRemoteCursors] = useState<Record<string, RemoteCursor>>({});
  const [loading, setLoading] = useState(true);

  const [activeTool, setActiveTool] = useState<ActiveTool>('select');
  const [toolSettings, setToolSettings] = useState<ToolSettings>({
    stickyColorId: 'parchment',
    pinColor: PIN_COLORS[0].hex,
    stringColor: STRING_COLORS[0].hex,
    lineStyle: 'solid',
    textColor: '#1a1512',
    textSize: 20,
    groupColorId: 'brass',
  });

  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [dossierState, setDossierState] = useState<{
    evidences: PublicEvidence[];
    initialId?: string;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const lastDragEmitRef = useRef<number>(0);
  const lastCursorEmitRef = useRef<number>(0);
  const evidencesRef = useRef<PublicEvidence[]>([]);
  evidencesRef.current = evidences;

  const nodesRef = useRef<Node[]>([]);
  nodesRef.current = nodes;

  const edgesRef = useRef<Edge[]>([]);
  edgesRef.current = edges;

  const clipboardRef = useRef<NodeSnapshot[]>([]);
  const pasteCountRef = useRef<number>(0);
  const undoStackRef = useRef<UndoAction[]>([]);
  const dragStartPositionsRef = useRef<
    Array<{ id: string; position: { x: number; y: number }; parentId: string | null }>
  >([]);
  const autoSelectNodeIdRef = useRef<string | null>(null);

  const pushUndo = useCallback((action: UndoAction) => {
    undoStackRef.current = [...undoStackRef.current.slice(-49), action];
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3000);
  }, []);

  const handleUpdateNodeData = useCallback(
    (nodeId: string, patchData: Record<string, unknown>) => {
      const existing = nodesRef.current.find((n) => n.id === nodeId);
      if (existing) {
        pushUndo({
          kind: 'update_node_data',
          id: nodeId,
          previousData: extractNodeData(existing),
        });
      }
      setNodes((nds) =>
        nds.map((n) => (n.id === nodeId ? { ...n, data: { ...n.data, ...patchData } } : n))
      );
      getSocket()?.emit('board:node:update', { id: nodeId, patch: { data: patchData } });
    },
    [pushUndo, setNodes]
  );

  const handleResizeEnd = useCallback(
    (nodeId: string, width: number, height: number, x: number, y: number) => {
      getSocket()?.emit('board:node:update', {
        id: nodeId,
        patch: { width, height, position: { x, y } },
      });
    },
    []
  );

  const deleteNodesByIds = useCallback(
    (ids: string[], recordUndo = true) => {
      if (ids.length === 0) return;
      const idSet = new Set(ids);
      const removedNodes = nodesRef.current.filter((n) => idSet.has(n.id)).map(snapshotFromNode);
      const removedEdges = edgesRef.current
        .filter((e) => idSet.has(e.source) || idSet.has(e.target))
        .map(snapshotFromEdge);

      if (recordUndo && removedNodes.length > 0) {
        pushUndo({ kind: 'delete_nodes', nodes: removedNodes, edges: removedEdges });
      }

      setNodes((nds) => nds.filter((n) => !idSet.has(n.id)));
      setEdges((eds) => eds.filter((e) => !idSet.has(e.source) && !idSet.has(e.target)));

      const socket = getSocket();
      for (const id of ids) {
        socket?.emit('board:node:delete', { id });
      }
    },
    [pushUndo, setNodes, setEdges]
  );

  const handleDeleteNode = useCallback(
    (nodeId: string) => {
      deleteNodesByIds([nodeId], true);
    },
    [deleteNodesByIds]
  );

  const handleDuplicateNode = useCallback(
    (nodeId: string) => {
      const target = nodesRef.current.find((n) => n.id === nodeId);
      const socket = getSocket();
      if (!target || !socket) return;

      const snap = snapshotFromNode(target);
      const newId = crypto.randomUUID();
      socket.emit('board:node:create', {
        id: newId,
        type: snap.type,
        position: { x: snap.position.x + 36, y: snap.position.y + 36 },
        width: snap.width,
        height: snap.height,
        parentId: snap.parentId,
        zIndex: snap.zIndex,
        evidenceId: snap.evidenceId,
        data: snap.data,
      });
      pushUndo({ kind: 'create_nodes', nodeIds: [newId] });
    },
    [pushUndo]
  );

  const handleInspectEvidence = useCallback((evidenceId: string) => {
    const target = evidencesRef.current.find((e) => e.id === evidenceId);
    if (target) {
      setDossierState({ evidences: [target], initialId: target.id });
    }
  }, []);

  const nodeActions = useMemo<BoardNodeActions>(
    () => ({
      onUpdateData: handleUpdateNodeData,
      onResizeEnd: handleResizeEnd,
      onDeleteNode: handleDeleteNode,
      onDuplicateNode: handleDuplicateNode,
      onInspectEvidence: handleInspectEvidence,
    }),
    [handleUpdateNodeData, handleResizeEnd, handleDeleteNode, handleDuplicateNode, handleInspectEvidence]
  );

  const dtoToFlowNode = useCallback(
    (dto: BoardNodeDTO, evList: PublicEvidence[]): Node => {
      const evidence =
        dto.type === 'evidence' && dto.evidenceId
          ? evList.find((e) => e.id === dto.evidenceId)
          : undefined;

      const style: React.CSSProperties = {};
      if (dto.width) style.width = dto.width;
      if (dto.height) style.height = dto.height;

      return {
        id: dto.id,
        type: dto.type,
        position: dto.position,
        parentId: dto.parentId ?? undefined,
        zIndex: dto.zIndex,
        style: Object.keys(style).length > 0 ? style : undefined,
        data: {
          ...dto.data,
          evidenceId: dto.evidenceId,
          evidence,
          actions: nodeActions,
        },
      };
    },
    [nodeActions]
  );

  // Carregamento inicial de evidências liberadas e estado do quadro
  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const [evRes, boardRes] = await Promise.all([api.listPublicEvidences(), api.getBoard()]);
        if (cancelled) return;
        const loadedTitle = boardRes.title || 'Quadro de Investigação';
        setBoardTitle(loadedTitle);
        setTitleDraft(loadedTitle);
        setEvidences(evRes.evidences);
        setNodes(boardRes.nodes.map((n) => dtoToFlowNode(n, evRes.evidences)));
        setEdges(boardRes.edges.map(dtoToFlowEdge));
      } catch (err) {
        console.error('Erro ao carregar quadro:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [dtoToFlowNode, setNodes, setEdges]);

  // Sincroniza referências de evidência dentro dos nós quando evidences muda
  useEffect(() => {
    setNodes((nds) =>
      nds.map((n) => {
        if (n.type !== 'evidence') return n;
        const evId = n.data?.evidenceId as string | undefined;
        const ev = evidences.find((e) => e.id === evId);
        if (!ev) return n;
        return { ...n, data: { ...n.data, evidence: ev, actions: nodeActions } };
      })
    );
  }, [evidences, nodeActions, setNodes]);

  // Listeners Socket.IO em tempo real
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const onTitleUpdated = ({ title }: { title: string }) => {
      setBoardTitle(title);
      if (!isEditingTitleRef.current) {
        setTitleDraft(title);
      }
    };

    const onNodeCreated = (dto: BoardNodeDTO) => {
      const shouldSelect = autoSelectNodeIdRef.current === dto.id;
      if (shouldSelect) autoSelectNodeIdRef.current = null;
      setNodes((nds) => {
        if (nds.some((n) => n.id === dto.id)) return nds;
        const baseNodes = shouldSelect ? nds.map((n) => ({ ...n, selected: false })) : nds;
        const created = dtoToFlowNode(dto, evidencesRef.current);
        return [...baseNodes, shouldSelect ? { ...created, selected: true } : created];
      });
    };

    const onNodeDragged = (payload: {
      moves: Array<{ id: string; position: { x: number; y: number } }>;
    }) => {
      const moveMap = new Map(payload.moves.map((m) => [m.id, m.position]));
      setNodes((nds) =>
        nds.map((n) => {
          const pos = moveMap.get(n.id);
          return pos ? { ...n, position: pos } : n;
        })
      );
    };

    const onNodesMoved = (payload: { nodes: BoardNodeDTO[] }) => {
      const map = new Map(payload.nodes.map((n) => [n.id, n]));
      setNodes((nds) =>
        nds.map((n) => {
          const dto = map.get(n.id);
          return dto ? { ...n, position: dto.position, parentId: dto.parentId ?? undefined } : n;
        })
      );
    };

    const onNodeUpdated = (dto: BoardNodeDTO) => {
      setNodes((nds) =>
        nds.map((n) => (n.id === dto.id ? dtoToFlowNode(dto, evidencesRef.current) : n))
      );
    };

    const onNodeDeleted = ({ id }: { id: string }) => {
      setNodes((nds) => nds.filter((n) => n.id !== id));
      setEdges((eds) => eds.filter((e) => e.source !== id && e.target !== id));
    };

    const onEdgeCreated = (dto: BoardEdgeDTO) => {
      setEdges((eds) => {
        if (eds.some((e) => e.id === dto.id)) return eds;
        return [...eds, dtoToFlowEdge(dto)];
      });
    };

    const onEdgeUpdated = (dto: BoardEdgeDTO) => {
      setEdges((eds) => eds.map((e) => (e.id === dto.id ? dtoToFlowEdge(dto) : e)));
    };

    const onEdgeDeleted = ({ id }: { id: string }) => {
      setEdges((eds) => eds.filter((e) => e.id !== id));
      setSelectedEdgeId((curr) => (curr === id ? null : curr));
    };

    const onEvidenceReleased = ({ evidence }: { evidence: PublicEvidence }) => {
      setEvidences((prev) => {
        const exists = prev.some((e) => e.id === evidence.id);
        if (exists) {
          return prev.map((e) => (e.id === evidence.id ? { ...evidence, isRead: e.isRead } : e));
        }
        return [{ ...evidence, isRead: false }, ...prev];
      });
      showToast(`Nova evidência disponível na gaveta: "${evidence.title}"`);
    };

    const onEvidenceUpdated = ({ evidence }: { evidence: PublicEvidence }) => {
      setEvidences((prev) =>
        prev.map((e) => (e.id === evidence.id ? { ...evidence, isRead: e.isRead } : e))
      );
    };

    const onEvidenceHidden = ({
      evidenceId,
      removedNodeIds,
    }: {
      evidenceId: string;
      removedNodeIds: string[];
    }) => {
      setEvidences((prev) => prev.filter((e) => e.id !== evidenceId));
      if (removedNodeIds.length > 0) {
        const removedSet = new Set(removedNodeIds);
        setNodes((nds) => nds.filter((n) => !removedSet.has(n.id)));
        setEdges((eds) =>
          eds.filter((e) => !removedSet.has(e.source) && !removedSet.has(e.target))
        );
      }
      setDossierState((curr) => {
        if (!curr) return null;
        const remaining = curr.evidences.filter((e) => e.id !== evidenceId);
        return remaining.length > 0 ? { ...curr, evidences: remaining } : null;
      });
    };

    const onPresenceUpdate = ({ users }: { users: OnlineUser[] }) => {
      setOnlineUsers(users);
    };

    const onCursorMoved = (payload: Omit<RemoteCursor, 'lastSeen'>) => {
      setRemoteCursors((prev) => ({
        ...prev,
        [payload.socketId]: { ...payload, lastSeen: Date.now() },
      }));
    };

    const onCursorLeft = ({ socketId }: { socketId: string }) => {
      setRemoteCursors((prev) => {
        if (!(socketId in prev)) return prev;
        const next = { ...prev };
        delete next[socketId];
        return next;
      });
    };

    socket.on('board:title:updated', onTitleUpdated);
    socket.on('board:node:created', onNodeCreated);
    socket.on('board:node:dragged', onNodeDragged);
    socket.on('board:nodes:moved', onNodesMoved);
    socket.on('board:node:updated', onNodeUpdated);
    socket.on('board:node:deleted', onNodeDeleted);
    socket.on('board:edge:created', onEdgeCreated);
    socket.on('board:edge:updated', onEdgeUpdated);
    socket.on('board:edge:deleted', onEdgeDeleted);
    socket.on('evidence:released', onEvidenceReleased);
    socket.on('evidence:updated', onEvidenceUpdated);
    socket.on('evidence:hidden', onEvidenceHidden);
    socket.on('presence:update', onPresenceUpdate);
    socket.on('cursor:moved', onCursorMoved);
    socket.on('cursor:left', onCursorLeft);

    const pruneInterval = window.setInterval(() => {
      const cutoff = Date.now() - 12000;
      setRemoteCursors((prev) => {
        let changed = false;
        const next: Record<string, RemoteCursor> = {};
        for (const [key, c] of Object.entries(prev)) {
          if (c.lastSeen >= cutoff) next[key] = c;
          else changed = true;
        }
        return changed ? next : prev;
      });
    }, 4000);

    return () => {
      window.clearInterval(pruneInterval);
      socket.emit('cursor:leave');
      socket.off('board:title:updated', onTitleUpdated);
      socket.off('board:node:created', onNodeCreated);
      socket.off('board:node:dragged', onNodeDragged);
      socket.off('board:nodes:moved', onNodesMoved);
      socket.off('board:node:updated', onNodeUpdated);
      socket.off('board:node:deleted', onNodeDeleted);
      socket.off('board:edge:created', onEdgeCreated);
      socket.off('board:edge:updated', onEdgeUpdated);
      socket.off('board:edge:deleted', onEdgeDeleted);
      socket.off('evidence:released', onEvidenceReleased);
      socket.off('evidence:updated', onEvidenceUpdated);
      socket.off('evidence:hidden', onEvidenceHidden);
      socket.off('presence:update', onPresenceUpdate);
      socket.off('cursor:moved', onCursorMoved);
      socket.off('cursor:left', onCursorLeft);
    };
  }, [dtoToFlowNode, setNodes, setEdges, showToast]);

  // Atalhos de teclado: Delete / Backspace, Ctrl+C, Ctrl+V, Ctrl+Z
  const handleUndo = useCallback(() => {
    const action = undoStackRef.current.pop();
    const socket = getSocket();
    if (!action || !socket) return;

    if (action.kind === 'create_nodes') {
      deleteNodesByIds(action.nodeIds, false);
    } else if (action.kind === 'delete_nodes') {
      for (const n of action.nodes) {
        socket.emit('board:node:create', n);
      }
      // Recria as conexões que pertenciam aos nós restaurados
      window.setTimeout(() => {
        for (const e of action.edges) {
          socket.emit('board:edge:create', e);
        }
      }, 120);
    } else if (action.kind === 'move_nodes') {
      const posMap = new Map(action.previous.map((p) => [p.id, p]));
      setNodes((nds) =>
        nds.map((n) => {
          const prev = posMap.get(n.id);
          return prev ? { ...n, position: prev.position, parentId: prev.parentId ?? undefined } : n;
        })
      );
      socket.emit('board:node:move', { moves: action.previous });
    } else if (action.kind === 'update_node_data') {
      setNodes((nds) =>
        nds.map((n) =>
          n.id === action.id ? { ...n, data: { ...n.data, ...action.previousData } } : n
        )
      );
      socket.emit('board:node:update', { id: action.id, patch: { data: action.previousData } });
    } else if (action.kind === 'create_edge') {
      setEdges((eds) => eds.filter((e) => e.id !== action.edgeId));
      socket.emit('board:edge:delete', { id: action.edgeId });
    } else if (action.kind === 'delete_edge') {
      socket.emit('board:edge:create', action.edge);
    }
  }, [deleteNodesByIds, setNodes, setEdges]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (dossierState) return;
      const target = e.target as HTMLElement | null;
      const isEditingText =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if (isEditingText) return;

      const isMod = e.ctrlKey || e.metaKey;

      // Delete / Backspace
      if (e.key === 'Delete' || e.key === 'Backspace') {
        const selectedNodes = nodesRef.current.filter((n) => n.selected);
        if (selectedNodes.length > 0) {
          e.preventDefault();
          deleteNodesByIds(
            selectedNodes.map((n) => n.id),
            true
          );
          return;
        }
        if (selectedEdgeId) {
          e.preventDefault();
          const edge = edgesRef.current.find((ed) => ed.id === selectedEdgeId);
          if (edge) {
            pushUndo({ kind: 'delete_edge', edge: snapshotFromEdge(edge) });
          }
          setEdges((eds) => eds.filter((ed) => ed.id !== selectedEdgeId));
          setSelectedEdgeId(null);
          getSocket()?.emit('board:edge:delete', { id: selectedEdgeId });
          return;
        }
      }

      // Ctrl+C
      if (isMod && e.key.toLowerCase() === 'c') {
        const selectedNodes = nodesRef.current.filter((n) => n.selected);
        if (selectedNodes.length > 0) {
          e.preventDefault();
          clipboardRef.current = selectedNodes.map(snapshotFromNode);
          pasteCountRef.current = 0;
          showToast(
            selectedNodes.length === 1
              ? 'Elemento copiado.'
              : `${selectedNodes.length} elementos copiados.`
          );
        }
        return;
      }

      // Ctrl+V
      if (isMod && e.key.toLowerCase() === 'v') {
        const items = clipboardRef.current;
        const socket = getSocket();
        if (items.length > 0 && socket) {
          e.preventDefault();
          pasteCountRef.current += 1;
          const offset = 36 * pasteCountRef.current;
          const newIds: string[] = [];

          for (const item of items) {
            const newId = crypto.randomUUID();
            newIds.push(newId);
            socket.emit('board:node:create', {
              id: newId,
              type: item.type,
              position: { x: item.position.x + offset, y: item.position.y + offset },
              width: item.width,
              height: item.height,
              parentId: item.parentId,
              zIndex: item.zIndex,
              evidenceId: item.evidenceId,
              data: item.data,
            });
          }
          pushUndo({ kind: 'create_nodes', nodeIds: newIds });
        }
        return;
      }

      // Ctrl+Z
      if (isMod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dossierState, selectedEdgeId, deleteNodesByIds, pushUndo, showToast, handleUndo, setEdges]);

  // Clique no fundo do quadro para criar elementos quando uma ferramenta estiver ativa
  const handlePaneClick = useCallback(
    (event: React.MouseEvent) => {
      setSelectedEdgeId(null);
      if (activeTool === 'select') return;

      const position = reactFlow.screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });

      const socket = getSocket();
      if (!socket) return;

      const id = crypto.randomUUID();

      if (activeTool === 'stickyNote') {
        autoSelectNodeIdRef.current = id;
        socket.emit('board:node:create', {
          id,
          type: 'stickyNote',
          position,
          width: 210,
          height: 170,
          zIndex: 15,
          data: { text: '', colorId: 'parchment' },
        });
      } else if (activeTool === 'pin') {
        socket.emit('board:node:create', {
          id,
          type: 'pin',
          position,
          zIndex: 20,
          data: { color: toolSettings.pinColor, label: '' },
        });
      } else if (activeTool === 'freeText') {
        socket.emit('board:node:create', {
          id,
          type: 'freeText',
          position,
          zIndex: 18,
          data: {
            text: '',
            color: toolSettings.textColor,
            fontSize: toolSettings.textSize,
          },
        });
      } else if (activeTool === 'group') {
        socket.emit('board:node:create', {
          id,
          type: 'group',
          position,
          width: 420,
          height: 300,
          zIndex: -10,
          data: {
            title: 'Agrupamento',
            colorId: toolSettings.groupColorId,
          },
        });
      }

      pushUndo({ kind: 'create_nodes', nodeIds: [id] });
      setActiveTool('select');
    },
    [activeTool, reactFlow, toolSettings, pushUndo]
  );

  // Criar conexão (barbante) entre dois elementos
  const handleConnect = useCallback(
    (connection: Connection) => {
      if (!connection.source || !connection.target) return;
      const edgeId = crypto.randomUUID();
      getSocket()?.emit('board:edge:create', {
        id: edgeId,
        source: connection.source,
        target: connection.target,
        sourceHandle: connection.sourceHandle ?? null,
        targetHandle: connection.targetHandle ?? null,
        color: toolSettings.stringColor,
        lineStyle: toolSettings.lineStyle,
        label: '',
      });
      pushUndo({ kind: 'create_edge', edgeId });
    },
    [toolSettings.stringColor, toolSettings.lineStyle, pushUndo]
  );

  // Sincronização em tempo real durante e ao final do arraste
  const handleNodeDragStart: OnNodeDrag = useCallback((_event, _node, draggedNodes) => {
    dragStartPositionsRef.current = draggedNodes.map((n) => ({
      id: n.id,
      position: { x: n.position.x, y: n.position.y },
      parentId: n.parentId ?? null,
    }));
  }, []);

  const handleNodeDrag: OnNodeDrag = useCallback((_event, _node, draggedNodes) => {
    const now = Date.now();
    if (now - lastDragEmitRef.current < 45) return;
    lastDragEmitRef.current = now;
    getSocket()?.emit('board:node:drag', {
      moves: draggedNodes.map((n) => ({ id: n.id, position: n.position })),
    });
  }, []);

  const handleNodeDragStop: OnNodeDrag = useCallback(
    (_event, _node, draggedNodes) => {
      if (dragStartPositionsRef.current.length > 0) {
        pushUndo({ kind: 'move_nodes', previous: dragStartPositionsRef.current });
        dragStartPositionsRef.current = [];
      }
      getSocket()?.emit('board:node:move', {
        moves: draggedNodes.map((n) => ({
          id: n.id,
          position: n.position,
          parentId: n.parentId ?? null,
        })),
      });
    },
    [pushUndo]
  );

  const handleMarkEvidenceRead = useCallback((evidenceId: string) => {
    setEvidences((prev) =>
      prev.map((e) => (e.id === evidenceId ? { ...e, isRead: true } : e))
    );
    void api.markEvidenceRead(evidenceId).catch(() => {});
  }, []);

  const handlePinEvidenceToBoard = useCallback(
    (evidence: PublicEvidence) => {
      const center = reactFlow.screenToFlowPosition({
        x: window.innerWidth / 2 + (Math.random() - 0.5) * 140,
        y: window.innerHeight / 2 + (Math.random() - 0.5) * 100,
      });
      const subtleRotation = Number(((Math.random() - 0.5) * 4).toFixed(1));
      const id = crypto.randomUUID();

      getSocket()?.emit('board:node:create', {
        id,
        type: 'evidence',
        position: center,
        zIndex: 12,
        evidenceId: evidence.id,
        data: { rotation: subtleRotation },
      });
      pushUndo({ kind: 'create_nodes', nodeIds: [id] });
      showToast(`"${evidence.title}" fixada no quadro colaborativo.`);
    },
    [reactFlow, pushUndo, showToast]
  );

  const pinnedEvidenceIds = useMemo(() => {
    const set = new Set<string>();
    for (const n of nodes) {
      if (n.type === 'evidence' && typeof n.data?.evidenceId === 'string') {
        set.add(n.data.evidenceId);
      }
    }
    return set;
  }, [nodes]);

  const selectedEdge = useMemo(
    () => edges.find((e) => e.id === selectedEdgeId) ?? null,
    [edges, selectedEdgeId]
  );

  function updateSelectedEdge(patch: { color?: string; lineStyle?: LineStyle; label?: string }) {
    if (!selectedEdge) return;
    setEdges((eds) =>
      eds.map((e) =>
        e.id === selectedEdge.id ? { ...e, data: { ...e.data, ...patch } } : e
      )
    );
    getSocket()?.emit('board:edge:update', { id: selectedEdge.id, patch });
  }

  function deleteSelectedEdge() {
    if (!selectedEdge) return;
    pushUndo({ kind: 'delete_edge', edge: snapshotFromEdge(selectedEdge) });
    const id = selectedEdge.id;
    setEdges((eds) => eds.filter((e) => e.id !== id));
    setSelectedEdgeId(null);
    getSocket()?.emit('board:edge:delete', { id });
  }

  return (
    <div className="relative h-screen w-screen overflow-hidden board-surface">
      {/* Barra superior discreta */}
      <header className="absolute top-0 left-0 right-0 z-30 h-14 wood-panel border-b px-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-2.5 h-2.5 rounded-full bg-[#b02a2a] shadow-[0_0_8px_#b02a2a] shrink-0" />
          <div className="group inline-flex items-center gap-[5px] min-w-0 max-w-md">
            <input
              type="text"
              maxLength={80}
              size={Math.max(1, titleDraft.length)}
              value={titleDraft}
              aria-label="Nome do quadro"
              title="Clique para alterar o nome do quadro"
              onFocus={() => {
                isEditingTitleRef.current = true;
              }}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={() => {
                isEditingTitleRef.current = false;
                const cleaned = titleDraft.trim() || 'Quadro de Investigação';
                setBoardTitle(cleaned);
                setTitleDraft(cleaned);
                void api.updateBoardTitle(cleaned).catch(() => {
                  getSocket()?.emit('board:title:update', { title: cleaned });
                });
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  (e.target as HTMLInputElement).blur();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  isEditingTitleRef.current = false;
                  setTitleDraft(boardTitle);
                  (e.target as HTMLInputElement).blur();
                }
              }}
              className="max-w-full font-display text-lg font-bold text-[#f3e8d2] bg-transparent hover:bg-[#2c1f16]/70 focus:bg-[#140e0a] border border-transparent hover:border-[#4a3525] focus:border-[#b89352] rounded px-1.5 py-0.5 focus:outline-none transition-colors"
            />
            <Pencil className="w-3.5 h-3.5 text-[#b89352] opacity-0 group-hover:opacity-100 group-focus-within:opacity-0 transition-opacity pointer-events-none shrink-0" />
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Investigadores online */}
          <div
            className="hidden md:flex items-center gap-2 px-3 py-1 rounded bg-[#140e0a]/90 border border-[#453123] text-xs text-[#cbb89d]"
            title={onlineUsers
              .map((u) => `${u.name} (${u.role === 'keeper' ? 'Mestre' : 'Investigador'})`)
              .join(', ')}
          >
            <Users className="w-3.5 h-3.5 text-[#b89352]" />
            <span className="font-typewriter text-[11px]">{onlineUsers.length} online</span>
            <div className="flex -space-x-1.5 ml-1">
              {onlineUsers.slice(0, 5).map((u) => (
                <span
                  key={u.userId}
                  className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center border border-[#1a120d] ${
                    u.role === 'keeper'
                      ? 'bg-[#8f1d1d] text-[#f3e8d2]'
                      : 'bg-[#b89352] text-[#1a120d]'
                  }`}
                  title={u.name}
                >
                  {u.name.charAt(0).toUpperCase()}
                </span>
              ))}
            </div>
          </div>

          {user.role === 'keeper' && onOpenKeeperPanel && (
            <button
              type="button"
              onClick={onOpenKeeperPanel}
              className="px-3 py-1.5 rounded bg-[#8f1d1d] hover:bg-[#a62626] border border-[#c44747] text-[11px] font-typewriter uppercase tracking-wider text-[#f3e8d2] flex items-center gap-1.5 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              Painel do Mestre
            </button>
          )}

          <div className="hidden sm:block text-xs text-[#cbb89d] font-typewriter">{user.name}</div>

          <button
            type="button"
            onClick={onLogout}
            className="p-1.5 rounded bg-[#241811] hover:bg-[#3a251a] border border-[#4a3525] text-[#cbb89d] hover:text-[#f3e8d2] cursor-pointer"
            title="Sair"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Sidebar compacta de ferramentas */}
      <BoardSidebar
        activeTool={activeTool}
        onSelectTool={setActiveTool}
        settings={toolSettings}
        onChangeSettings={(patch) => setToolSettings((prev) => ({ ...prev, ...patch }))}
      />

      {/* Toast discreto de eventos em tempo real */}
      {toast && (
        <div className="fixed top-18 right-5 z-40 wood-panel border border-[#b89352] rounded-md px-4 py-2.5 text-xs font-typewriter text-[#f3e8d2] shadow-2xl">
          {toast}
        </div>
      )}

      {/* Inspector flutuante da Conexão selecionada */}
      {selectedEdge && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-40 wood-panel border border-[#b89352] rounded-lg px-4 py-2.5 flex flex-wrap items-center gap-3 shadow-2xl">
          <span className="font-typewriter text-[10px] uppercase tracking-wider text-[#b89352]">
            Conexão
          </span>

          <div className="flex items-center gap-1.5">
            {STRING_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => updateSelectedEdge({ color: c.hex })}
                style={{ backgroundColor: c.hex }}
                className={`w-4 h-4 rounded-full border cursor-pointer ${
                  selectedEdge.data?.color === c.hex ? 'border-white scale-115' : 'border-black/40'
                }`}
                title={c.label}
              />
            ))}
          </div>

          <div className="flex items-center gap-1">
            {(
              [
                { id: 'solid', label: 'Contínua' },
                { id: 'dashed', label: 'Tracejada' },
                { id: 'dotted', label: 'Pontilhada' },
              ] as const
            ).map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => updateSelectedEdge({ lineStyle: st.id })}
                className={`px-2 py-0.5 rounded text-[10px] font-typewriter border cursor-pointer ${
                  selectedEdge.data?.lineStyle === st.id
                    ? 'bg-[#8f1d1d] border-[#c44747] text-[#f3e8d2]'
                    : 'bg-[#17100c] border-[#453123] text-[#cbb89d]'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={typeof selectedEdge.data?.label === 'string' ? selectedEdge.data.label : ''}
            onChange={(e) => updateSelectedEdge({ label: e.target.value })}
            placeholder="Rótulo da ligação..."
            className="px-2 py-1 rounded bg-[#140e0a] border border-[#4a3525] text-xs font-typewriter text-[#f3e8d2] w-36 focus:outline-none focus:border-[#b89352]"
          />

          <button
            type="button"
            onClick={deleteSelectedEdge}
            className="p-1.5 rounded bg-[#3b1616] hover:bg-[#5c1f1f] text-[#f3baba] cursor-pointer"
            title="Remover conexão"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setSelectedEdgeId(null)}
            className="p-1 text-[#cbb89d] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Canvas Principal do Quadro Investigativo */}
      <div
        className="w-full h-full pt-14"
        onMouseMove={(e) => {
          const now = Date.now();
          if (now - lastCursorEmitRef.current < 35) return;
          lastCursorEmitRef.current = now;
          const pos = reactFlow.screenToFlowPosition({ x: e.clientX, y: e.clientY });
          getSocket()?.emit('cursor:move', { x: pos.x, y: pos.y });
        }}
        onMouseLeave={() => {
          getSocket()?.emit('cursor:leave');
        }}
      >
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={handleConnect}
          onPaneClick={handlePaneClick}
          onNodeDragStart={handleNodeDragStart}
          onNodeDrag={handleNodeDrag}
          onNodeDragStop={handleNodeDragStop}
          onEdgeClick={(_e, edge) => setSelectedEdgeId(edge.id)}
          nodeTypes={boardNodeTypes}
          edgeTypes={boardEdgeTypes}
          connectionMode={ConnectionMode.Loose}
          selectionMode={SelectionMode.Partial}
          multiSelectionKeyCode="Shift"
          deleteKeyCode={null}
          minZoom={0.2}
          maxZoom={2.2}
          fitView={nodes.length > 0}
          className={activeTool !== 'select' ? '!cursor-crosshair' : ''}
        >
          <RemoteCursors cursors={Object.values(remoteCursors)} />
        </ReactFlow>

        {/* Dica discreta quando o quadro ainda está vazio */}
        {!loading && nodes.length === 0 && (
          <div className="pointer-events-none fixed inset-0 flex items-center justify-center z-10 px-6">
            <div className="max-w-md text-center bg-[#18110c]/75 border border-[#4a3525]/80 rounded-lg px-6 py-5 backdrop-blur-xs">
              <p className="font-typewriter text-xs uppercase tracking-[0.2em] text-[#b89352]">
                Quadro pronto para a investigação
              </p>
              <p className="text-sm text-[#cbb89d] mt-2 leading-relaxed">
                Use a <strong>Sidebar à esquerda</strong> para criar notas, pins, textos e
                agrupamentos, ou abra a <strong>Gaveta de Evidências</strong> abaixo para examinar
                as pistas liberadas pelo Mestre.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Gaveta de Novas Evidências */}
      <EvidenceDrawer
        evidences={evidences}
        pinnedEvidenceIds={pinnedEvidenceIds}
        onOpenDossier={(list, initialId) => setDossierState({ evidences: list, initialId })}
      />

      {/* Visualizador de Dossiê Físico com StPageFlip */}
      {dossierState && (
        <DossierViewerModal
          evidences={dossierState.evidences}
          initialEvidenceId={dossierState.initialId}
          pinnedEvidenceIds={pinnedEvidenceIds}
          onMarkRead={handleMarkEvidenceRead}
          onPinToBoard={handlePinEvidenceToBoard}
          onClose={() => setDossierState(null)}
        />
      )}
    </div>
  );
};

export const InvestigationBoard: React.FC<InvestigationBoardProps> = (props) => (
  <ReactFlowProvider>
    <BoardInner {...props} />
  </ReactFlowProvider>
);
