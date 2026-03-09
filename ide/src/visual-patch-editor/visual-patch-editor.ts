import {Patch} from '../domain/code/patch'
import {ModuleInstance} from '../domain/code/module-instance'
import {Port} from '../domain/code/port'


export class VisualPatchEditor {

  private readonly host: HTMLElement
  private isInitialized = false
  private stage!: HTMLElement
  private svg!: SVGSVGElement
  private pathsGroup!: SVGGElement

  private moduleInstances: ModuleInstanceElement[] = []
  private connections: ConnectionElement[] = []

  public constructor(host: HTMLElement) {
    this.host = host;
    this.initializeStage(host)
    this.isInitialized = true
  }

  public loadPatch(patch: Patch) {

    if (!this.isInitialized)
      throw new Error('Editor has been destroyed')

    this.resetDom()
    this.drawNodesAndConnections(patch)
  }

  public destroy() {
    this.resetDom()
    window.removeEventListener('resize', () => this.resizeSVG())
    this.host.innerHTML = ''
    this.isInitialized = false
  }

  private initializeStage(host: HTMLElement) {

    this.stage = document.createElement('div')
    this.stage.classList.add('stage')
    host.appendChild(this.stage)

    this.setupSVG()
    window.addEventListener('resize', () => this.resizeSVG())
    this.resizeSVG()
  }

  private setupSVG() {
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    this.svg.classList.add('svg-conns')
    this.pathsGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g')
    this.pathsGroup.setAttribute('id', 'paths')
    this.svg.appendChild(this.pathsGroup)
    this.stage.appendChild(this.svg)

    const defs = document.createElementNS('http://www.w3.org/2000/svg','defs')

    const filter = document.createElementNS('http://www.w3.org/2000/svg','filter')
    filter.setAttribute('id','glow')

    const blur = document.createElementNS('http://www.w3.org/2000/svg','feGaussianBlur')
    blur.setAttribute('stdDeviation','1')
    blur.setAttribute('result','coloredBlur')

    filter.appendChild(blur)
    defs.appendChild(filter)

    this.svg.appendChild(defs)
  }

  private resizeSVG() {
    const r = this.stage.getBoundingClientRect()
    this.svg.setAttribute('width', String(r.width))
    this.svg.setAttribute('height', String(r.height))
  }

  private resetDom() {
    this.moduleInstances.forEach(n => n.el.remove())
    this.moduleInstances = []
    this.connections.forEach(c => c.pathEl.remove())
    this.connections = []
  }

  private drawNodesAndConnections(patch: Patch) {
    // create nodes
    patch.moduleInstances.forEach((m, index) => {
      // position simple grid for now
      const x = 100 + (index * 220)
      const y = 100
      this.createNode(x, y, m)
    })

    // create connections after ports exist
    patch.connections.forEach(c => {
      this.createConnection(c.sourceModuleId, c.sourcePortId, c.targetModuleId, c.targetPortId)
    })

    // render lines after layout
    setTimeout(() => this.renderConnections(), 50)
  }

