/** What one person wrote for the other. A name and not an id, because the writer may have gone by the time it's read. */
export interface Note {
  from: string;
  text: string;
}

/** Private notes on their way. Nobody hears more than that there is one until it is delivered. */
export class Notes {
  private all: (Note & { to: string; delivered: boolean })[] = [];

  leave(to: string, note: Note) {
    this.all.push({ ...note, to, delivered: false });
  }
  /** Both are back in the space, so from now on whoever they are for may read them. */
  deliver() {
    for (const note of this.all) note.delivered = true;
  }
  /** Those this person may read, until they have. */
  for(id: string): Note[] {
    return this.all.filter((n) => n.delivered && n.to === id).map(({ from, text }) => ({ from, text }));
  }
  opened(id: string) {
    this.all = this.all.filter((n) => !n.delivered || n.to !== id);
  }
  /** Somebody has gone for good: their own notes go, and so do any that were still waiting for both. */
  left(id: string) {
    this.all = this.all.filter((n) => n.delivered && n.to !== id);
  }
}
