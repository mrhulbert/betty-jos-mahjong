interface Downloads {
  save(file: { filename: string; data: string }): Promise<unknown>;
}

/** Saves a backup from a claude.ai preview page, where ordinary downloads are blocked. */
export async function deliver(text: string, name: string) {
  const claude = (window as { claude?: { use(name: string): Promise<unknown> } }).claude;
  const downloads = (await claude?.use('downloads')) as Downloads | null | undefined;
  if (!downloads) throw new Error('Downloads are not available here.');
  await downloads.save({ filename: name, data: text });
}
