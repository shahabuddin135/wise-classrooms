"use client";

import { useCallback, useOptimistic, useState, useTransition } from "react";
import { toast } from "@/components/ui/toast";
import type { ActionResult } from "@/lib/errors";

/**
 * Optimistic list mutations — the fix for "I have to wait for it to resolve
 * before I can click the next thing".
 *
 * What was slow before:
 *   * one useTransition per board, so a single click disabled every button on
 *     every row until the server replied;
 *   * nothing changed on screen until the action AND a full router.refresh()
 *     round-trip had both finished.
 *
 * Here each change is its own transition:
 *   * the row updates immediately (useOptimistic);
 *   * only that row is marked pending — every other row stays interactive, so
 *     several changes can be made back to back;
 *   * the server action revalidates the page itself, so the confirmed data
 *     arrives in the same response and replaces the optimistic copy seamlessly;
 *   * on failure React discards the optimistic state (the row snaps back) and a
 *     toast says why.
 */

export type ItemOp<T extends { id: string }> =
  | { type: "update"; id: string; patch: Partial<T> }
  | { type: "remove"; id: string }
  | { type: "add"; item: T };

function reduce<T extends { id: string }>(state: T[], op: ItemOp<T>): T[] {
  switch (op.type) {
    case "update":
      return state.map((item) => (item.id === op.id ? { ...item, ...op.patch } : item));
    case "remove":
      return state.filter((item) => item.id !== op.id);
    case "add":
      return [op.item, ...state.filter((item) => item.id !== op.item.id)];
  }
}

export function useOptimisticItems<T extends { id: string }>(items: T[]) {
  const [optimistic, apply] = useOptimistic(items, reduce<T>);
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  const [, startTransition] = useTransition();

  const mutate = useCallback(
    (
      op: ItemOp<T>,
      action: () => Promise<ActionResult<unknown>>,
      options: { success?: string } = {}
    ) => {
      const id = op.type === "add" ? op.item.id : op.id;
      setPending((prev) => new Set(prev).add(id));
      startTransition(async () => {
        apply(op);
        const result = await action();
        setPending((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
        if (!result.ok) toast(result.message, "error");
        else if (options.success) toast(options.success, "success");
      });
    },
    [apply]
  );

  return {
    items: optimistic,
    mutate,
    isPending: (id: string) => pending.has(id),
  };
}
