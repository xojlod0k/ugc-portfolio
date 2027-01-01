import { turn } from './turn.js'

const pages = document.querySelector('#pages')
const binding = document.querySelector('.binding')
const contents = document.querySelector('#contents')
const toc = document.querySelector('#toc')
const prev = document.querySelector('#prev')
const next = document.querySelector('#next')
const section = document.querySelector('#section')
const counter = document.querySelector('output')
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const viewer = document.querySelector('#viewer')
const media = document.querySelector('.media')
const number = value => String(value).padStart(2, '0')

function element(tag, className, text) {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text) node.textContent = text
  return node
}

function cover() {
  const page = element('article', 'sheet dark cover')
  page.innerHTML = `
    <div class="corners label"><span>UGC-креаторка<br>Фото та відео</span><span>Контент<br>для брендів</span></div>
    <h1 class="script signature" lang="en"><span>UGC</span> <span>Portfolio</span></h1>
    <i class="star"></i><i class="star"></i><i class="star"></i>`
  return page
}

const photoPath = /^(media|uploads)\/[\w-]+\.(jpe?g|png|webp)$/i
const videoPath = /^(media|uploads)\/[\w-]+\.mp4$/i

function photo(src, description) {
  const image = element('img')
  image.alt = description
  image.draggable = false
  image.onerror = () => image.replaceWith(element('span', 'missing', 'Фото недоступне'))
  if (photoPath.test(src)) image.src = './' + src
  else queueMicrotask(image.onerror)
  return image
}

function profile({ name, bio, portrait, showcase = [] }) {
  const page = element('article', 'sheet paper profile')
  page.innerHTML = `
    <header>
      <h1 class="script">Я і те, що я створюю</h1>
      <p class="label"></p>
    </header>
    <figure class="portrait"><i class="clip"></i></figure>
    <div class="strip"></div>
    <div class="note"><i class="star"></i><p></p></div>`
  page.querySelector('.label').textContent = name || 'UGC-креаторка'
  page.querySelector('.portrait').prepend(photo(portrait || 'media/portrait.webp', portrait ? 'Портрет' : 'Демопортрет'))
  if (!portrait) page.querySelector('.portrait').append(element('figcaption', '', 'Демо'))
  page.querySelector('.note p').textContent = bio || 'Погортай альбом, щоб побачити добірку фото та відео.'
  if (bio?.length > 120) page.classList.add('long')
  for (const item of showcase.slice(0, 4)) page.querySelector('.strip').append(preview(item))
  if (!showcase.length) page.classList.add('minimal')
  return page
}

// Render one still so that the page-turn animation can clone it without loading 16 videos.
const stills = new WeakMap()
function videoStill(work) {
  const image = element('img')
  image.alt = work.title
  image.draggable = false
  if (stills.has(work)) {
    image.src = stills.get(work)
    return image
  }
  const clip = element('video')
  clip.muted = true
  clip.playsInline = true
  clip.preload = 'metadata'
  let settled = false
  const cleanup = () => {
    clip.onerror = null
    clip.onloadedmetadata = null
    clip.onloadeddata = null
    clip.onseeked = null
    clip.onended = null
    if (clip.hasAttribute('src')) {
      clip.removeAttribute('src')
      clip.load()
    }
  }
  const fail = () => {
    if (settled) return
    settled = true
    cleanup()
    image.replaceWith(element('span', 'missing', 'Відео недоступне'))
  }
  const capture = () => {
    if (settled) return
    try {
      if (!clip.videoWidth || !clip.videoHeight) return fail()
      const canvas = element('canvas')
      const scale = Math.min(1, 640 / Math.max(clip.videoWidth, clip.videoHeight))
      const width = Math.round(clip.videoWidth * scale)
      const height = Math.round(clip.videoHeight * scale)
      if (!width || !height) return fail()
      canvas.width = width
      canvas.height = height
      const context = canvas.getContext('2d')
      if (!context) return fail()
      context.drawImage(clip, 0, 0, width, height)
      const still = canvas.toDataURL('image/jpeg', 0.85)
      if (!still.startsWith('data:image/')) return fail()
      settled = true
      cleanup()
      image.src = still
      stills.set(work, still)
    } catch {
      fail()
    }
  }
  clip.onerror = fail
  clip.onseeked = capture
  clip.onended = () => {
    if (clip.readyState >= 2) capture()
    else fail()
  }
  clip.onloadedmetadata = () => {
    if (!clip.videoWidth || !clip.videoHeight) return fail()
    if (Number.isFinite(clip.duration) && clip.duration > 0) {
      const target = Math.min(0.1, clip.duration / 2)
      if (target > 0 && target !== clip.currentTime) {
        try {
          clip.currentTime = target
          return
        } catch {
          // Fall through to capturing the first available frame.
        }
      }
    }
    if (clip.readyState >= 2) capture()
    else {
      clip.onloadeddata = capture
      clip.preload = 'auto'
    }
  }
  if (videoPath.test(work.src)) clip.src = './' + work.src
  else queueMicrotask(fail)
  return image
}

