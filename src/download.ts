/** Download text or binary data to the device as a file. */
export function download(data: string | Blob, filename: string, type: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(typeof data === 'string' ? new Blob([data], { type }) : data)
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000) // revoking at once cancels the download in some browsers
}

/** Pixels per printed inch of a PNG download. */
const PNG_DPI = 150

/** Download an SVG drawing, `width` x `height` printed inches, as a PNG on white, drawn by the browser itself. */
export async function downloadPng({ svg, width, height }: { svg: string; width: number; height: number }, filename: string) {
  const image = new Image()
  image.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * PNG_DPI)
  canvas.height = Math.round(height * PNG_DPI)
  const context = canvas.getContext('2d')!
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  URL.revokeObjectURL(image.src)
  canvas.toBlob(blob => blob && download(blob, filename, 'image/png'), 'image/png')
}
