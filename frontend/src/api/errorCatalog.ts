export interface CatalogEntry {
  slug: string;
  status: number;
  title: { es: string; en: string };
  explanation: { es: string; en: string };
}

let pending: Promise<CatalogEntry[]> | null = null;

export function loadCatalog(): Promise<CatalogEntry[]> {
  if (!pending) {
    pending = fetch(`${import.meta.env.BASE_URL}errores/catalog.json`)
      .then((response) => {
        if (!response.ok) throw new Error('catalog');
        return response.json() as Promise<CatalogEntry[]>;
      })
      .catch((error) => {
        pending = null;
        throw error;
      });
  }
  return pending;
}

export async function findCatalogEntry(
  slug: string,
): Promise<CatalogEntry | null> {
  try {
    const catalog = await loadCatalog();
    return catalog.find((entry) => entry.slug === slug) ?? null;
  } catch {
    return null;
  }
}
