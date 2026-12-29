/**
 * Opens the share sheet on a phone, and downloads the file everywhere else. Returns false when the sheet was closed.
 * Nothing may be awaited before this: phones open the share sheet only right after a tap.
 */
export async function saveFile(file: File): Promise<boolean> {
  const isPhone = window.matchMedia('(pointer: coarse)').matches
  if (isPhone && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return true
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return false
    }
  }
  const url = URL.createObjectURL(file)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = file.name
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return true
}
