import { useState } from 'react';

/**
 * React keys that follow each row as rows move, so an open or focused row stays itself.
 * An edit keeps the rows in place; any other outside change, such as an import or a
 * reload, gives every row a new key.
 */
export type RowKeys<T> = ReturnType<typeof useRowKeys<T>>;

export function useRowKeys<T>(rows: readonly T[]) {
  const [order, setOrder] = useState(() => ({
    rows,
    keys: rows.map((_, index) => index),
    next: rows.length,
  }));
  let current = order;
  if (order.rows !== rows) {
    current =
      order.rows.length === rows.length
        ? { ...order, rows }
        : { rows, keys: rows.map((_, index) => order.next + index), next: order.next + rows.length };
    setOrder(current);
  }
  return {
    keys: current.keys,
    /** A key no row has used yet, for a row being added. */
    newKey: current.next,
    /** Record the keys of rows this component is about to hand to its onChange. */
    track(nextRows: readonly T[], nextKeys: number[]) {
      setOrder({
        rows: nextRows,
        keys: nextKeys,
        next: Math.max(current.next, ...nextKeys.map((key) => key + 1)),
      });
    },
  };
}
