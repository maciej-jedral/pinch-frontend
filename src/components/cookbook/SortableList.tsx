"use client";

import {
  DndContext,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

type Keyed = { key: string };

/**
 * A list reordered by a faint ⋮⋮ handle at each row's left: dragged with a mouse or a finger (dnd-kit),
 * or from the keyboard: focus the handle, Space, ↑/↓, Space (Esc or leaving the handle drops too).
 * Every move is announced to screen readers.
 */
export default function SortableList<T extends Keyed>({
  items,
  name,
  onMove,
  children,
  className = "",
}: {
  items: T[];
  /** What a row is called, for the handle's label and the announcements: "Ingredient 2". */
  name: (index: number) => string;
  onMove: (from: number, to: number) => void;
  /** Renders a row; `handle` goes at its left. */
  children: (item: T, index: number, handle: ReactNode) => ReactNode;
  className?: string;
}) {
  /** dnd-kit's own counter differs between server and browser; React's id does not. */
  const dndId = useId();
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { distance: 4 } }),
  );
  const [lifted, setLifted] = useState<string | null>(null);
  const [said, setSaid] = useState("");
  const handles = useRef(new Map<string, HTMLButtonElement>());

  const indexOf = (key: string | number) =>
    items.findIndex((item) => item.key === key);

  // A moved row is re-inserted in the DOM, which can take focus off its handle: put it back.
  useEffect(() => {
    if (lifted !== null) handles.current.get(lifted)?.focus();
  }, [items, lifted]);

  function onKey(event: React.KeyboardEvent, key: string) {
    const at = indexOf(key);
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      if (lifted === key) {
        setLifted(null);
        setSaid(`${name(at)} dropped.`);
      } else {
        setLifted(key);
        setSaid(
          `${name(at)} picked up. Use the up and down arrows to move it, Space to drop it.`,
        );
      }
      return;
    }
    if (lifted !== key) return;
    if (event.key === "Escape") {
      event.preventDefault();
      setLifted(null);
      setSaid(`${name(at)} dropped.`);
      return;
    }
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    const to = event.key === "ArrowUp" ? at - 1 : at + 1;
    if (to < 0 || to >= items.length) return;
    onMove(at, to);
    setSaid(`Moved to position ${to + 1} of ${items.length}.`);
  }

  const announcements: Announcements = {
    onDragStart: ({ active }) => `${name(indexOf(active.id))} picked up.`,
    onDragOver: ({ over }) =>
      over === null ? undefined : `Over position ${indexOf(over.id) + 1}.`,
    onDragEnd: ({ over }) =>
      over === null
        ? undefined
        : `Dropped at position ${indexOf(over.id) + 1}.`,
    onDragCancel: () => "Dropped where it was.",
  };

  function onDragEnd({ active, over }: DragEndEvent) {
    if (over === null || active.id === over.id) return;
    onMove(indexOf(active.id), indexOf(over.id));
  }

  return (
    <DndContext
      id={dndId}
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={onDragEnd}
      accessibility={{ announcements }}
    >
      <SortableContext
        items={items.map((item) => item.key)}
        strategy={verticalListSortingStrategy}
      >
        <ol className={className}>
          {items.map((item, index) => (
            <Row
              key={item.key}
              id={item.key}
              label={`Move ${name(index)}`}
              lifted={lifted === item.key}
              onHandleKey={(event) => onKey(event, item.key)}
              onHandleBlur={() => {
                if (lifted === item.key) setLifted(null);
              }}
              onHandle={(element) => {
                if (element === null) handles.current.delete(item.key);
                else handles.current.set(item.key, element);
              }}
            >
              {(handle) => children(item, index, handle)}
            </Row>
          ))}
        </ol>
      </SortableContext>
      <p aria-live="assertive" className="sr-only">
        {said}
      </p>
    </DndContext>
  );
}

/** One row and its handle: dnd-kit drags it by the handle; the keyboard is handled by the list. */
function Row({
  id,
  label,
  lifted,
  onHandleKey,
  onHandleBlur,
  onHandle,
  children,
}: {
  id: string;
  label: string;
  lifted: boolean;
  onHandleKey: (event: React.KeyboardEvent) => void;
  onHandleBlur: () => void;
  onHandle: (element: HTMLButtonElement | null) => void;
  children: (handle: ReactNode) => ReactNode;
}) {
  const {
    setNodeRef,
    setActivatorNodeRef,
    listeners,
    isDragging,
    transform,
    transition,
  } = useSortable({ id });

  const handle = (
    <button
      type="button"
      ref={(element) => {
        setActivatorNodeRef(element);
        onHandle(element);
      }}
      {...listeners}
      onKeyDown={onHandleKey}
      onBlur={onHandleBlur}
      aria-label={label}
      aria-pressed={lifted}
      className={`-ml-1 shrink-0 cursor-grab touch-none px-1 text-base leading-none tracking-[-0.15em] select-none focus-visible:outline-none active:cursor-grabbing ${
        lifted || isDragging
          ? "text-neutral-900"
          : "text-neutral-400 hover:text-neutral-900 focus-visible:text-neutral-900"
      }`}
    >
      <span aria-hidden="true">⋮⋮</span>
    </button>
  );

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={isDragging ? "bg-background relative z-10" : ""}
    >
      {children(handle)}
    </li>
  );
}
