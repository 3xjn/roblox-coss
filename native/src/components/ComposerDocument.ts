// Like TextBox.CursorPosition, both endpoints are one-based UTF-8 byte
// offsets. The trailing separator belongs to ordinary text, not the token.
interface Token {
  start: number;
  finish: number;
  plain?: string;
}

export class ComposerDocument {
  private spans: Token[] = [];
  private previous = "";

  text() {
    return this.previous;
  }

  tokens(): readonly Readonly<Token>[] {
    return this.spans;
  }

  // A chip hides its trigger and reserves space for its icon. Replace
  // committed spans only, from right to left so byte offsets stay valid.
  plain(value: string) {
    const chips = this.spans.filter((s) => s.plain !== undefined);
    chips.sort((a, b) => a.start > b.start);
    for (const { start, finish, plain } of chips)
      value = value.sub(1, start - 1) + plain! + value.sub(finish);
    return value;
  }

  contains(position: number) {
    for (const span of this.spans)
      if (position >= span.start && position < span.finish) return true;
    return false;
  }

  boundary(position: number, direction = 0) {
    for (const { start, finish } of this.spans) {
      if (position > start && position < finish)
        return direction < 0 ||
          (direction === 0 && position - start <= finish - position)
          ? start
          : finish;
    }
    return position;
  }

  // A suggestion replaces only its query. Preserve all earlier and later
  // choices, including two selections of the same person.
  commit(before: string, token: string, after: string, plain?: string) {
    const value = before + token + after;
    const start = before.size() + 1;
    this.edit(value);
    this.spans.push({ start, finish: start + token.size(), plain });
  }

  // Reconcile a native edit, expanding partial removal to whole tokens.
  // A plain draft has no range bookkeeping or scan on each keystroke.
  edit(value: string) {
    const old = this.previous;
    if (old === value) return;
    this.previous = value;
    if (this.spans.size() === 0) return;
    if (value === "") {
      this.spans = [];
      return;
    }
    const limit = math.min(old.size(), value.size());
    let start = 1;
    while (start <= limit && old.byte(start)[0] === value.byte(start)[0])
      start++;
    let finish = old.size() + 1,
      newEnd = value.size() + 1;
    while (
      finish > start &&
      newEnd > start &&
      old.byte(finish - 1)[0] === value.byte(newEnd - 1)[0]
    ) {
      finish--;
      newEnd--;
    }
    // Don't splice in the middle of a multi-byte code point.
    while (
      start > 1 &&
      start <= old.size() &&
      bit32.band(old.byte(start)[0], 192) === 128
    )
      start--;
    while (
      finish <= old.size() &&
      bit32.band(old.byte(finish)[0], 192) === 128
    ) {
      finish++;
      newEnd++;
    }
    const insertion = finish === start;
    const left = this.boundary(start, insertion ? 0 : -1);
    const right = this.boundary(finish, insertion ? 0 : 1);
    const delta = newEnd - start - (right - left);
    for (let i = this.spans.size() - 1; i >= 0; i--) {
      const span = this.spans[i];
      if (span.start >= right) {
        span.start += delta;
        span.finish += delta;
      } else if (span.finish > left) this.spans.remove(i);
    }
    if (left === start && right === finish) return;
    this.previous =
      old.sub(1, left - 1) + value.sub(start, newEnd - 1) + old.sub(right);
    return { text: this.previous, caret: left + newEnd - start };
  }
}
