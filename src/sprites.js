/**
 * Carga el spritesheet, recorta 3 poses y limpia el fondo claro.
 * Frames: 0 idle frente | 1 caminar frente | 2 caminar espalda
 */
const FRAME_SIZE = 96

function colorDist(r, g, b, tr, tg, tb) {
  const dr = r - tr
  const dg = g - tg
  const db = b - tb
  return Math.sqrt(dr * dr + dg * dg + db * db)
}

function sampleBackgroundColor(data, width, height) {
  // Esquinas del frame = color de fondo del sheet
  const points = [
    [2, 2],
    [width - 3, 2],
    [2, height - 3],
    [width - 3, height - 3],
    [Math.floor(width / 2), 2],
  ]
  let r = 0
  let g = 0
  let b = 0
  for (const [x, y] of points) {
    const i = (y * width + x) * 4
    r += data[i]
    g += data[i + 1]
    b += data[i + 2]
  }
  const n = points.length
  return [r / n, g / n, b / n]
}

function isBackground(r, g, b, a, bg) {
  if (a < 20) return true
  // Nunca borrar blancos de la blusa
  const brightness = (r + g + b) / 3
  const chroma = Math.max(r, g, b) - Math.min(r, g, b)
  if (brightness > 150 && chroma < 65) return false

  const [br, bgc, bb] = bg
  if (colorDist(r, g, b, br, bgc, bb) < 75) return true
  // Solo rosa / magenta de chroma key
  if (r > 150 && g < 120 && b > 70 && r - g > 50) return true
  // Verde chroma key, también el borde oscuro que queda en las botas
  if (g > r + 28 && g > b + 20 && r < 120 && b < 140) return true
  return false
}

/** Solo la blusa clara pasa a blanco. La falda y las botas negras se quedan. */
function whitenDressPixel(r, g, b, a) {
  if (a < 20) return [r, g, b, a]
  const brightness = (r + g + b) / 3
  const chroma = Math.max(r, g, b) - Math.min(r, g, b)
  const looksLikeSkin = r > 180 && g > 120 && g < 190 && b < 150 && r - b > 40
  if (looksLikeSkin) return [r, g, b, a]
  // Pliegues grises de la falda negra no se blanquean
  if (brightness < 175) return [r, g, b, a]

  if (brightness > 175 && chroma < 55) {
    const strength = 0.85
    return [
      Math.round(r + (255 - r) * strength),
      Math.round(g + (255 - g) * strength),
      Math.round(b + (255 - b) * strength),
      255,
    ]
  }
  return [r, g, b, a]
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`No se pudo cargar ${src}`))
    img.src = src
  })
}

function contentBounds(ctx, width, height) {
  const { data } = ctx.getImageData(0, 0, width, height)
  let minX = width
  let minY = height
  let maxX = 0
  let maxY = 0

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4
      if (data[i + 3] > 24) {
        if (x < minX) minX = x
        if (y < minY) minY = y
        if (x > maxX) maxX = x
        if (y > maxY) maxY = y
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return { x: 0, y: 0, w: width, h: height }
  }

  const pad = 2
  return {
    x: Math.max(0, minX - pad),
    y: Math.max(0, minY - pad),
    w: Math.min(width, maxX - minX + 1 + pad * 2),
    h: Math.min(height, maxY - minY + 1 + pad * 2),
  }
}

