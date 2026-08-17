import { useState, useEffect, useRef, useCallback, useMemo } from 'react'

const API_BASE = 'http://localhost:8000'

const NODE_COLORS = {
  symptom: { bg: '#fef3c7', border: '#f59e0b', text: '#92400e' },
  diagnosis: { bg: '#dbeafe', border: '#3b82f6', text: '#1e40af' },
  medication: { bg: '#dcfce7', border: '#22c55e', text: '#166534' },
}

const EDGE_COLORS = {
  suggests: '#f59e0b',
  treated_by: '#22c55e',
  contraindicated_if: '#ef4444',
  requires_workup: '#8b5cf6',
}

export default function ProtocolGraph({ isOpen, onClose }) {
  const [ontology, setOntology] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [selectedNode, setSelectedNode] = useState(null)
  const [filter, setFilter] = useState({ symptoms: true, diagnoses: true, medications: true })
  const [searchTerm, setSearchTerm] = useState('')
  const [layout, setLayout] = useState({ nodes: {}, scale: 1, offset: { x: 0, y: 0 } })
  const svgRef = useRef(null)
  const isDragging = useRef(false)
  const dragStart = useRef({ x: 0, y: 0 })
  const dragNode = useRef(null)

  useEffect(() => {
    if (!isOpen) return
    fetchOntology()
  }, [isOpen])

  const fetchOntology = async () => {
    setLoading(true)
    setError(null)
    try {
      const resp = await fetch(`${API_BASE}/api/protocol`)
      if (!resp.ok) throw new Error('Failed to load protocol')
      const data = await resp.json()
      setOntology(data)
      initializeLayout(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const initializeLayout = (data) => {
    const nodes = {}
    const typeGroups = { symptom: [], diagnosis: [], medication: [] }

    data.nodes.forEach((n) => {
      if (typeGroups[n.type]) typeGroups[n.type].push(n.id)
    })

    const width = 1200
    const yPositions = { symptom: 100, diagnosis: 300, medication: 500 }

    Object.entries(typeGroups).forEach(([type, ids]) => {
      const spacing = width / (ids.length + 1)
      ids.forEach((id, i) => {
        nodes[id] = {
          x: spacing * (i + 1) + (Math.random() - 0.5) * 40,
          y: yPositions[type] + (Math.random() - 0.5) * 60,
        }
      })
    })

    setLayout({ nodes, scale: 1, offset: { x: 0, y: 0 } })
  }

  const reload = async () => {
    try {
      await fetch(`${API_BASE}/api/protocol/reload`, { method: 'POST' })
      fetchOntology()
    } catch (err) {
      setError('Failed to reload protocol')
    }
  }

  const filteredNodes = useMemo(() => {
    if (!ontology) return []
    return ontology.nodes.filter((n) => {
      if (n.type === 'symptom' && !filter.symptoms) return false
      if (n.type === 'diagnosis' && !filter.diagnoses) return false
      if (n.type === 'medication' && !filter.medications) return false
      if (searchTerm && !n.name.toLowerCase().includes(searchTerm.toLowerCase())) return false
      return true
    })
  }, [ontology, filter, searchTerm])

  const filteredNodeIds = useMemo(() => new Set(filteredNodes.map((n) => n.id)), [filteredNodes])

  const filteredEdges = useMemo(() => {
    if (!ontology) return []
    return ontology.edges.filter((e) => filteredNodeIds.has(e.source) && filteredNodeIds.has(e.target))
  }, [ontology, filteredNodeIds])

  const getNodeById = (id) => ontology?.nodes.find((n) => n.id === id)

  const handleMouseDown = (e, nodeId) => {
    if (nodeId) {
      dragNode.current = nodeId
      setSelectedNode(nodeId)
    } else {
      isDragging.current = true
    }
    dragStart.current = { x: e.clientX, y: e.clientY }
    e.preventDefault()
  }

  const handleMouseMove = useCallback((e) => {
    if (dragNode.current) {
      const dx = (e.clientX - dragStart.current.x) / layout.scale
      const dy = (e.clientY - dragStart.current.y) / layout.scale
      setLayout((prev) => ({
        ...prev,
        nodes: {
          ...prev.nodes,
          [dragNode.current]: {
            x: prev.nodes[dragNode.current].x + dx,
            y: prev.nodes[dragNode.current].y + dy,
          },
        },
      }))
      dragStart.current = { x: e.clientX, y: e.clientY }
    } else if (isDragging.current) {
      const dx = e.clientX - dragStart.current.x
      const dy = e.clientY - dragStart.current.y
      setLayout((prev) => ({
        ...prev,
        offset: { x: prev.offset.x + dx, y: prev.offset.y + dy },
      }))
      dragStart.current = { x: e.clientX, y: e.clientY }
    }
  }, [layout.scale])

  const handleMouseUp = () => {
    isDragging.current = false
    dragNode.current = null
  }

  const handleWheel = (e) => {
    const delta = e.deltaY > 0 ? 0.9 : 1.1
    setLayout((prev) => ({
      ...prev,
      scale: Math.max(0.3, Math.min(3, prev.scale * delta)),
    }))
    e.preventDefault()
  }

  const selectedNodeData = selectedNode ? getNodeById(selectedNode) : null
  const connectedEdges = selectedNode
    ? ontology?.edges.filter((e) => e.source === selectedNode || e.target === selectedNode) || []
    : []

  if (!isOpen) return null

  return (
    <div className="graph-modal">
      <div className="graph-backdrop" onClick={onClose} />
      <div className="graph-container">
        <div className="graph-header">
          <div>
            <h2>Protocol Graph</h2>
            <p>{ontology ? `${ontology.nodes.length} nodes · ${ontology.edges.length} edges · v${ontology.version}` : 'Loading...'}</p>
          </div>
          <div className="graph-actions">
            <button className="btn btn-outline btn-sm" onClick={reload}>Reload Protocol</button>
            <button className="btn-close" onClick={onClose}>✕</button>
          </div>
        </div>

        <div className="graph-toolbar">
          <div className="graph-filters">
            <label>
              <input type="checkbox" checked={filter.symptoms} onChange={(e) => setFilter((f) => ({ ...f, symptoms: e.target.checked }))} />
              <span className="chip-legend" style={{ background: NODE_COLORS.symptom.bg, borderColor: NODE_COLORS.symptom.border }}>Symptoms</span>
            </label>
            <label>
              <input type="checkbox" checked={filter.diagnoses} onChange={(e) => setFilter((f) => ({ ...f, diagnoses: e.target.checked }))} />
              <span className="chip-legend" style={{ background: NODE_COLORS.diagnosis.bg, borderColor: NODE_COLORS.diagnosis.border }}>Diagnoses</span>
            </label>
            <label>
              <input type="checkbox" checked={filter.medications} onChange={(e) => setFilter((f) => ({ ...f, medications: e.target.checked }))} />
              <span className="chip-legend" style={{ background: NODE_COLORS.medication.bg, borderColor: NODE_COLORS.medication.border }}>Medications</span>
            </label>
          </div>
          <input
            type="text"
            className="graph-search"
            placeholder="Search nodes..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="graph-body">
          {loading && <div className="graph-loading">Loading protocol...</div>}
          {error && <div className="graph-error">{error}</div>}

          {ontology && !loading && (
            <svg
              ref={svgRef}
              className="graph-svg"
              onMouseDown={(e) => handleMouseDown(e, null)}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              onWheel={handleWheel}
            >
              <g transform={`translate(${layout.offset.x}, ${layout.offset.y}) scale(${layout.scale})`}>
                {/* Edges */}
                {filteredEdges.map((edge, i) => {
                  const src = layout.nodes[edge.source]
                  const tgt = layout.nodes[edge.target]
                  if (!src || !tgt) return null

                  const dx = tgt.x - src.x
                  const dy = tgt.y - src.y
                  const len = Math.sqrt(dx * dx + dy * dy)
                  const nx = dx / len
                  const ny = dy / len

                  const x1 = src.x + nx * 50
                  const y1 = src.y + ny * 20
                  const x2 = tgt.x - nx * 50
                  const y2 = tgt.y - ny * 20

                  const isHighlighted = selectedNode === edge.source || selectedNode === edge.target

                  return (
                    <g key={`edge-${i}`} className={`graph-edge ${isHighlighted ? 'highlighted' : ''}`}>
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={EDGE_COLORS[edge.relation] || '#94a3b8'}
                        strokeWidth={isHighlighted ? 3 : 1.5}
                        strokeOpacity={isHighlighted ? 1 : 0.5}
                        markerEnd="url(#arrow)"
                      />
                      {isHighlighted && (
                        <text
                          x={(x1 + x2) / 2}
                          y={(y1 + y2) / 2 - 5}
                          fontSize="10"
                          fill={EDGE_COLORS[edge.relation] || '#64748b'}
                          textAnchor="middle"
                        >
                          {edge.relation.replace('_', ' ')}
                        </text>
                      )}
                    </g>
                  )
                })}

                {/* Nodes */}
                {filteredNodes.map((node) => {
                  const pos = layout.nodes[node.id]
                  if (!pos) return null
                  const colors = NODE_COLORS[node.type] || NODE_COLORS.symptom
                  const isSelected = selectedNode === node.id

                  return (
                    <g
                      key={node.id}
                      className={`graph-node ${isSelected ? 'selected' : ''}`}
                      transform={`translate(${pos.x}, ${pos.y})`}
                      onMouseDown={(e) => { e.stopPropagation(); handleMouseDown(e, node.id) }}
                      style={{ cursor: 'grab' }}
                    >
                      <rect
                        x={-50}
                        y={-18}
                        width={100}
                        height={36}
                        rx={6}
                        fill={colors.bg}
                        stroke={isSelected ? '#1e293b' : colors.border}
                        strokeWidth={isSelected ? 2 : 1}
                      />
                      <text
                        y={0}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fill={colors.text}
                        fontSize="11"
                        fontWeight={isSelected ? '600' : '500'}
                      >
                        {node.name.length > 14 ? node.name.slice(0, 12) + '...' : node.name}
                      </text>
                      {node.snomed && (
                        <text
                          y={12}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fill={colors.text}
                          fontSize="8"
                          opacity={0.7}
                        >
                          {node.snomed}
                        </text>
                      )}
                    </g>
                  )
                })}
              </g>

              <defs>
                <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="#94a3b8" />
                </marker>
              </defs>
            </svg>
          )}

          {selectedNodeData && (
            <div className="graph-detail">
              <div className="detail-header">
                <div className="chip-legend" style={{ background: NODE_COLORS[selectedNodeData.type]?.bg, borderColor: NODE_COLORS[selectedNodeData.type]?.border }}>
                  {selectedNodeData.type}
                </div>
                <h3>{selectedNodeData.name}</h3>
              </div>
              <div className="detail-body">
                <div className="detail-row">
                  <span className="k">Display</span>
                  <span className="v">{selectedNodeData.display}</span>
                </div>
                {selectedNodeData.snomed && (
                  <div className="detail-row">
                    <span className="k">SNOMED CT</span>
                    <span className="v">{selectedNodeData.snomed}</span>
                  </div>
                )}
                {selectedNodeData.icd10 && (
                  <div className="detail-row">
                    <span className="k">ICD-10</span>
                    <span className="v">{selectedNodeData.icd10}</span>
                  </div>
                )}
                {selectedNodeData.rxnorm && (
                  <div className="detail-row">
                    <span className="k">RxNorm</span>
                    <span className="v">{selectedNodeData.rxnorm}</span>
                  </div>
                )}
                {connectedEdges.length > 0 && (
                  <div className="detail-section">
                    <div className="k">Relationships</div>
                    <div className="detail-edges">
                      {connectedEdges.map((e, i) => {
                        const otherNodeId = e.source === selectedNode ? e.target : e.source
                        const otherNode = getNodeById(otherNodeId)
                        const direction = e.source === selectedNode ? '→' : '←'
                        return (
                          <div key={i} className="edge-row" onClick={() => setSelectedNode(otherNodeId)}>
                            <span className="edge-rel" style={{ color: EDGE_COLORS[e.relation] }}>{e.relation.replace('_', ' ')}</span>
                            <span className="edge-dir">{direction}</span>
                            <span className="edge-target">{otherNode?.name || otherNodeId}</span>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}
                {Object.keys(selectedNodeData.properties).length > 0 && (
                  <div className="detail-section">
                    <div className="k">Properties</div>
                    {Object.entries(selectedNodeData.properties).map(([k, v]) => (
                      <div key={k} className="detail-row">
                        <span className="k">{k}</span>
                        <span className="v">{Array.isArray(v) ? v.join(', ') : typeof v === 'object' ? JSON.stringify(v) : String(v)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <button className="btn btn-outline btn-sm" onClick={() => setSelectedNode(null)}>Clear selection</button>
            </div>
          )}
        </div>

        <div className="graph-legend">
          <div className="legend-section">
            <span className="legend-title">Edges:</span>
            {Object.entries(EDGE_COLORS).map(([rel, color]) => (
              <span key={rel} className="legend-item">
                <span className="legend-line" style={{ background: color }} />
                {rel.replace('_', ' ')}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