  private createNode(x: number, y: number, moduleInstance: ModuleInstance) {
    const el = document.createElement('div')
    el.className = 'node'
    if (moduleInstance.module.inputPorts.length === 0 || moduleInstance.module.outputPorts.length === 0)
      el.classList.add('only-ports-on-one-side')
    el.dataset['id'] = moduleInstance.id
    el.style.left = x + 'px'
    el.style.top  = y + 'px'

    el.innerHTML = `
      <div class='title'>${moduleInstance.module.name}</div>
      <div class='ports'>
        <div class='port-list inports'>
          ${moduleInstance.module.inputPorts.map((p) => {
            const isConnectedClass = this.isConnected(moduleInstance, p) ? ' connected' : ''
            return `
              <div class='port-wrapper left'>
                <span class='port${isConnectedClass}' data-port-id='${p.id}' data-side='left'></span>
                <span class='port-label left'>${p.id}</span>
              </div>`
          }).join('')}
        </div>
        <div class='content'></div>
        <div class='port-list outports'>
          ${moduleInstance.module.outputPorts.map((p) => {
      const isConnectedClass = this.isConnected(moduleInstance, p) ? ' connected' : ''
      return `
              <div class='port-wrapper right'>
                <span class='port-label right'>${p.id}</span>
                <span class='port${isConnectedClass}' data-port-id='${p.id}' data-side='right'></span>
              </div>`
          }).join('')}
        </div>
      </div>
    `

    this.stage.appendChild(el)
    this.makeDraggable(el)

    // port listeners
    el.querySelectorAll('.port').forEach(p => {
      p.addEventListener('pointerdown', ev => this.onPortPointerDown(ev as PointerEvent, p as HTMLElement))
    })

    this.moduleInstances.push({ id: moduleInstance.id, el })
  }

  private createConnection(fromNode: string, fromPort: string, toNode: string, toPort: string) {
    const pathEl = document.createElementNS('http://www.w3.org/2000/svg','path')
    pathEl.setAttribute('stroke', '#4cc3ff')
    pathEl.setAttribute('stroke-width','1')
    pathEl.setAttribute('filter','url(#glow)')

    pathEl.setAttribute('fill','none')
    pathEl.setAttribute('pointer-events', 'stroke')
    this.pathsGroup.appendChild(pathEl)

    this.connections.push({
      from: { moduleInstanceId: fromNode, portId: fromPort },
      to:   { moduleInstanceId: toNode,   portId: toPort },
      pathEl
    })

    pathEl.addEventListener('pointerdown', ev => {
      ev.stopPropagation()
      pathEl.remove()
      this.connections = this.connections.filter(c => c.pathEl != pathEl)
    })
  }

  private renderConnections() {
    this.connections.forEach(c => {
      const from = this.findPort(c.from.moduleInstanceId, c.from.portId)
      const to   = this.findPort(c.to.moduleInstanceId,   c.to.portId)
      if(from && to) this.drawBezier(c.pathEl, from, to)
    })
  }

  private findPort(nodeId: string, portId: string): {x:number,y:number}|null {

    const node = this.moduleInstances.find(n=>n.id===nodeId)?.el
    if(!node) return null
    const p = node.querySelector(`[data-port-id='${portId}']`) as HTMLElement
    if(!p) return null
    const stageR = this.stage.getBoundingClientRect()
    const r = p.getBoundingClientRect()
    return { x: r.left - stageR.left + r.width/2, y: r.top - stageR.top + r.height/2 }
  }

  private drawBezier(pathEl: SVGPathElement, p1:{x:number,y:number}, p2:{x:number,y:number}) {
    const dx = Math.abs(p2.x - p1.x)
    const curve = Math.max(60, dx * 0.6)
    const c1x = p1.x + curve
    const c2x = p2.x - curve
    pathEl.setAttribute('d', `M ${p1.x} ${p1.y} C ${c1x} ${p1.y} ${c2x} ${p2.y} ${p2.x} ${p2.y}`)
  }

  private makeDraggable(el: HTMLElement) {
    el.addEventListener('pointerdown', e => {
      if((e.target as HTMLElement).classList.contains('port')) return
      el.setPointerCapture(e.pointerId)
      const rect = el.getBoundingClientRect()
      const stageR = this.stage.getBoundingClientRect()
      const start = {x:e.clientX,y:e.clientY, ox:rect.left-stageR.left, oy:rect.top-stageR.top}
      const move = (ev:PointerEvent)=>{
        el.style.left = (start.ox + ev.clientX - start.x) + 'px'
        el.style.top  = (start.oy + ev.clientY - start.y) + 'px'
        this.renderConnections()
      }
      const up = (ev:PointerEvent) => {
        el.releasePointerCapture(ev.pointerId)
        window.removeEventListener('pointermove', move)
        window.removeEventListener('pointerup', up)
      }
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', up)
    })
  }

