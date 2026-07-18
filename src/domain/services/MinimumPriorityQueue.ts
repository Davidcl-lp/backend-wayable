interface QueueEntry<TItem> {
  readonly item: TItem;
  readonly priority: number;
}

export class MinimumPriorityQueue<TItem> {
  private readonly entries: QueueEntry<TItem>[] = [];

  public get isEmpty(): boolean {
    return this.entries.length === 0;
  }

  public enqueue(item: TItem, priority: number): void {
    this.entries.push({ item, priority });
    this.moveEntryUp(this.entries.length - 1);
  }

  public dequeue(): TItem | undefined {
    const firstEntry = this.entries[0];

    if (firstEntry === undefined) {
      return undefined;
    }

    const lastEntry = this.entries.pop();

    if (this.entries.length > 0 && lastEntry !== undefined) {
      this.entries[0] = lastEntry;
      this.moveEntryDown(0);
    }

    return firstEntry.item;
  }

  private moveEntryUp(startIndex: number): void {
    let childIndex = startIndex;

    while (childIndex > 0) {
      const parentIndex = Math.floor((childIndex - 1) / 2);

      if (!this.hasLowerPriority(childIndex, parentIndex)) {
        return;
      }

      this.swap(childIndex, parentIndex);
      childIndex = parentIndex;
    }
  }

  private moveEntryDown(startIndex: number): void {
    let parentIndex = startIndex;

    while (true) {
      const leftChildIndex = parentIndex * 2 + 1;
      const rightChildIndex = leftChildIndex + 1;
      let smallestIndex = parentIndex;

      if (this.hasLowerPriority(leftChildIndex, smallestIndex)) {
        smallestIndex = leftChildIndex;
      }

      if (this.hasLowerPriority(rightChildIndex, smallestIndex)) {
        smallestIndex = rightChildIndex;
      }

      if (smallestIndex === parentIndex) {
        return;
      }

      this.swap(parentIndex, smallestIndex);
      parentIndex = smallestIndex;
    }
  }

  private hasLowerPriority(
    candidateIndex: number,
    comparisonIndex: number,
  ): boolean {
    const candidate = this.entries[candidateIndex];
    const comparison = this.entries[comparisonIndex];

    return candidate !== undefined && comparison !== undefined
      ? candidate.priority < comparison.priority
      : false;
  }

  private swap(firstIndex: number, secondIndex: number): void {
    const firstEntry = this.entries[firstIndex];
    const secondEntry = this.entries[secondIndex];

    if (firstEntry === undefined || secondEntry === undefined) {
      return;
    }

    this.entries[firstIndex] = secondEntry;
    this.entries[secondIndex] = firstEntry;
  }
}
