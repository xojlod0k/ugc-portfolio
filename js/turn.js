// Integrate a changing tangent along the sheet. Each strip starts at the
// projected edge of its neighbour, so the spine stays fixed as the tip bends.
const strips = 16
const samples = 36

function curl(width) {
  const tracks = Array.from({ length: strips }, () => [])
  for (let frame = 0; frame <= samples; frame++) {
    const time = frame / samples
    const progress = (1 - Math.cos(time * Math.PI)) / 2
    const bend = Math.sin(progress * Math.PI)
    let x = 0, z = 0
    for (let i = 0; i < strips; i++) {
      const position = (i + .5) / strips
      const angle = progress * 2.64 + (position - .5) * bend * 1.4
      tracks[i].push({
        transform: `translate3d(${x}px,0,${z}px) rotateY(${-angle}rad)`
      })
      x += Math.cos(angle) * width / strips
      z += Math.sin(angle) * width / strips
    }
  }
  return tracks
}

function overlay(parent, className) {
  const layer = document.createElement('div')
  layer.className = className
  layer.inert = true
  parent.append(layer)
  return layer
}

function settle(page, delay) {
  const ease = 'cubic-bezier(.18,.82,.2,1)'
  page.querySelectorAll('.collection .print').forEach((image, i) => {
    const rect = image.getBoundingClientRect()
    const sheet = page.getBoundingClientRect()
    const x = (sheet.left + sheet.width / 2 - rect.left - rect.width / 2) * .89
    const y = (sheet.top + sheet.height / 2 - rect.top - rect.height / 2) * .89
    image.animate([
      { translate: `${x}px ${y}px`, rotate: (i % 2 ? 22 : -18) + 'deg', scale: '.68', opacity: 0 },
      { opacity: 1, offset: .25 },
      { translate: '0 0', rotate: getComputedStyle(image).rotate, scale: '1', opacity: 1 }
    ], { duration: 675, delay: delay + i * 52, easing: ease, fill: 'backwards' })
  })
  page.querySelectorAll('.note, .address, .postcard').forEach(node => {
    node.animate([{ translate: '0 12%', opacity: 0 }, { translate: '0 0', opacity: 1 }],
      { duration: 570, delay, easing: ease, fill: 'backwards' })
  })
}

export async function turn(pages, incoming, backwards) {
  const outgoing = pages.firstElementChild
  const top = backwards ? incoming : outgoing
  const base = backwards ? outgoing : incoming
  const width = pages.getBoundingClientRect().width
  const options = { duration: 980, direction: backwards ? 'reverse' : 'normal', fill: 'both' }
  pages.inert = true
  pages.setAttribute('aria-hidden', 'true')
  pages.replaceChildren(base)
  const shadow = overlay(base, 'shadow')
  const roll = overlay(pages, 'turn')
  try {
    const shade = shadow.animate([
      { transform: 'translateX(100%)', opacity: 0 },
      { transform: 'translateX(86%)', opacity: .82, offset: .26 },
      { transform: 'translateX(3%)', opacity: 1, offset: .55 },
      { transform: 'translateX(-32%)', opacity: 0 }
    ], options)
    roll.animate([{ opacity: 1 }, { opacity: 1, offset: .61 }, { opacity: 0, offset: .91 }, { opacity: 0 }], options)
    curl(width).forEach((track, index) => {
      const part = overlay(roll, 'slice')
      part.style.width = (width / strips + 1.4) + 'px'
      const face = top.cloneNode(true)
      face.style.left = (-index * width / strips) + 'px'
      face.style.width = width + 'px'
      overlay(part, 'front').append(face)
      const back = overlay(part, 'back')
      back.style.backgroundPosition = (-index * width / strips) + 'px 0'
      part.animate(track, options)
      const gloss = overlay(face, 'gloss')
      gloss.animate([
        { transform: 'translateX(80%)', opacity: 0 },
        { transform: 'translateX(22%)', opacity: 1, offset: .23 },
        { transform: 'translateX(-63%)', opacity: .68, offset: .59 },
        { transform: 'translateX(-100%)', opacity: 0 }
      ], options)
    })
    if (!backwards) settle(incoming, 310)
    await shade.finished
  } finally {
    shadow.remove()
    pages.replaceChildren(incoming)
    pages.inert = false
    pages.removeAttribute('aria-hidden')
  }
}
