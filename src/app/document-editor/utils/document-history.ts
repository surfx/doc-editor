/** Pilha de snapshots HTML usada por desfazer/refazer */
export class DocumentHistory {
  private entries: string[] = [];
  private index = -1;

  constructor(private readonly maxEntries = 200) {
  }

  get isEmpty(): boolean {
    return this.entries.length === 0;
  }

  /** Registra um snapshot; ignora repetição do estado atual, salvo se forçado */
  push(html: string, force = false): void {
    if (!force && this.index >= 0 && this.entries[this.index] === html) return;
    this.entries = this.entries.slice(0, this.index + 1);
    this.entries.push(html);
    if (this.entries.length > this.maxEntries) this.entries.shift();
    this.index = this.entries.length - 1;
  }

  /** Move o ponteiro e devolve o snapshot; null quando não há passo disponível */
  move(step: -1 | 1): string | null {
    const next = this.index + step;
    if (next < 0 || next >= this.entries.length) return null;
    this.index = next;
    return this.entries[next];
  }
}