  private tempConnectionStart: { moduleInstanceId: string, portId: string, side: 'left'|'right' } | null = null

  private onPortPointerDown(ev: PointerEvent, port: HTMLElement) {

    ev.stopPropagation()

    const nodeEl = port.closest('.node') as HTMLElement
    const nodeId = nodeEl.dataset['id']!
    const portId = port.dataset['portId']!
    const side = port.dataset['side'] as 'left' | 'right'

    // if no start yet → start dragging from this port
    if (!this.tempConnectionStart) {
      this.tempConnectionStart = { moduleInstanceId: nodeId, portId, side }
      // Temporary connection preview line
      const pathEl = document.createElementNS('http://www.w3.org/2000/svg', 'path')
      pathEl.setAttribute('stroke', 'rgba(255,255,255,0.4)')
      pathEl.setAttribute('stroke-width', '2')
      pathEl.setAttribute('fill', 'none')
      this.pathsGroup.appendChild(pathEl)

      const move = (e: PointerEvent) => {
        const start = this.findPort(nodeId, portId)!
        const end = { x: e.clientX - this.stage.getBoundingClientRect().left, y: e.clientY - this.stage.getBoundingClientRect().top }

        if (end.x >= start.x) {
          this.drawBezier(pathEl, start, end)
        } else {
          this.drawBezier(pathEl, end, start)
        }
      }

      const up = (e: PointerEvent) => {
        window.removeEventListener('pointermove', move)
        window.removeEventListener('pointerup', up)
        pathEl.remove()
        this.finishConnection(e.target as HTMLElement)
      }

      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', up)
      return
    }
  }

  private finishConnection(targetPortEl: HTMLElement) {

    if (!this.tempConnectionStart) return

    const startPort = this.tempConnectionStart
    this.tempConnectionStart = null

    const nodeEl = targetPortEl.closest('.node') as HTMLElement

    // Mouse up 'in the air'
    if (!nodeEl) return

    const droppedAtModuleInstanceId = nodeEl.dataset['id']!
    const droppedAtPortId = targetPortEl.dataset['portId']!
    const droppedAtSide = targetPortEl.dataset['side'] as 'left'|'right'

    // Must connect left ↔ right
    if (startPort.side === droppedAtSide) return

    // No self-connection
    if (startPort.moduleInstanceId === droppedAtModuleInstanceId) return

    const from = startPort.side === 'right' ? startPort : { moduleInstanceId: droppedAtModuleInstanceId, portId: droppedAtPortId }
    const to   = startPort.side === 'left'  ? startPort : { moduleInstanceId: droppedAtModuleInstanceId, portId: droppedAtPortId }

    // Input ports can only have one connection. Remove an existing one.
    this.connections = this.connections.filter(connection => {
      const mustBeRemoved = connection.to.moduleInstanceId === to.moduleInstanceId && connection.to.portId === to.portId
      if (mustBeRemoved) {
        connection.pathEl.remove()
      }
      return !mustBeRemoved
    })

    // Create new connection
    this.createConnection(from.moduleInstanceId, from.portId, to.moduleInstanceId, to.portId)
    this.renderConnections()
  }

  private isConnected(moduleInstance: ModuleInstance, port: Port) {
    return this.connections.some(connection => connection.to.moduleInstanceId === moduleInstance.id && connection.to.portId === port.id)
      || this.connections.some(connection => connection.from.moduleInstanceId === moduleInstance.id && connection.from.portId === port.id)
  }
}


interface ModuleInstanceElement {
  id: string,
  el: HTMLElement
}

interface ConnectionElement {
  from: ModuleInstancePort,
  to: ModuleInstancePort,
  pathEl: SVGPathElement
}

interface ModuleInstancePort {
  moduleInstanceId: string,
  portId: string
}
