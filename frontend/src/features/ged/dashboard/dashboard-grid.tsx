/**
 * Grille du tableau de bord : place les widgets (lignes homogènes, voir
 * layout.ts) et, en mode personnalisation, permet de les déplacer par
 * glisser-déposer (souris, doigt ou clavier).
 *
 * Fluidité : chaque changement de position est animé (technique FLIP : on
 * mesure l'ancienne et la nouvelle place puis on anime la différence), le
 * widget saisi suit le pointeur et la page défile seule près des bords.
 * Aucune bibliothèque supplémentaire n'est nécessaire.
 */
import { cn } from "@/utils";
import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { packLayout, type WidgetId, type WidgetPlacement } from "./layout";

const EASING = "cubic-bezier(0.2, 0.8, 0.2, 1)";
const DURATION = 280;

/** Contenu du widget : c'est lui qui suit le pointeur, la case reste en place. */
const contentOf = (cell: HTMLElement) =>
  cell.querySelector<HTMLElement>(":scope > [data-drag-content]");

const reducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export interface DragHandleProps {
  onKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => void;
}

interface DragState {
  id: WidgetId;
  pointerId: number;
  /** Position du pointeur dans le widget au moment de la saisie */
  grabX: number;
  grabY: number;
  clientX: number;
  clientY: number;
  /** Dernier widget survolé ayant provoqué un échange */
  lastTarget: WidgetId | null;
}

