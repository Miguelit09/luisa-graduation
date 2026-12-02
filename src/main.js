import './style.css'
import { STATIONS, TOTAL_STATIONS } from './stations.js'
import { drawCharacterFrame, loadCharacterFrames } from './sprites.js'

const TILE_GAP = 120
const TILE_SIZE = 56
const PATH_PAD = 160
const WALK_MS = 700
const FRAME_MS = 140

const app = {
  station: 1,
  mode: 'intro', // intro | idle | walking
  frames: null,
  walkTimer: null,
  frameTimer: null,
  walkFrameToggle: false,
  music: null,
}

const els = {
  intro: document.getElementById('intro'),
  experience: document.getElementById('experience'),
  start: document.getElementById('btn-start'),
  up: document.getElementById('btn-up'),
  down: document.getElementById('btn-down'),
  world: document.getElementById('world'),
  path: document.getElementById('path'),
  character: document.getElementById('character'),
  characterCanvas: document.getElementById('character-canvas'),
  notePanel: document.getElementById('note-panel'),
  noteTitle: document.getElementById('note-title'),
  noteVerse: document.getElementById('note-verse'),
  noteBody: document.getElementById('note-body'),
  finale: document.getElementById('finale'),
  finalePhoto: document.getElementById('finale-photo'),
  finaleTitle: document.getElementById('finale-title'),
  indicator: document.getElementById('station-indicator'),
  viewport: document.querySelector('.viewport'),
}

function stationY(id) {
  // id 1 abajo, 11 arriba
  const indexFromTop = TOTAL_STATIONS - id
  return PATH_PAD + indexFromTop * TILE_GAP
}

function buildPath() {
  const height = PATH_PAD * 2 + (TOTAL_STATIONS - 1) * TILE_GAP + TILE_SIZE
  els.path.style.height = `${height}px`
  els.world.style.height = `${height}px`

  STATIONS.forEach((station) => {
    const tile = document.createElement('div')
    tile.className = 'tile'
    tile.dataset.id = String(station.id)
    tile.textContent = String(station.id)
    tile.style.top = `${stationY(station.id)}px`
    els.path.appendChild(tile)
  })
}

function setCharacterPose(pose) {
  if (!app.frames) return
  // pose: idle | front | back
  let frameIndex = 0
  if (pose === 'front') frameIndex = app.walkFrameToggle ? 1 : 0
  if (pose === 'back') frameIndex = 2
  drawCharacterFrame(els.characterCanvas, app.frames[frameIndex])
}

function placeCharacter(stationId, animate = false) {
  els.character.classList.toggle('is-walking', animate)
  els.character.style.top = `${stationY(stationId) + TILE_SIZE / 2}px`
}

function cameraTo(stationId) {
  const viewportH = els.viewport.clientHeight || window.innerHeight * 0.75
  const focusY = stationY(stationId) + TILE_SIZE / 2
  // 3 casillas adelante (arriba) y 2 atrás (abajo)
  const ahead = 3
  const behind = 2
  const focusFromTop = viewportH * (ahead / (ahead + behind))
  const offset = focusY - focusFromTop
  els.world.style.transform = `translate3d(0, ${-offset}px, 0)`
}

function updateTiles() {
  els.path.querySelectorAll('.tile').forEach((tile) => {
    tile.classList.toggle('is-current', Number(tile.dataset.id) === app.station)
  })
}

function sideForStation(id) {
  return id % 2 === 1 ? 'right' : 'left'
}

function hideNote() {
  els.notePanel.classList.remove('is-visible')
}

function showNote(stationId) {
  const data = STATIONS[stationId - 1]
  const isFinale = stationId === TOTAL_STATIONS

  els.noteTitle.textContent = data.title
  els.noteVerse.textContent = data.verse
  els.noteBody.textContent = data.note

  els.notePanel.classList.remove('is-visible', 'side-left', 'side-right', 'is-finale', 'is-hidden')

  if (isFinale) {
    els.notePanel.classList.add('is-finale')
    els.finale.classList.remove('is-hidden')
    els.finalePhoto.src = `${import.meta.env.BASE_URL}${data.photo}`
    els.finaleTitle.textContent = data.finaleTitle
  } else {
    els.finale.classList.add('is-hidden')
    els.notePanel.classList.add(
      sideForStation(stationId) === 'right' ? 'side-right' : 'side-left',
    )
  }

  // Reinicia la animación de entrada de forma síncrona
  void els.notePanel.offsetWidth
  els.notePanel.classList.add('is-visible')
}