function extractFrame(source, index, total = 3) {
  const sliceW = source.width / total
  const sliceH = source.height
  const temp = document.createElement('canvas')
  temp.width = Math.max(1, Math.floor(sliceW))
  temp.height = Math.max(1, Math.floor(sliceH))
  const ctx = temp.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(
    source,
    index * sliceW,
    0,
    sliceW,
    sliceH,
    0,
    0,
    temp.width,
    temp.height,
  )

  const imageData = ctx.getImageData(0, 0, temp.width, temp.height)
  const { data } = imageData
  const bg = sampleBackgroundColor(data, temp.width, temp.height)
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]
    const a = data[i + 3]
    if (isBackground(r, g, b, a, bg)) {
      data[i + 3] = 0
      continue
    }
    const [nr, ng, nb, na] = whitenDressPixel(r, g, b, a)
    data[i] = nr
    data[i + 1] = ng
    data[i + 2] = nb
    data[i + 3] = na
  }
  ctx.putImageData(imageData, 0, 0)

  const bounds = contentBounds(ctx, temp.width, temp.height)
  const frame = document.createElement('canvas')
  frame.width = FRAME_SIZE
  frame.height = FRAME_SIZE
  const fctx = frame.getContext('2d')
  fctx.imageSmoothingEnabled = false

  const scale = Math.min(
    (FRAME_SIZE * 0.98) / bounds.w,
    (FRAME_SIZE * 0.98) / bounds.h,
  )
  const dw = bounds.w * scale
  const dh = bounds.h * scale
  const dx = (FRAME_SIZE - dw) / 2
  const dy = FRAME_SIZE - dh - FRAME_SIZE * 0.04

  fctx.drawImage(
    temp,
    bounds.x,
    bounds.y,
    bounds.w,
    bounds.h,
    dx,
    dy,
    dw,
    dh,
  )
  return frame
}

/** Fallback pixel-art si falla el sheet */
export function createFallbackFrames() {
  const poses = ['idle', 'front', 'back']
  return poses.map((pose) => drawFallbackPose(pose))
}

function drawFallbackPose(pose) {
  const c = document.createElement('canvas')
  c.width = FRAME_SIZE
  c.height = FRAME_SIZE
  const ctx = c.getContext('2d')
  ctx.imageSmoothingEnabled = false

  const px = (x, y, w, h, color) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }

  const hair = '#c4a06a'
  const hairDark = '#9a7848'
  const skin = '#f0c7a0'
  const blouse = '#ffffff'
  const blouseShade = '#e4e4ea'
  const skirt = '#1c1c22'
  const skirtShade = '#2e2e36'
  const boot = '#111114'

  // sombra
  px(34, 90, 28, 3, 'rgba(40,60,70,0.25)')

  if (pose === 'back') {
    px(30, 12, 36, 18, hair)
    px(26, 18, 44, 16, hair)
    px(34, 32, 28, 8, hairDark)
    px(36, 38, 24, 6, skin)
    px(28, 44, 40, 14, blouse)
    px(26, 50, 44, 8, blouseShade)
    px(26, 58, 44, 24, skirt)
    px(24, 68, 48, 14, skirtShade)
    px(34, 82, 12, 8, boot)
    px(50, 82, 12, 8, boot)
  } else {
    const legOffset = pose === 'front' ? 3 : 0
    px(30, 8, 36, 14, hair)
    px(26, 14, 44, 18, hair)
    px(34, 24, 28, 16, skin)
    px(40, 30, 4, 4, '#3a2a22')
    px(52, 30, 4, 4, '#3a2a22')
    px(42, 38, 12, 3, '#d09090')
    px(24, 18, 8, 14, hair)
    px(64, 18, 8, 14, hair)
    px(34, 40, 28, 6, skin)
    px(22, 48, 8, 12, skin)
    px(66, 48, 8, 12, skin)
    px(28, 46, 40, 12, blouse)
    px(30, 52, 36, 6, blouseShade)
    px(26, 58, 44, 24, skirt)
    px(28, 70, 40, 12, skirtShade)
    px(34 + legOffset, 82, 12, 8, boot)
    px(50 - legOffset, 82, 12, 8, boot)
  }

  return c
}

export async function loadCharacterFrames(sheetUrl) {
  try {
    const sheet = await loadImage(sheetUrl)
    const frames = [0, 1, 2].map((i) => extractFrame(sheet, i))
    // Si el recorte quedó vacío, usar fallback
    const sample = frames[0].getContext('2d').getImageData(0, 0, FRAME_SIZE, FRAME_SIZE).data
    const hasPixels = sample.some((v, i) => i % 4 === 3 && v > 20)
    return hasPixels ? frames : createFallbackFrames()
  } catch {
    return createFallbackFrames()
  }
}

export function drawCharacterFrame(canvas, frame) {
  const ctx = canvas.getContext('2d')
  ctx.imageSmoothingEnabled = false
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(frame, 0, 0, canvas.width, canvas.height)
}
