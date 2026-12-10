/** Download text to the device as a file. */
export function download(text: string, filename: string, type: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type }))
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000) // revoking at once cancels the download in some browsers
}
