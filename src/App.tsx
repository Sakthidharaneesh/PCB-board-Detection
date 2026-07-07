import React, { useState, useEffect, useRef } from 'react';
import { 
  Cpu, 
  Upload, 
  ShieldAlert, 
  CheckCircle2, 
  RefreshCw, 
  FileText, 
  Layers, 
  Sliders, 
  Activity, 
  Trash2, 
  Download, 
  User, 
  X,
  Sparkles,
  Info,
  FileCheck
} from 'lucide-react';
import './App.css';

// Predefined types
interface Defect {
  id: string;
  type: string;
  severity: 'minor' | 'warning' | 'critical';
  x: number; // in percentage of width (0 - 100)
  y: number; // in percentage of height (0 - 100)
  width: number; // in percentage
  height: number; // in percentage
  confidence: number; // 0 to 1
  action: string;
  isManual?: boolean;
}

interface BoardConfig {
  id: string;
  name: string;
  color: string;
  image: string;
  serial: string;
  defects: Defect[];
}

interface HistoryItem {
  id: string;
  serial: string;
  boardName: string;
  timestamp: string;
  inspector: string;
  defectsCount: number;
  yieldRate: number;
  status: 'PASS' | 'FAIL';
  notes: string;
}

const INITIAL_BOARDS: BoardConfig[] = [
  {
    id: 'green-pcb',
    name: 'VerdeX-900 Multi-Layer',
    color: 'Green',
    image: '/pcb_clean_board.png',
    serial: 'SN-VRD-90214-A',
    defects: [
      {
        id: 'def-1',
        type: 'Mouse Bite',
        severity: 'warning',
        x: 24,
        y: 36,
        width: 8,
        height: 8,
        confidence: 0.924,
        action: 'Perform CNC routing revision at coordinate intersection.'
      },
      {
        id: 'def-2',
        type: 'Open Circuit',
        severity: 'critical',
        x: 62,
        y: 44,
        width: 10,
        height: 5,
        confidence: 0.981,
        action: 'Manual solder bridge/jumper wire install required.'
      },
      {
        id: 'def-3',
        type: 'Spurious Copper',
        severity: 'minor',
        x: 74,
        y: 20,
        width: 7,
        height: 7,
        confidence: 0.879,
        action: 'Laser ablation scheduled for next etching phase.'
      }
    ]
  },
  {
    id: 'blue-pcb',
    name: 'AeroSpace Cobalt-V3',
    color: 'Blue',
    image: '/pcb_blue_board.png',
    serial: 'SN-CBLT-77241-X',
    defects: [
      {
        id: 'def-4',
        type: 'Missing Hole',
        severity: 'critical',
        x: 42,
        y: 64,
        width: 8,
        height: 8,
        confidence: 0.965,
        action: 'Re-drill pad diameter (0.8mm) at CNC Station 3.'
      },
      {
        id: 'def-5',
        type: 'Short Circuit',
        severity: 'critical',
        x: 18,
        y: 53,
        width: 11,
        height: 6,
        confidence: 0.942,
        action: 'Manual micro-knife trace isolation and re-insulate.'
      },
      {
        id: 'def-6',
        type: 'Spur',
        severity: 'warning',
        x: 81,
        y: 70,
        width: 6,
        height: 6,
        confidence: 0.910,
        action: 'Precision laser trim copper extension.'
      }
    ]
  }
];

const INITIAL_HISTORY: HistoryItem[] = [
  {
    id: 'hist-1',
    serial: 'SN-VRD-90112-B',
    boardName: 'VerdeX-900 Multi-Layer',
    timestamp: '2026-07-07 08:30',
    inspector: 'Inspector Sakthi',
    defectsCount: 0,
    yieldRate: 100,
    status: 'PASS',
    notes: 'Flawless run. Board meets IPC-Class 3 requirements.'
  },
  {
    id: 'hist-2',
    serial: 'SN-CBLT-77003-Y',
    boardName: 'AeroSpace Cobalt-V3',
    timestamp: '2026-07-06 17:15',
    inspector: 'Inspector Sakthi',
    defectsCount: 2,
    yieldRate: 85.2,
    status: 'FAIL',
    notes: 'Short circuit detected near primary processor. Remanufacturing needed.'
  },
  {
    id: 'hist-3',
    serial: 'SN-VRD-89952-A',
    boardName: 'VerdeX-900 Multi-Layer',
    timestamp: '2026-07-06 14:40',
    inspector: 'System Auto-Scan',
    defectsCount: 1,
    yieldRate: 94.8,
    status: 'PASS',
    notes: 'Minor spur detected, within acceptable tolerances after touch-up.'
  }
];