function preview(work) {
  const title = work.title || ''
  const frame = element('button', 'print')
  frame.setAttribute('aria-label', title)
  frame.setAttribute('aria-haspopup', 'dialog')
  frame.onclick = () => display(work, frame)
  const video = work.type === 'video'
  frame.append(video && !work.poster ? videoStill(work) : photo(video ? work.poster : work.src, title))
  if (work.demo) frame.append(element('span', 'demo', 'Демо'))
  if (video) frame.append(element('span', 'play'))
  return frame
}

function display(work, source) {
  const preview = source.querySelector('img')
  const video = work.type === 'video'
  const ratio = video ? 9 / 16 : preview?.naturalWidth / preview?.naturalHeight
  viewer.style.setProperty('--ratio', Number.isFinite(ratio) && ratio > 0 ? ratio : 2 / 3)
  const content = video ? element('video') : photo(work.src, work.title)
  if (video) {
    content.controls = true
    content.playsInline = true
    content.onloadedmetadata = () => {
      if (media.contains(content) && content.videoHeight) viewer.style.setProperty('--ratio', content.videoWidth / content.videoHeight)
    }
    content.onerror = () => content.replaceWith(element('p', 'missing', 'Відео недоступне'))
    if (photoPath.test(work.poster)) content.poster = './' + work.poster
    if (videoPath.test(work.src)) content.src = './' + work.src
    else queueMicrotask(content.onerror)
  }
  media.replaceChildren(content)
  document.querySelector('#caption').textContent = (work.demo ? 'Демо · ' : '') + (work.title || '')
  const subcaption = document.querySelector('#subcaption')
  subcaption.textContent = work.subtitle || ''
  subcaption.hidden = !work.subtitle
  viewer.showModal()
  if (video && content.src) {
    content.play().catch(error => {
      if (!['NotAllowedError', 'AbortError'].includes(error.name)) content.onerror()
    })
  }
  if (!reducedMotion.matches) {
    const from = source.getBoundingClientRect()
    const to = viewer.getBoundingClientRect()
    const dx = from.left - to.left + (from.width - to.width) / 2
    const dy = from.top - to.top + (from.height - to.height) / 2
    viewer.animate([
      { transform: `translate(${dx}px,${dy}px) scale(${from.width / to.width},${from.height / to.height}) rotate(-4deg)` },
      { transform: 'none' }
    ], { duration: 490, easing: 'cubic-bezier(.19,.8,.2,1)' })
  }
}

const pause = () => media.querySelector('video')?.pause()
viewer.addEventListener('cancel', pause)
viewer.addEventListener('submit', pause)
viewer.addEventListener('close', () => {
  if (viewer.open) return
  pause()
  media.replaceChildren()
})
for (const dialog of [viewer, toc]) {
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return
    const rect = dialog.getBoundingClientRect()
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close()
  })
}

