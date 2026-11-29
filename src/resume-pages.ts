// A saved evidence offset must continue to refer to the same original text after recovery.
export function recoverMissingPdfPages(saved:string, pages:string[]): string {
  const compact = (value:string) => value.replace(/\s/gu,'')
  const existing = compact(saved)
  if (!existing) return pages.join('\f')
  let prefix = ''
  for (let index = 0; index < pages.length; index++) {
    prefix += compact(pages[index])
    if (prefix === existing && index < pages.length-1 && pages.slice(index+1).some(page => page.trim())) {
      return saved + '\f' + pages.slice(index+1).join('\f')
    }
    if (!existing.startsWith(prefix)) break
  }
  return saved
}
