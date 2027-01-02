/** What a way, or a step on one, costs to take. */
export type Costed = { cost: number };

/** Things waited on, each at a cost, the cheapest handed out first: a binary heap. */
export class CheapestFirst<T extends Costed> {
  private readonly heap: T[] = [];

  private costAt(nth: number): number {
    return this.heap[nth]?.cost ?? Infinity;
  }

  private swap(a: number, b: number): void {
    const [one, other] = [this.heap[a], this.heap[b]];
    if (one === undefined || other === undefined) return;
    [this.heap[a], this.heap[b]] = [other, one];
  }

  add(thing: T): void {
    let at = this.heap.push(thing) - 1;
    for (let up = (at - 1) >> 1; at > 0; up = (at - 1) >> 1) {
      if (this.costAt(up) <= thing.cost) return;
      this.swap(at, up);
      at = up;
    }
  }

  /** The cheapest of them, which is waited on no more; null where there is none. */
  take(): T | null {
    this.swap(0, this.heap.length - 1);
    const taken = this.heap.pop() ?? null;
    for (let at = 0; ; ) {
      const [left, right] = [2 * at + 1, 2 * at + 2];
      const least = this.costAt(right) < this.costAt(left) ? right : left;
      if (this.costAt(least) >= this.costAt(at)) return taken;
      this.swap(at, least);
      at = least;
    }
  }
}
