/** A file that came with a message. `contentId` is the name the message's own markup uses for a picture it shows in place. */
export type Attachment = { id: string; name: string; size: number; type: string; contentId?: string }

/** The largest picture fetched without a tap, to show in the message or as a thumbnail. Larger ones are still listed and download on a tap. */
export const pictureLimit = 10 * 1024 * 1024

/** Kinds a browser draws in an `img`. */
export const isPicture = (file: Pick<Attachment, 'type' | 'size'>) => /^image\/(png|jpe?g|gif|webp|bmp|avif|svg\+xml)$/i.test(file.type.trim()) && file.size <= pictureLimit

/** A content id as both sides write it: no brackets, no escapes, one case. */
function plainId(id: string): string {
  let value = id.trim().replace(/^<|>$/g, '')
  try { value = decodeURIComponent(value) } catch { /* kept as written */ }
  return value.toLowerCase()
}

const cidRef = /cid:([^"'\s<>)]+)/gi

/** True when the markup shows a picture that travels with the message. */
export const showsEmbedded = (html: string) => /cid:/i.test(html)

/**
 * What came with a message, split by where it shows: pictures the markup places in the text, and files listed above it.
 * A picture marked inline that the text never places is listed, so nothing that was sent goes unseen.
 */
export function placeAttachments(list: Attachment[], html = ''): { embedded: Attachment[]; files: Attachment[] } {
  const placed = new Set([...html.matchAll(cidRef)].map((match) => plainId(match[1])))
  const embedded = list.filter((file) => file.contentId && isPicture(file) && placed.has(plainId(file.contentId)))
  return { embedded, files: list.filter((file) => !embedded.includes(file)) }
}

/**
 * The names a list row shows for a message: its files, without the pictures its text places.
 * A row has no markup to check, so a picture that carries a content id is taken as placed, unless that leaves nothing to name.
 */
export function namedFiles(list: Attachment[]): string[] {
  const loose = list.filter((file) => !(file.contentId && isPicture(file)))
  return (loose.length ? loose : list).map((file) => file.name)
}

/** The markup with each embedded picture's reference swapped for the picture itself. `sources` is keyed by content id. */
export function withEmbedded(html: string, sources: Record<string, string>): string {
  const byId = new Map(Object.entries(sources).map(([id, source]) => [plainId(id), source]))
  if (!byId.size) return html
  return html.replace(cidRef, (whole, id: string) => byId.get(plainId(id)) ?? whole)
}
