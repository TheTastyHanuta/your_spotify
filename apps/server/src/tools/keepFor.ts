// Loads a value once and gives the same answer, also a failed one, until it is
// older than ms
export function keepFor<T>(ms: number, load: () => Promise<T>) {
  let kept: { value: Promise<T>; until: number } | null = null;
  return () => {
    const now = Date.now();
    if (!kept || now >= kept.until) {
      kept = { value: load(), until: now + ms };
    }
    return kept.value;
  };
}
