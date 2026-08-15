'use client'

import { useEffect, useRef } from 'react'
import * as d3 from 'd3'
import { useDashboard } from './DashboardContext'

interface Member {
  id: string
  hoten: string
  nam_sinh?: number
  nam_mat?: number
  gioi_tinh?: string
  avatar_url?: string
  father_id?: string
  mother_id?: string
  spouse_id?: string
}

interface Link {
  source: string
  target: string
}

export default function BubbleMapTree({ members, links }: { members: Member[]; links?: Link[] }) {
  const svgRef = useRef<SVGSVGElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const { setMemberModalId } = useDashboard()

  useEffect(() => {
    const svgEl = svgRef.current
    if (!svgEl || !members.length) return

    const svg = d3.select(svgEl)
    svg.selectAll('*').remove()
    svg.attr('viewBox', '0 0 1 1') // placeholder, recomputed on resize

    const g = svg.append('g')

    // Base layout size; scale the viewBox on resize below.
    const width = wrapRef.current?.clientWidth ?? 800
    const height = wrapRef.current?.clientHeight ?? 600

    const simulation = d3.forceSimulation(members as any)
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collide', d3.forceCollide(70))
      .force('link', d3.forceLink(links).id((d: any) => d.id).distance(120))
      .force('charge', d3.forceManyBody().strength(-150))

    const linkElements = g.append('g')
      .selectAll('line')
      .data(links || [])
      .join('line')
      .attr('stroke', '#ccc')
      .attr('stroke-width', 1.5)
      .attr('stroke-opacity', 0.6)

    const node = g.append('g')
      .selectAll('g')
      .data(members)
      .join('g')
      .style('cursor', 'grab')
      .call(d3.drag<any, any>()
        .on('start', (event, d) => {
          if (!event.active) simulation.alphaTarget(0.3).restart()
          d.fx = d.x; d.fy = d.y
        })
        .on('drag', (event, d) => { d.fx = event.x; d.fy = event.y })
        .on('end', (event, d) => {
          if (!event.active) simulation.alphaTarget(0)
          d.fx = null; d.fy = null
        }) as any)

    const isDeceased = (m: Member) => m.nam_mat && m.nam_mat > 0

    node.append('rect')
      .attr('x', -60).attr('y', -25)
      .attr('width', 120).attr('height', 50)
      .attr('rx', 12).attr('ry', 12)
      .attr('fill', d => {
        if (isDeceased(d)) return '#e0e0e0'
        return d.gioi_tinh === 'Nữ' ? '#fce4ec' : '#e3f2fd'
      })
      .attr('stroke', d => {
        if (isDeceased(d)) return '#bdbdbd'
        return d.gioi_tinh === 'Nữ' ? '#f06292' : '#42a5f5'
      })
      .attr('stroke-width', 2)

    node.append('text')
      .attr('text-anchor', 'middle')
      .attr('y', -5)
      .attr('font-size', '11px')
      .attr('font-weight', 'bold')
      .text(d => d.hoten?.length > 18 ? d.hoten.slice(0, 16) + '...' : d.hoten || '')

    node.append('text')
      .attr('text-anchor', 'middle')
      .attr('y', 10)
      .attr('font-size', '9px')
      .attr('fill', '#666')
      .text(d => {
        if (d.nam_sinh && d.nam_mat) return `${d.nam_sinh} - ${d.nam_mat}`
        if (d.nam_sinh) return `S. ${d.nam_sinh}`
        return ''
      })

    // Tap/click a node → open the member detail modal
    node
      .style('cursor', 'pointer')
      .on('click', (_event, d: any) => {
        if (d?.id) setMemberModalId(d.id)
      })

    // Zoom: default filter allows wheel, mouse-drag pan AND touch pinch.
    svg.call(d3.zoom<any, any>()
      .scaleExtent([0.3, 3])
      .on('zoom', (event) => { g.attr('transform', event.transform) }) as any)

    simulation.on('tick', () => {
      linkElements
        .attr('x1', (d: any) => d.source.x)
        .attr('y1', (d: any) => d.source.y)
        .attr('x2', (d: any) => d.target.x)
        .attr('y2', (d: any) => d.target.y)
      node.attr('transform', (d: any) => `translate(${d.x},${d.y})`)
    })

    // Keep the viewBox in sync with the actual container size (rotation, split view…)
    const observer = new ResizeObserver(() => {
      const w = wrapRef.current?.clientWidth ?? width
      const h = wrapRef.current?.clientHeight ?? height
      svg.attr('viewBox', `0 0 ${w} ${h}`)
      simulation.force('center', d3.forceCenter(w / 2, h / 2))
      simulation.alpha(0.3).restart()
    })
    observer.observe(wrapRef.current!)
    svg.attr('viewBox', `0 0 ${width} ${height}`)

    return () => {
      observer.disconnect()
      simulation.stop()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [members, links])

  return (
    <div ref={wrapRef} className="w-full h-full min-h-[360px] bg-stone-50 dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 overflow-hidden">
      <svg ref={svgRef} width="100%" height="100%" className="block" />
    </div>
  )
}