export default function DashboardGrid({
  layout,
  editing,
  onReorder,
  renderWidget,
  enteringIds,
  leavingId,
  announce,
}: {
  layout: WidgetPlacement[];
  editing: boolean;
  onReorder: (layout: WidgetPlacement[]) => void;
  renderWidget: (
    item: WidgetPlacement,
    handle: DragHandleProps,
    dragging: boolean,
  ) => ReactNode;
  /** Widgets qui viennent d'être ajoutés (animation d'apparition) */
  enteringIds: Set<WidgetId>;
  /** Widget en train d'être retiré (animation de disparition) */
  leavingId: WidgetId | null;
  announce: (message: string, item: WidgetPlacement, index: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const nodes = useRef(new Map<WidgetId, HTMLDivElement>());
  const positions = useRef(new Map<WidgetId, { x: number; y: number }>());
  const drag = useRef<DragState | null>(null);
  const scrollFrame = useRef<number | null>(null);
  const layoutRef = useRef(layout);
  const [draggingId, setDraggingId] = useState<WidgetId | null>(null);

  useLayoutEffect(() => {
    layoutRef.current = layout;
  });

  const packed = packLayout(layout);

  /** Place le widget saisi sous le pointeur (indépendamment de sa case). */
  const followPointer = useCallback(() => {
    const state = drag.current;
    const container = containerRef.current;
    const node = state ? nodes.current.get(state.id) : null;
    const content = node ? contentOf(node) : null;
    if (!state || !container || !node || !content) return;
    const box = container.getBoundingClientRect();
    const x = state.clientX - state.grabX - box.left - node.offsetLeft;
    const y = state.clientY - state.grabY - box.top - node.offsetTop;
    content.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(-0.6deg)`;
  }, []);

  // Animation FLIP après chaque rendu : chaque widget qui a changé de place
  // glisse de son ancienne position (y compris s'il était déjà en mouvement).
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const box = container.getBoundingClientRect();
    const animate = !reducedMotion();

    nodes.current.forEach((node, id) => {
      const next = { x: node.offsetLeft, y: node.offsetTop };
      const previous = positions.current.get(id);
      positions.current.set(id, next);
      if (id === drag.current?.id) return;

      if (!previous) {
        if (animate && enteringIds.has(id)) {
          node.animate(
            [
              { opacity: 0, transform: "scale(0.96)" },
              { opacity: 1, transform: "none" },
            ],
            { duration: DURATION, easing: EASING },
          );
        }
        return;
      }
      if (previous.x === next.x && previous.y === next.y) return;
      if (!animate) return;

      // Position affichée à l'instant (animation précédente comprise)
      const rect = node.getBoundingClientRect();
      const shownX = rect.left - box.left - next.x;
      const shownY = rect.top - box.top - next.y;
      const dx = previous.x - next.x + shownX;
      const dy = previous.y - next.y + shownY;
      node.getAnimations().forEach((animation) => animation.cancel());
      node.animate(
        [
          { transform: `translate3d(${dx}px, ${dy}px, 0)` },
          { transform: "translate3d(0, 0, 0)" },
        ],
        { duration: DURATION, easing: EASING },
      );
    });

    // Les widgets retirés ne sont plus mesurés
    positions.current.forEach((_, id) => {
      if (!nodes.current.has(id)) positions.current.delete(id);
    });

    followPointer();
  });

  const moveTo = (id: WidgetId, targetIndex: number) => {
    const current = layoutRef.current;
    const from = current.findIndex((item) => item.id === id);
    if (from < 0 || targetIndex < 0 || targetIndex >= current.length) return;
    if (from === targetIndex) return;
    const next = [...current];
    const [moved] = next.splice(from, 1);
    next.splice(targetIndex, 0, moved);
    layoutRef.current = next;
    onReorder(next);
  };

  /** Widget survolé (hors widget saisi), d'après les cases de la grille. */
  const hitTest = (clientX: number, clientY: number, except: WidgetId) => {
    const container = containerRef.current;
    if (!container) return null;
    const box = container.getBoundingClientRect();
    const x = clientX - box.left;
    const y = clientY - box.top;
    for (const [id, node] of nodes.current) {
      if (id === except) continue;
      // Petite marge intérieure : évite les allers-retours sur les bords
      const insetX = node.offsetWidth * 0.08;
      const insetY = node.offsetHeight * 0.08;
      if (
        x >= node.offsetLeft + insetX &&
        x <= node.offsetLeft + node.offsetWidth - insetX &&
        y >= node.offsetTop + insetY &&
        y <= node.offsetTop + node.offsetHeight - insetY
      ) {
        return id;
      }
    }
    return null;
  };

  const stopAutoScroll = () => {
    if (scrollFrame.current !== null) cancelAnimationFrame(scrollFrame.current);
    scrollFrame.current = null;
  };

  const autoScroll = () => {
    stopAutoScroll();
    const step = () => {
      const state = drag.current;
      if (!state) return;
      const edge = 90;
      let speed = 0;
      if (state.clientY < edge) speed = -Math.ceil((edge - state.clientY) / 6);
      else if (state.clientY > window.innerHeight - edge)
        speed = Math.ceil((state.clientY - (window.innerHeight - edge)) / 6);
      if (speed !== 0) {
        window.scrollBy(0, speed);
        followPointer();
        scrollFrame.current = requestAnimationFrame(step);
      } else {
        scrollFrame.current = null;
      }
    };
    scrollFrame.current = requestAnimationFrame(step);
  };

  const onPointerDown = (
    event: ReactPointerEvent<HTMLDivElement>,
    id: WidgetId,
  ) => {
    if (!editing || event.button !== 0) return;
    // Les boutons du widget (largeur, retirer) gardent leur rôle
    if ((event.target as HTMLElement).closest("button, a, input, select")) {
      if (!(event.target as HTMLElement).closest("[data-drag-handle]")) return;
    }
    const node = nodes.current.get(id);
    if (!node) return;
    const rect = node.getBoundingClientRect();
    event.preventDefault();
    node.setPointerCapture(event.pointerId);
    node.getAnimations().forEach((animation) => animation.cancel());
    const content = contentOf(node);
    if (content) {
      content.getAnimations().forEach((animation) => animation.cancel());
      // Le widget saisi garde sa taille, même si sa case change de largeur
      const box = content.getBoundingClientRect();
      Object.assign(content.style, {
        position: "absolute",
        top: "0px",
        left: "0px",
        width: `${box.width}px`,
        height: `${box.height}px`,
      });
      node.style.minHeight = `${box.height}px`;
    }
    drag.current = {
      id,
      pointerId: event.pointerId,
      grabX: event.clientX - rect.left,
      grabY: event.clientY - rect.top,
      clientX: event.clientX,
      clientY: event.clientY,
      lastTarget: null,
    };
    setDraggingId(id);
    followPointer();
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state || event.pointerId !== state.pointerId) return;
    state.clientX = event.clientX;
    state.clientY = event.clientY;
    followPointer();

    const target = hitTest(event.clientX, event.clientY, state.id);
    if (target && target !== state.lastTarget) {
      state.lastTarget = target;
      const index = layoutRef.current.findIndex((item) => item.id === target);
      moveTo(state.id, index);
    } else if (!target) {
      state.lastTarget = null;
    }

    const nearEdge =
      event.clientY < 90 || event.clientY > window.innerHeight - 90;
    if (nearEdge && scrollFrame.current === null) autoScroll();
  };

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state || event.pointerId !== state.pointerId) return;
    stopAutoScroll();
    const node = nodes.current.get(state.id);
    drag.current = null;
    setDraggingId(null);
    const content = node ? contentOf(node) : null;
    if (node && content) {
      const from = content.style.transform;
      Object.assign(content.style, {
        transform: "",
        position: "",
        top: "",
        left: "",
        width: "",
        height: "",
      });
      node.style.minHeight = "";
      if (from && !reducedMotion()) {
        content.animate([{ transform: from }, { transform: "none" }], {
          duration: DURATION,
          easing: EASING,
        });
      }
    }
    if (node) {
      if (node.hasPointerCapture(event.pointerId)) {
        node.releasePointerCapture(event.pointerId);
      }
    }
    const index = layoutRef.current.findIndex((item) => item.id === state.id);
    if (index >= 0) announce("dropped", layoutRef.current[index], index);
  };

  /** Clavier : flèches pour avancer / reculer le widget d'une place. */
  const keyboardMove = (
    event: ReactKeyboardEvent<HTMLElement>,
    id: WidgetId,
  ) => {
    const delta =
      event.key === "ArrowLeft" || event.key === "ArrowUp"
        ? -1
        : event.key === "ArrowRight" || event.key === "ArrowDown"
          ? 1
          : 0;
    if (!delta) return;
    event.preventDefault();
    const rtl = document.documentElement.dir === "rtl";
    const step =
      rtl && (event.key === "ArrowLeft" || event.key === "ArrowRight")
        ? -delta
        : delta;
    const index = layoutRef.current.findIndex((item) => item.id === id);
    const target = index + step;
    if (target < 0 || target >= layoutRef.current.length) return;
    moveTo(id, target);
    announce("moved", layoutRef.current[target], target);
    // Garde le focus sur la poignée après le déplacement
    requestAnimationFrame(() => {
      nodes.current
        .get(id)
        ?.querySelector<HTMLElement>("[data-drag-handle]")
        ?.focus();
    });
  };

  return (
    <div
      ref={containerRef}
      className={cn("ged-dashboard-grid", editing && "is-editing")}
    >
      {packed.map((item) => {
        const dragging = draggingId === item.id;
        return (
          <div
            key={item.id}
            ref={(node) => {
              if (node) nodes.current.set(item.id, node);
              else nodes.current.delete(item.id);
            }}
            className={cn(
              "ged-widget-cell",
              dragging && "is-dragging",
              leavingId === item.id && "is-leaving",
            )}
            style={
              {
                "--span-xl": item.spanXl,
                "--span-md": item.spanMd,
              } as CSSProperties
            }
            onPointerDown={(event) => onPointerDown(event, item.id)}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
          >
            <div className="ged-widget-content" data-drag-content>
              {renderWidget(
                item,
                { onKeyDown: (event) => keyboardMove(event, item.id) },
                dragging,
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