function contacts({ name, email, instagram }) {
  const page = element('article', 'sheet paper contacts')
  page.innerHTML = `
    <div class="swatch dark"></div>
    <div class="postcard"><i class="clip"></i><i class="star"></i></div>
    <div class="address">
      <p class="label">Для співпраці</p>
      <h1 class="script">Контакти</h1>
      <i class="star"></i>
      <div class="contact-links"></div>
    </div>`
  page.querySelector('.postcard').append(element('p', 'script', 'Дякую!'))
  const address = page.querySelector('.address')
  if (name) address.querySelector('.label').textContent = name
  const links = address.querySelector('.contact-links')
  if (typeof instagram === 'string' && /^@?[a-z0-9_](?:[a-z0-9._]{0,28}[a-z0-9_])?$/i.test(instagram)) {
    const handle = instagram.replace(/^@/, '')
    const link = element('a', '', '@' + handle)
    link.href = 'https://www.instagram.com/' + handle + '/'
    links.append(link)
  }
  if (/^[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(email)) {
    const link = element('a', '', email)
    link.href = 'mailto:' + email
    links.append(link)
  }
  if (!links.childElementCount) links.append(element('p', 'pending', 'Адреса для зв’язку з’явиться згодом'))
  return page
}

function gallery(works) {
  const page = element('article', 'sheet paper gallery')
  if (!works.length) {
    page.classList.add('empty')
    page.append(element('h1', 'script', 'Галерея'), element('p', '', 'Тут з’являться нові роботи'), element('i', 'star'))
    return page
  }
  page.innerHTML = '<header><h1 class="script">Галерея</h1><i class="star"></i><p class="label">Фото та відео<br>UGC Portfolio</p></header><div class="collection"></div>'
  for (const work of works) {
    const card = preview(work)
    const meta = element('span', 'meta')
    meta.append(element('span', 'title', work.title))
    if (work.subtitle) {
      card.classList.add('has-sub')
      meta.append(element('span', 'subtitle', work.subtitle))
    }
    card.append(meta)
    page.querySelector('.collection').append(card)
  }
  return page
}

function setup(data) {
  binding.innerHTML = '<svg viewBox="0 0 64 36"><use href="#wire"/></svg>'.repeat(17)
  const chapters = [
    ['Обкладинка', cover],
    ['Я і те, що я створюю', profile]
  ]
  const capacity = 4
  for (let offset = 0; offset < Math.max(1, data.works.length); offset += capacity) {
    const part = offset / capacity + 1
    const label = data.works.length > capacity ? 'Галерея ' + part : 'Галерея'
    chapters.push([label, () => gallery(data.works.slice(offset, offset + capacity))])
  }
  chapters.push(['Контакти', contacts])
  const buttons = chapters.map(([label], index) => {
    const item = element('button', '', label)
    item.dataset.number = number(index + 1)
    item.setAttribute('aria-label', label)
    item.onclick = () => {
      toc.close()
      go(index)
    }
    document.querySelector('.chapters').append(item)
    return item
  })
  let current = -1
  let turning = false

  async function go(index) {
    if (turning || index < 0 || index >= chapters.length || index === current) return
    const [label, render] = chapters[index]
    const incoming = render(data)
    const focus = document.activeElement
    if (current >= 0 && !reducedMotion.matches) {
      turning = true
      contents.disabled = true
      try {
        await turn(pages, incoming, index < current)
      } finally {
        turning = false
        contents.disabled = false
      }
    } else pages.replaceChildren(incoming)
    buttons[current]?.removeAttribute('aria-current')
    current = index
    buttons[index].setAttribute('aria-current', 'page')
    section.textContent = label
    counter.replaceChildren(number(index + 1), element('span', '', ' / ' + number(chapters.length)))
    prev.disabled = index === 0
    next.disabled = index === chapters.length - 1
    if (focus === contents) contents.focus({ preventScroll: true })
    else if (focus === prev && prev.disabled) next.focus({ preventScroll: true })
    else if (focus === next && next.disabled) prev.focus({ preventScroll: true })
  }
  contents.onclick = () => toc.showModal()
  prev.onclick = () => go(current - 1)
  next.onclick = () => go(current + 1)
  let lastWheel = -Infinity
  let distance = 0
  let consumed = false
  document.addEventListener('wheel', event => {
    if (event.ctrlKey || document.querySelector('dialog[open]')) return
    const note = event.target.closest('.note p')
    if (note && note.scrollHeight > note.clientHeight) return
    if (event.timeStamp - lastWheel > 180) {
      distance = 0
      consumed = false
    }
    lastWheel = event.timeStamp
    if (consumed || turning) return
    distance += (Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY) * (event.deltaMode ? 20 : 1)
    if (Math.abs(distance) > 38) {
      consumed = true
      go(current + Math.sign(distance))
    }
  }, { passive: true })
  let start
  pages.addEventListener('pointerdown', event => {
    if (event.isPrimary && event.button === 0 && !turning) start = event
  })
  document.addEventListener('pointercancel', () => { start = null })
  document.addEventListener('pointerup', event => {
    if (!start || event.pointerId !== start.pointerId) return
    const dx = event.clientX - start.clientX
    const dy = event.clientY - start.clientY
    start = null
    if (Math.abs(dx) > Math.max(38, 1.3 * Math.abs(dy))) {
      go(current - Math.sign(dx))
    }
  })
  document.addEventListener('keydown', event => {
    if (document.querySelector('dialog[open]') || event.altKey || event.ctrlKey || event.metaKey || event.repeat) return
    const target = { ArrowRight: current + 1, ArrowLeft: current - 1, Home: 0, End: chapters.length - 1 }[event.key]
    if (Number.isInteger(target)) {
      event.preventDefault()
      go(target)
    }
  })
  go(0)
}

async function load() {
  try {
    const response = await fetch('./content.json', { cache: 'no-store' })
    if (!response.ok) throw new Error(response.status)
    const album = await response.json()
    album.showcase ??= []
    album.works ??= []
    setup(album)
  } catch (error) {
    console.error(error)
    document.querySelector('main').textContent = 'Не вдалося завантажити альбом. Оновіть сторінку.'
  }
}
load()