function updateControls() {
  const busy = app.mode !== 'idle'
  els.up.disabled = busy || app.station >= TOTAL_STATIONS
  els.down.disabled = busy || app.station <= 1
  els.indicator.textContent = `${app.station} / ${TOTAL_STATIONS}`
}

function clearWalkTimers() {
  if (app.walkTimer) {
    clearTimeout(app.walkTimer)
    app.walkTimer = null
  }
  if (app.frameTimer) {
    clearInterval(app.frameTimer)
    app.frameTimer = null
  }
}

function goTo(nextId) {
  if (app.mode !== 'idle') return
  if (nextId < 1 || nextId > TOTAL_STATIONS || nextId === app.station) return

  const goingUp = nextId > app.station
  app.mode = 'walking'
  updateControls()
  hideNote()
  updateTiles()

  app.walkFrameToggle = false
  setCharacterPose(goingUp ? 'back' : 'front')

  app.frameTimer = setInterval(() => {
    app.walkFrameToggle = !app.walkFrameToggle
    setCharacterPose(goingUp ? 'back' : 'front')
  }, FRAME_MS)

  placeCharacter(nextId, true)
  cameraTo(nextId)

  app.walkTimer = setTimeout(() => {
    clearWalkTimers()
    app.station = nextId
    app.mode = 'idle'
    els.character.classList.remove('is-walking')
    setCharacterPose('idle')
    updateTiles()
    showNote(app.station)
    updateControls()
  }, WALK_MS)
}

function startMusic() {
  if (!app.music) return
  const play = app.music.play()
  if (play && typeof play.catch === 'function') play.catch(() => {})
}

function setupMusic() {
  const music = new Audio(`${import.meta.env.BASE_URL}assets/music.mp3`)
  music.loop = true
  music.preload = 'auto'
  music.volume = 0.45
  app.music = music

  // Intenta desde el inicio; si el navegador bloquea autoplay, el primer gesto lo enciende
  startMusic()

  const unlock = () => {
    startMusic()
    window.removeEventListener('pointerdown', unlock)
    window.removeEventListener('keydown', unlock)
  }
  window.addEventListener('pointerdown', unlock)
  window.addEventListener('keydown', unlock)

  document.addEventListener('visibilitychange', () => {
    if (!app.music) return
    if (document.hidden) app.music.pause()
    else startMusic()
  })
}

function enterExperience() {
  startMusic()
  els.intro.classList.add('is-hidden')
  els.intro.hidden = true
  els.experience.hidden = false
  els.experience.classList.remove('is-hidden')
  app.mode = 'idle'
  app.station = 1
  placeCharacter(1, false)
  cameraTo(1)
  setCharacterPose('idle')
  updateTiles()
  showNote(1)
  updateControls()
}

async function init() {
  document.documentElement.style.setProperty('--tile-gap', `${TILE_GAP}px`)
  document.documentElement.style.setProperty('--tile-size', `${TILE_SIZE}px`)

  buildPath()
  setupMusic()

  try {
    app.frames = await loadCharacterFrames(
      `${import.meta.env.BASE_URL}assets/character-sheet.jpg?v=blusa-falda`,
    )
    setCharacterPose('idle')
  } catch (err) {
    console.error(err)
  }

  els.start.addEventListener('click', enterExperience)
  els.up.addEventListener('click', () => goTo(app.station + 1))
  els.down.addEventListener('click', () => goTo(app.station - 1))

  window.addEventListener('resize', () => {
    if (app.mode === 'intro') return
    cameraTo(app.station)
  })
}

init()
