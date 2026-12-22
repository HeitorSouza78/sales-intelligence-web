type Listener = () => void;

const labelsByPath = new Map<string, string>();
const listeners = new Set<Listener>();

function emitChange() {
  listeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // Isola erro de assinante individual
    }
  });
}

export function setDynamicBreadcrumbLabel(
  pathname: string,
  label: string | null,
): void {
  const clean = label?.trim() || null;
  const current = labelsByPath.get(pathname) ?? null;
  if (current === clean) return;

  if (clean) {
    labelsByPath.set(pathname, clean);
  } else {
    labelsByPath.delete(pathname);
  }
  emitChange();
}

export function getDynamicBreadcrumbLabel(pathname: string): string | null {
  return labelsByPath.get(pathname) ?? null;
}

export function subscribeDynamicBreadcrumb(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