function App() {
  // App States
  const [boards, setBoards] = useState<BoardConfig[]>(INITIAL_BOARDS);
  const [selectedBoardId, setSelectedBoardId] = useState<string>('green-pcb');
  const [activeTab, setActiveTab] = useState<'scan' | 'manual'>('scan');
  
  // Viewer Configurations
  const [filterMode, setFilterMode] = useState<'raw' | 'binary' | 'thermal' | 'xray'>('raw');
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [showBoxes, setShowBoxes] = useState<boolean>(true);
  const [confidenceThreshold, setConfidenceThreshold] = useState<number>(0.90);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [hoveredDefectId, setHoveredDefectId] = useState<string | null>(null);

  // Scanning & Simulator
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [scanProgress, setScanProgress] = useState<number>(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Manual Annotation Draw
  const [isAddingDefect, setIsAddingDefect] = useState<boolean>(false);
  const [tempCoords, setTempCoords] = useState<{ x: number; y: number } | null>(null);
  const [newDefectName, setNewDefectName] = useState<string>('Short Circuit');
  const [newDefectSeverity, setNewDefectSeverity] = useState<'minor' | 'warning' | 'critical'>('critical');
  const [newDefectAction, setNewDefectAction] = useState<string>('Touch-up solder fillet.');

  // Report Modal
  const [isReportModalOpen, setIsReportModalOpen] = useState<boolean>(false);
  const [inspectorName, setInspectorName] = useState<string>('Inspector Sakthi');
  const [reportNotes, setReportNotes] = useState<string>('');
  const [history, setHistory] = useState<HistoryItem[]>(INITIAL_HISTORY);

  // Mouse coordinate state
  const [mouseCoords, setMouseCoords] = useState<{ x: number; y: number } | null>(null);
  
  const viewportRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  // Current active board configuration
  const activeBoard = boards.find(b => b.id === selectedBoardId) || boards[0];

  // Run initial scan effect when changing boards
  useEffect(() => {
    handleScan();
  }, [selectedBoardId]);

  const handleScan = () => {
    setIsScanning(true);
    setScanProgress(0);
    const interval = setInterval(() => {
      setScanProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          setIsScanning(false);
          showToast('Scan complete. AI Engine processed board traces.');
          return 100;
        }
        return prev + 8;
      });
    }, 150);
  };

  const showToast = (message: string) => {
    setToastMessage(message);
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  // Image Upload simulation
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const imageUrl = URL.createObjectURL(file);
      
      const newBoardId = `uploaded-${Date.now()}`;
      const newBoard: BoardConfig = {
        id: newBoardId,
        name: file.name.replace(/\.[^/.]+$/, "") || 'Uploaded PCB',
        color: 'Green Custom',
        image: imageUrl,
        serial: `SN-UP-${Math.floor(10000 + Math.random() * 90000)}`,
        defects: [
          {
            id: `uploaded-def-1`,
            type: 'Short Circuit',
            severity: 'critical',
            x: 45,
            y: 35,
            width: 12,
            height: 6,
            confidence: 0.956,
            action: 'Trace bridging detected. Etching repair required.'
          },
          {
            id: `uploaded-def-2`,
            type: 'Mouse Bite',
            severity: 'warning',
            x: 70,
            y: 60,
            width: 8,
            height: 8,
            confidence: 0.912,
            action: 'Edge copper breakdown. Remill border line.'
          }
        ]
      };

      setBoards(prev => [...prev, newBoard]);
      setSelectedBoardId(newBoardId);
      showToast(`Custom board "${file.name}" uploaded successfully.`);
    }
  };

  // Mouse movement coordinate tracking inside viewport
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!imageRef.current) return;
    
    const rect = imageRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;

    // Keep coordinates within bounds
    if (x >= 0 && x <= 100 && y >= 0 && y <= 100) {
      setMouseCoords({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 });
    } else {
      setMouseCoords(null);
    }
  };

  const handleMouseLeave = () => {
    setMouseCoords(null);
  };

  // Custom Mark Creator click
  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (activeTab !== 'manual' || !imageRef.current) return;

    const rect = imageRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;

    if (x >= 0 && x <= 100 && y >= 0 && y <= 100) {
      setTempCoords({ x, y });
      setIsAddingDefect(true);
    }
  };

  const submitManualDefect = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tempCoords) return;

    const newDefect: Defect = {
      id: `manual-def-${Date.now()}`,
      type: newDefectName,
      severity: newDefectSeverity,
      x: Math.round(tempCoords.x - 3), // offset to center the box
      y: Math.round(tempCoords.y - 3),
      width: 6,
      height: 6,
      confidence: 1.0, // Manual inspector markings are considered absolute
      action: newDefectAction,
      isManual: true
    };

    setBoards(prev => prev.map(b => {
      if (b.id === selectedBoardId) {
        return { ...b, defects: [...b.defects, newDefect] };
      }
      return b;
    }));

    setIsAddingDefect(false);
    setTempCoords(null);
    showToast('Manual defect tag added to inspection log.');
  };

  const deleteDefect = (defectId: string) => {
    setBoards(prev => prev.map(b => {
      if (b.id === selectedBoardId) {
        return {
          ...b,
          defects: b.defects.filter(d => d.id !== defectId)
        };
      }
      return b;
    }));
    showToast('Defect tag removed.');
  };

  // Yield Rate Calculation
  // Yield decreases by 5% for warning and 15% for critical defects
  const calculateYield = (defects: Defect[]) => {
    let loss = 0;
    defects.forEach(d => {
      if (d.confidence >= confidenceThreshold) {
        if (d.severity === 'critical') loss += 12.5;
        else if (d.severity === 'warning') loss += 5.5;
        else loss += 2.0;
      }
    });
    const yieldRate = Math.max(0, 100 - loss);
    return Math.round(yieldRate * 10) / 10;
  };

  const activeYield = calculateYield(activeBoard.defects);
  const isPass = activeYield >= 80.0;

  // Filtered defects based on confidence slider
  const filteredDefects = activeBoard.defects.filter(d => d.confidence >= confidenceThreshold);

  // Count breakdowns
  const defectCounts = filteredDefects.reduce((acc, curr) => {
    acc[curr.type] = (acc[curr.type] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  // Submit/Commit inspection reports to history
  const handleSaveReport = () => {
    const newHistoryItem: HistoryItem = {
      id: `hist-${Date.now()}`,
      serial: activeBoard.serial,
      boardName: activeBoard.name,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16),
      inspector: inspectorName,
      defectsCount: filteredDefects.length,
      yieldRate: activeYield,
      status: isPass ? 'PASS' : 'FAIL',
      notes: reportNotes || 'Automated inspection run completed successfully.'
    };

    setHistory(prev => [newHistoryItem, ...prev]);
    setIsReportModalOpen(false);
    setReportNotes('');
    showToast('Inspection report generated and committed to Database.');
  };

  return (
    <div className="app-container">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="toast">
          <Sparkles size={18} color="#00ff66" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header Bar */}
      <header className="app-header">
        <div className="logo-section">
          <Cpu className="logo-icon" size={28} />
          <div>
            <h1>A.C.I.D.</h1>
            <p style={{ fontSize: '0.65rem', color: 'var(--text-secondary)', letterSpacing: '0.5px' }}>
              Automated Circuit Inspection & Defect Detector
            </p>
          </div>
          <span>v2.8.4</span>
        </div>

        <div className="system-status">
          <div className="status-indicator">
            <span className="status-dot pulse"></span>
            <span>AI ENGINE: ONLINE (99.8% ACC)</span>
          </div>
          <div className="status-indicator">
            <span className="status-dot"></span>
            <span>DB CONNECTED</span>
          </div>
          <div className="status-indicator">
            <span className="status-dot"></span>
            <span>ENV CALIBRATED</span>
          </div>
        </div>
      </header>

      {/* Main Grid */}
      <main className="dashboard-grid">
        
        {/* Left Panel: Control / Upload */}
        <section className="left-panel">
          
          {/* Board Selector */}
          <div className="tech-card">
            <h3 className="panel-title">
              <Layers size={18} />
              Active PCB Target
            </h3>
            
            <div className="sample-boards">
              {boards.map(b => (
                <button
                  key={b.id}
                  className={`sample-btn ${selectedBoardId === b.id ? 'active' : ''}`}
                  onClick={() => setSelectedBoardId(b.id)}
                >
                  <img src={b.image} alt={b.name} className="sample-thumb" />
                  <div className="sample-info">
                    <h4>{b.name}</h4>
                    <p>{b.serial}</p>
                  </div>
                </button>
              ))}
            </div>

            <div style={{ marginTop: '15px' }}>
              <label htmlFor="file-upload" className="dropzone">
                <Upload size={22} />
                <div>
                  <p style={{ fontWeight: '500' }}>Drop Custom PCB</p>
                  <p style={{ fontSize: '0.7rem' }}>Supports PNG, JPG (Max 5MB)</p>
                </div>
                <input
                  type="file"
                  id="file-upload"
                  accept="image/*"
                  onChange={handleImageUpload}
                  style={{ display: 'none' }}
                />
              </label>
            </div>
          </div>

          {/* Mode Selector & Configuration */}
          <div className="tech-card">
            <h3 className="panel-title">
              <Sliders size={18} />
              Inspection Config
            </h3>

            <div className="control-group">
              {/* Tab Mode */}
              <div style={{ display: 'flex', gap: '8px', background: 'var(--bg-primary)', padding: '4px', borderRadius: '8px' }}>
                <button 
                  style={{ flex: 1, padding: '8px', fontSize: '0.75rem' }} 
                  className={`tool-btn ${activeTab === 'scan' ? 'active' : ''}`}
                  onClick={() => {
                    setActiveTab('scan');
                    setIsAddingDefect(false);
                  }}
                >
                  AI Scan Mode
                </button>
                <button 
                  style={{ flex: 1, padding: '8px', fontSize: '0.75rem' }} 
                  className={`tool-btn ${activeTab === 'manual' ? 'active' : ''}`}
                  onClick={() => setActiveTab('manual')}
                >
                  Manual Tagger
                </button>
              </div>

              {/* Confidence Threshold */}
              <div className="slider-container" style={{ marginTop: '10px' }}>
                <div className="slider-header">
                  <span>AI Min Confidence</span>
                  <span>{Math.round(confidenceThreshold * 100)}%</span>
                </div>
                <input 
                  type="range"
                  min="0.50"
                  max="0.99"
                  step="0.01"
                  value={confidenceThreshold}
                  onChange={(e) => setConfidenceThreshold(parseFloat(e.target.value))}
                  className="range-slider"
                />
              </div>

              {/* Zoom Level */}
              <div className="slider-container">
                <div className="slider-header">
                  <span>Viewport Zoom</span>
                  <span>{Math.round(zoomLevel * 100)}%</span>
                </div>
                <input 
                  type="range"
                  min="1.0"
                  max="2.5"
                  step="0.1"
                  value={zoomLevel}
                  onChange={(e) => setZoomLevel(parseFloat(e.target.value))}
                  className="range-slider"
                />
              </div>

              {/* Toggle controls */}
              <div className="toggle-item" style={{ marginTop: '10px' }}>
                <span>Gridlines Overlay</span>
                <label className="toggle-switch">
                  <input 
                    type="checkbox" 
                    checked={showGrid}
                    onChange={(e) => setShowGrid(e.target.checked)}
                  />
                  <span className="switch-slider"></span>
                </label>
              </div>

              <div className="toggle-item">
                <span>Show Bounding Boxes</span>
                <label className="toggle-switch">
                  <input 
                    type="checkbox" 
                    checked={showBoxes}
                    onChange={(e) => setShowBoxes(e.target.checked)}
                  />
                  <span className="switch-slider"></span>
                </label>
              </div>
            </div>
          </div>
        </section>

        {/* Center Panel: Interactive Inspection Canvas */}
        <section className="canvas-panel tech-card" style={{ padding: '15px' }}>
          {/* Canvas Toolbar */}
          <div className="canvas-toolbar">
            <div className="toolbar-group">
              <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '5px' }}>
                <Activity size={14} className="logo-icon" />
                OVERLAYS:
              </span>
              <button 
                className={`tool-btn ${filterMode === 'raw' ? 'active' : ''}`}
                onClick={() => setFilterMode('raw')}
              >
                Color
              </button>
              <button 
                className={`tool-btn ${filterMode === 'binary' ? 'active' : ''}`}
                onClick={() => setFilterMode('binary')}
              >
                Binary Mask
              </button>
              <button 
                className={`tool-btn ${filterMode === 'thermal' ? 'active' : ''}`}
                onClick={() => setFilterMode('thermal')}
              >
                Thermal
              </button>
              <button 
                className={`tool-btn ${filterMode === 'xray' ? 'active' : ''}`}
                onClick={() => setFilterMode('xray')}
              >
                X-Ray
              </button>
            </div>

            <div className="toolbar-group">
              {activeTab === 'manual' && (
                <div style={{ fontSize: '0.75rem', color: 'var(--accent-cyan)', display: 'flex', alignItems: 'center', gap: '5px', paddingRight: '10px' }}>
                  <Info size={14} />
                  <span>Click canvas to place marker</span>
                </div>
              )}
              {zoomLevel > 1 && (
                <button className="tool-btn" onClick={() => setZoomLevel(1)}>
                  Reset Zoom
                </button>
              )}
            </div>
          </div>

          {/* Viewport Canvas */}
          <div 
            className={`viewer-viewport ${activeTab === 'manual' ? 'mark-mode' : ''}`}
            ref={viewportRef}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            onClick={handleCanvasClick}
          >
            <div 
              className="pcb-canvas-wrapper"
              style={{ transform: `scale(${zoomLevel})` }}
            >
              {/* PCB Base Image */}
              <img 
                ref={imageRef}
                src={activeBoard.image} 
                alt={activeBoard.name} 
                className={`pcb-image filter-${filterMode}`}
              />

              {/* Gridlines Overlay */}
              {showGrid && <div className="pcb-grid-overlay"></div>}

              {/* Laser Scanner beam overlay */}
              {isScanning && <div className="scanner-beam"></div>}

              {/* Bounding boxes overlays */}
              {showBoxes && !isScanning && filteredDefects.map((def) => {
                let colorClass = '#ff3366'; // default red
                if (def.severity === 'warning') colorClass = '#ffaa00';
                else if (def.severity === 'minor') colorClass = '#0088ff';

                return (
                  <div
                    key={def.id}
                    className={`bounding-box ${hoveredDefectId === def.id ? 'highlighted' : ''}`}
                    style={{
                      left: `${def.x}%`,
                      top: `${def.y}%`,
                      width: `${def.width}%`,
                      height: `${def.height}%`,
                      borderColor: colorClass,
                      color: colorClass,
                      backgroundColor: `rgba(${def.severity === 'critical' ? '255, 51, 102' : def.severity === 'warning' ? '255, 170, 0' : '0, 136, 255'}, 0.15)`
                    }}
                    data-label={`${def.type} (${Math.round(def.confidence * 100)}%)`}
                    onMouseEnter={() => setHoveredDefectId(def.id)}
                    onMouseLeave={() => setHoveredDefectId(null)}
                  />
                );
              })}
            </div>

            {/* Coordinates overlay tracking */}
            {mouseCoords && (
              <div className="hud-coordinates">
                COORD: X: {(mouseCoords.x * 2.2).toFixed(1)}mm / Y: {(mouseCoords.y * 1.8).toFixed(1)}mm
              </div>
            )}

            <div className="hud-watermark">
              {activeBoard.serial} // {filterMode.toUpperCase()} VIEW
            </div>
          </div>

          {/* Form Overlay for Manual Defect Input */}
          {isAddingDefect && tempCoords && (
            <div className="modal-overlay">
              <div className="modal-content" style={{ maxWidth: '400px' }}>
                <div className="modal-header">
                  <h3>Add Manual Annotation</h3>
                  <button className="modal-close-btn" onClick={() => {
                    setIsAddingDefect(false);
                    setTempCoords(null);
                  }}>
                    <X size={18} />
                  </button>
                </div>
                
                <form onSubmit={submitManualDefect}>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '15px' }}>
                    Annotating coordinate location: <strong>X: {(tempCoords.x * 2.2).toFixed(1)}mm, Y: {(tempCoords.y * 1.8).toFixed(1)}mm</strong>
                  </p>

                  <div className="report-item" style={{ marginBottom: '12px' }}>
                    <label>Defect Classification</label>
                    <select 
                      value={newDefectName} 
                      onChange={(e) => setNewDefectName(e.target.value)}
                      style={{ width: '100%', padding: '8px', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: '6px', color: '#fff' }}
                    >
                      <option value="Short Circuit">Short Circuit</option>
                      <option value="Open Circuit">Open Circuit</option>
                      <option value="Missing Hole">Missing Hole</option>
                      <option value="Mouse Bite">Mouse Bite</option>
                      <option value="Spur">Spur</option>
                      <option value="Spurious Copper">Spurious Copper</option>
                    </select>
                  </div>

                  <div className="report-item" style={{ marginBottom: '12px' }}>
                    <label>Severity Level</label>
                    <div style={{ display: 'flex', gap: '10px', marginTop: '5px' }}>
                      {['minor', 'warning', 'critical'].map((sev) => (
                        <label key={sev} style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.8rem', cursor: 'pointer' }}>
                          <input 
                            type="radio" 
                            name="severity" 
                            checked={newDefectSeverity === sev} 
                            onChange={() => setNewDefectSeverity(sev as any)}
                          />
                          <span style={{ textTransform: 'capitalize' }}>{sev}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="report-item" style={{ marginBottom: '15px' }}>
                    <label>Recommended Rectification Action</label>
                    <input 
                      type="text" 
                      value={newDefectAction} 
                      onChange={(e) => setNewDefectAction(e.target.value)}
                      placeholder="e.g., Laser cut copper trace"
                      style={{ width: '100%', padding: '8px', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: '6px', color: '#fff' }}
                      required
                    />
                  </div>

                  <div className="report-actions">
                    <button type="button" className="btn-secondary" onClick={() => {
                      setIsAddingDefect(false);
                      setTempCoords(null);
                    }}>Cancel</button>
                    <button type="submit" className="btn-primary" style={{ padding: '8px 16px' }}>Save Tag</button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </section>

        {/* Right Panel: Inspection Breakdown & Recommendation Actions */}
        <section className="right-panel">
          
          {/* Yield & Defect Statistics Summary */}
          <div className="tech-card">
            <h3 className="panel-title">
              <ShieldAlert size={18} />
              AI Scan Analysis
            </h3>

            <div className="summary-stats">
              <div className="stat-box">
                <div className="stat-label">Yield Rate</div>
                <div className={`stat-val ${isPass ? 'pass' : 'fail'}`}>
                  {isScanning ? '--.-' : `${activeYield}%`}
                </div>
              </div>
              <div className="stat-box">
                <div className="stat-label">Status</div>
                <div className={`stat-val ${isPass ? 'pass' : 'fail'}`} style={{ fontSize: '1.25rem', paddingTop: '6px' }}>
                  {isScanning ? 'SCANNING...' : isPass ? 'PASS' : 'REJECT'}
                </div>
              </div>
            </div>

            {/* Micro horizontal defect count bars */}
            <div className="defect-chart-mini">
              {['Short Circuit', 'Open Circuit', 'Missing Hole', 'Mouse Bite', 'Spur', 'Spurious Copper'].map((type) => {
                const count = defectCounts[type] || 0;
                let color = 'var(--accent-cyan)';
                if (type === 'Short Circuit' || type === 'Open Circuit' || type === 'Missing Hole') {
                  color = 'var(--accent-red)';
                } else if (type === 'Mouse Bite' || type === 'Spur') {
                  color = 'var(--accent-orange)';
                } else {
                  color = 'var(--accent-blue)';
                }
                
                return (
                  <div key={type} className="chart-bar-item" style={{ color }}>
                    <span className="bar-label">{type}</span>
                    <div className="bar-track">
                      <div className="bar-fill" style={{ width: `${Math.min(100, count * 33)}%`, color }}></div>
                    </div>
                    <span className="bar-count">{count}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Active Defects List */}
          <div className="tech-card" style={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
            <h3 className="panel-title" style={{ marginBottom: '10px' }}>
              <Activity size={18} />
              Defect Log ({isScanning ? '0' : filteredDefects.length})
            </h3>

            {isScanning ? (
              <div style={{ flexGrow: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: '15px' }}>
                <RefreshCw className="logo-icon" style={{ animation: 'spin 2s linear infinite' }} size={24} />
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Scanning traces ({scanProgress}%)...</p>
              </div>
            ) : filteredDefects.length === 0 ? (
              <div style={{ flexGrow: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: '10px', textAlign: 'center' }}>
                <CheckCircle2 size={36} color="var(--accent-green)" />
                <p style={{ fontSize: '0.85rem', fontWeight: '500' }}>No Defects Identified</p>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>The board meets the configured AI threshold of {Math.round(confidenceThreshold * 100)}%.</p>
              </div>
            ) : (
              <div className="defect-list">
                {filteredDefects.map((def) => (
                  <div
                    key={def.id}
                    className={`defect-item severity-${def.severity} ${hoveredDefectId === def.id ? 'highlighted' : ''}`}
                    onMouseEnter={() => setHoveredDefectId(def.id)}
                    onMouseLeave={() => setHoveredDefectId(null)}
                  >
                    <div className="defect-item-header">
                      <span className="defect-name">{def.type}</span>
                      <span className={`defect-badge ${def.severity}`}>
                        {def.severity.toUpperCase()}
                      </span>
                    </div>
                    <div className="defect-meta">
                      <span>Conf: {Math.round(def.confidence * 100)}%</span>
                      <span>Pos: X:{(def.x * 2.2).toFixed(0)}mm, Y:{(def.y * 1.8).toFixed(0)}mm</span>
                      {def.isManual && (
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteDefect(def.id);
                          }}
                          style={{ background: 'none', border: 'none', color: 'var(--accent-red)', cursor: 'pointer', padding: 0 }}
                          title="Delete manual label"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                    <div className="defect-action">{def.action}</div>
                  </div>
                ))}
              </div>
            )}

            {/* Bottom Actions */}
            <div className="action-buttons" style={{ marginTop: '15px' }}>
              <button 
                className="btn-primary" 
                onClick={handleScan}
                disabled={isScanning}
              >
                <RefreshCw size={16} />
                Re-Scan Circuit
              </button>
              <button 
                className="btn-secondary"
                onClick={() => setIsReportModalOpen(true)}
                disabled={isScanning}
              >
                <FileText size={16} />
                Generate Inspection Report
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Bottom Panel: Analytics & Audit Logs */}
      <footer className="bottom-panel">
        
        {/* Statistics & Yield Analysis */}
        <section className="tech-card">
          <h3 className="panel-title">
            <Activity size={18} />
            Yield & Performance Metrics
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', alignItems: 'center' }}>
            <div>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                Average Yield Rate: <strong style={{ color: '#fff' }}>93.3%</strong>
              </p>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '5px' }}>
                Total Inspected: <strong style={{ color: '#fff' }}>{history.length + 1} boards</strong>
              </p>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '5px' }}>
                Foil copper density check: <strong style={{ color: 'var(--accent-green)' }}>PASS (35µm)</strong>
              </p>
            </div>

            {/* Graphical representation of yield */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Batch QA Accept Ratio</span>
              <div style={{ display: 'flex', height: '24px', borderRadius: '6px', overflow: 'hidden', border: '1px solid var(--border-color)' }}>
                <div style={{ width: '85%', background: 'var(--accent-green)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#000', fontSize: '0.75rem', fontWeight: 'bold' }}>
                  85% PASS
                </div>
                <div style={{ width: '15%', background: 'var(--accent-red)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: '0.75rem', fontWeight: 'bold' }}>
                  15% FAIL
                </div>
              </div>
              <span style={{ fontSize: '0.65rem', color: 'var(--text-secondary)' }}>Threshold for batch clearance: &gt;= 80% Yield</span>
            </div>
          </div>
        </section>

        {/* Database log of past boards */}
        <section className="tech-card">
          <h3 className="panel-title">
            <FileCheck size={18} />
            DB Inspection Audit Log
          </h3>

          <div className="history-table-wrapper">
            <table className="history-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Board Serial</th>
                  <th>Defects</th>
                  <th>Yield Rate</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {history.map(item => (
                  <tr key={item.id}>
                    <td>{item.timestamp}</td>
                    <td style={{ fontFamily: 'var(--font-mono)' }}>{item.serial}</td>
                    <td>{item.defectsCount} tags</td>
                    <td>{item.yieldRate}%</td>
                    <td>
                      <span className={`badge-status ${item.status === 'PASS' ? 'pass' : 'fail'}`}>
                        {item.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </footer>

      {/* Report Modal Drawer */}
      {isReportModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3>PCB QA Compliance Report</h3>
              <button className="modal-close-btn" onClick={() => setIsReportModalOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <div className="report-summary-box">
              <h4 style={{ color: 'var(--accent-cyan)', marginBottom: '10px', fontSize: '0.95rem' }}>{activeBoard.name}</h4>
              
              <div className="report-grid">
                <div className="report-item">
                  <label>Board Serial</label>
                  <span>{activeBoard.serial}</span>
                </div>
                <div className="report-item">
                  <label>Quality Assessment</label>
                  <span style={{ color: isPass ? 'var(--accent-green)' : 'var(--accent-red)' }}>
                    {isPass ? 'COMPLIANT (PASS)' : 'NON-COMPLIANT (REJECT)'}
                  </span>
                </div>
                <div className="report-item">
                  <label>Calculated Yield Rate</label>
                  <span>{activeYield}%</span>
                </div>
                <div className="report-item">
                  <label>Identified Defects</label>
                  <span>{filteredDefects.length} active violations</span>
                </div>
              </div>
            </div>

            {/* List of defects formatted for report */}
            <div style={{ marginBottom: '15px' }}>
              <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '6px' }}>Defects Detailed List</label>
              <div style={{ maxHeight: '180px', overflowY: 'auto', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '10px' }}>
                {filteredDefects.length === 0 ? (
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>No anomalies flagged.</p>
                ) : (
                  filteredDefects.map((def, idx) => (
                    <div key={def.id} style={{ fontSize: '0.75rem', paddingBottom: '8px', marginBottom: '8px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                      <strong style={{ color: 'var(--accent-cyan)' }}>#{idx + 1} {def.type}</strong> ({def.severity.toUpperCase()})<br />
                      Position: X:{(def.x * 2.2).toFixed(1)}mm, Y:{(def.y * 1.8).toFixed(1)}mm | Conf: {Math.round(def.confidence * 100)}%<br />
                      <span style={{ color: 'var(--text-secondary)' }}>Action: {def.action}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="report-item">
              <label>Inspector Name / ID</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '4px 8px' }}>
                <User size={14} color="var(--text-secondary)" />
                <input 
                  type="text" 
                  value={inspectorName} 
                  onChange={(e) => setInspectorName(e.target.value)}
                  style={{ background: 'none', border: 'none', color: '#fff', fontSize: '0.85rem', width: '100%', outline: 'none' }}
                />
              </div>
            </div>

            <div className="report-notes">
              <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>QA Action Notes / Comments</label>
              <textarea 
                placeholder="Specify rework routing details or sign-off overrides..."
                value={reportNotes}
                onChange={(e) => setReportNotes(e.target.value)}
              />
            </div>

            <div className="report-actions">
              <button className="btn-secondary" onClick={() => setIsReportModalOpen(false)}>Close</button>
              <button className="btn-primary" onClick={handleSaveReport}>
                <Download size={16} />
                Sign & Save to Database
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
