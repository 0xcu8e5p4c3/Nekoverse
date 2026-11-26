export function detailLink(type: string, slug: string, provider: string) {
  const path = `/content/${type}/${encodeURIComponent(slug)}`;
  return provider.startsWith("sanka-") && provider !== `sanka-${type}`
    ? `${path}?${new URLSearchParams({ provider })}` : path;
}

export function chapterLink(type: string, slug: string, chapter: string, provider: string, page?: number) {
  const path = `/read/${type}/${encodeURIComponent(slug)}/${encodeURIComponent(chapter)}`;
  const params = new URLSearchParams();
  if (provider !== `sanka-${type}`) params.set("provider", provider);
  if (page !== undefined) params.set("page", String(page));
  return params.size ? `${path}?${params}` : path;
}
