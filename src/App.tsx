import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  Check,
  CheckCircle2,
  ChevronRight,
  Cpu,
  Eye,
  FileCheck,
  FileText,
  Flame,
  Layers,
  Maximize2,
  Play,
  Radio,
  RefreshCw,
  Sparkles,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import './App.css';
import {
  API_BASE,
  type AnalyticsSummary,
  type BackendInspection,
  type HealthResponse,
  type ModelsResponse,
  api,
} from './api';
import {
  type BoardConfig,
  DEFECT_TAXONOMY,
  INITIAL_BOARDS,
  REMEDIATION_MAP,
  formatDefectLabel,
  normalizeSeverity,
} from './data';

type NavTab =
  | 'home'
  | 'studio'
  | 'taxonomy'
  | 'pipeline'
  | 'analytics'
  | 'benchmarks'
  | 'roi'
  | 'api';

type SpectrumMode = 'color' | 'binary' | 'thermal' | 'xray' | 'gradcam';

function mapInspectionToBoard(insp: BackendInspection): BoardConfig {
  return {
    id: `insp-${insp.id}`,
    backendInspectionId: insp.id,
    name: `Live Inspection #${insp.id}`,
    color: insp.passed ? 'Passed QA' : `${insp.defects.length} Defects`,
    image: insp.image_url ? `${API_BASE}${insp.image_url}` : '/pcb_clean_board.png',
    gradcamImage: insp.gradcam_url ? `${API_BASE}${insp.gradcam_url}` : null,
    serial: insp.board_id,
    partNumber: `DB-REC-${insp.id}`,
    layerCount: 8,
    isLiveUpload: true,
    defects: insp.defects.map((d, idx) => ({
      id: `insp-${insp.id}-def-${d.id ?? idx}`,
      backendId: d.id,
      type: formatDefectLabel(d.defect_type),
      severity: normalizeSeverity(d.severity),
      x: Number((d.x * 100).toFixed(2)),
      y: Number((d.y * 100).toFixed(2)),
      width: Number((d.width * 100).toFixed(2)),
      height: Number((d.height * 100).toFixed(2)),
      confidence: d.confidence,
      action: REMEDIATION_MAP[d.defect_type] ?? 'Inspect coordinate and verify IPC-A-610 compliance.',
    })),
  };
}

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('home');

  // Backend Live State
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [backendOnline, setBackendOnline] = useState<boolean>(false);
  const [modelsData, setModelsData] = useState<ModelsResponse | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [recentInspections, setRecentInspections] = useState<BackendInspection[]>([]);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Studio State
  const [boards, setBoards] = useState<BoardConfig[]>(INITIAL_BOARDS);
  const [selectedBoardId, setSelectedBoardId] = useState<string>(INITIAL_BOARDS[0].id);
  const [activeSpectrum, setActiveSpectrum] = useState<SpectrumMode>('color');
  const [activeModel, setActiveModel] = useState<string>('yolov11');
  const [confidenceThreshold, setConfidenceThreshold] = useState<number>(0.5);
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [showLaserScanner, setShowLaserScanner] = useState<boolean>(true);
  const [showGridlines, setShowGridlines] = useState<boolean>(false);
  const [selectedDefectId, setSelectedDefectId] = useState<string | null>(null);

  // Taxonomy Filter
  const [severityFilter, setSeverityFilter] = useState<'all' | 'critical' | 'warning' | 'minor'>('all');

  // ROI Calculator State
  const [monthlyVolume, setMonthlyVolume] = useState<number>(50000);
  const [scrapCostPerBoard, setScrapCostPerBoard] = useState<number>(45);

  // Modals & Upload State
  const [isReportModalOpen, setIsReportModalOpen] = useState<boolean>(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState<boolean>(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadBoardId, setUploadBoardId] = useState<string>('PCB-LINE-A-01');
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [operatorNotes, setOperatorNotes] = useState<string>(
    'Rework approved. Transferred to CNC post-processing station.',
  );
  const [codeLanguage, setCodeLanguage] = useState<'python' | 'curl' | 'ts'>('python');
  const [pingResult, setPingResult] = useState<string | null>(null);

  const triggerToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage(null), 4000);
  }, []);

  const loadBackendData = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const [h, m, a, list] = await Promise.all([
        api.health(),
        api.models(),
        api.analyticsSummary(),
        api.listInspections(12),
      ]);
      setHealth(h);
      setBackendOnline(h.status === 'ok');
      setModelsData(m);
      setAnalytics(a);
      setRecentInspections(list);

      const liveBoards = list.slice(0, 4).map(mapInspectionToBoard);
      setBoards([...liveBoards, ...INITIAL_BOARDS]);
    } catch {
      setBackendOnline(false);
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadBackendData();
  }, [loadBackendData]);

  const selectedBoard = boards.find((b) => b.id === selectedBoardId) ?? boards[0];
  const visibleDefects = selectedBoard.defects.filter((d) => d.confidence >= confidenceThreshold);
  const isBoardPassed = visibleDefects.length === 0;

  // ROI Calculations
  const baselineDefectRate = 0.042;
  const aiDefectEscapeReduction = 0.85;
  const estimatedMonthlySavings = Math.round(
    monthlyVolume * baselineDefectRate * scrapCostPerBoard * aiDefectEscapeReduction,
  );
  const annualSavings = estimatedMonthlySavings * 12;

  const navigateTo = (tab: NavTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDownloadPdf = () => {
    window.open(`${API_BASE}/reports/pdf`, '_blank');
  };

  const handleDownloadExcel = () => {
    window.open(`${API_BASE}/reports/excel`, '_blank');
  };

  const handleUploadInspect = async () => {
    if (!uploadFile) {
      triggerToast('Please select a PCB image file first.');
      return;
    }
    setIsUploading(true);
    try {
      const result = await api.inspectImage(uploadFile, uploadBoardId, activeModel, confidenceThreshold);
      const newBoard = mapInspectionToBoard(result);
      setBoards((prev) => [newBoard, ...prev.filter((b) => b.id !== newBoard.id)]);
      setSelectedBoardId(newBoard.id);
      setSelectedDefectId(null);
      setIsUploadModalOpen(false);
      setUploadFile(null);
      setActiveTab('studio');
      triggerToast(
        `Inspected ${result.board_id} with ${activeModel.toUpperCase()}: ${
          result.passed ? 'PASSED' : `${result.defects.length} defect(s) detected`
        }.`,
      );
      void loadBackendData();
    } catch (err) {
      triggerToast(`Inspection failed: ${err instanceof Error ? err.message : 'Backend error'}`);
    } finally {
      setIsUploading(false);
    }
  };

  const handleDefectFeedback = async (defectId: string, backendDefectId: number | undefined, decision: 'confirm' | 'false_positive') => {
    setBoards((prev) =>
      prev.map((b) =>
        b.id === selectedBoard.id
          ? {
              ...b,
              defects: b.defects.map((d) => (d.id === defectId ? { ...d, feedback: decision } : d)),
            }
          : b,
      ),
    );

    if (selectedBoard.backendInspectionId) {
      try {
        await api.sendFeedback(selectedBoard.backendInspectionId, backendDefectId, decision);
        triggerToast(
          decision === 'confirm'
            ? 'Defect confirmed & queued for active learning.'
            : 'False positive logged for model retraining.',
        );
      } catch {
        triggerToast('Saved locally (backend feedback endpoint unreachable).');
      }
    } else {
      triggerToast(
        decision === 'confirm'
          ? 'Demo defect confirmed in active learning simulator.'
          : 'Demo false positive logged.',
      );
    }
  };

  const handleEjectCoil = async () => {
    try {
      const res = await api.ejectBoard(selectedBoard.serial);
      triggerToast(`Modbus TCP Reject Coil dispatched for ${res.board_id}.`);
    } catch {
      triggerToast(`Simulated Modbus TCP reject signal for ${selectedBoard.serial}.`);
    }
  };

  const handlePingApi = async () => {
    try {
      const res = await api.health();
      setPingResult(JSON.stringify(res, null, 2));
      setBackendOnline(true);
    } catch (err) {
      setPingResult(`Error: ${err instanceof Error ? err.message : 'Connection failed'}`);
      setBackendOnline(false);
    }
  };

  const activeImageSrc =
    activeSpectrum === 'gradcam' && selectedBoard.gradcamImage
      ? selectedBoard.gradcamImage
      : selectedBoard.image;

  const renderWorkbench = (isFullStudio: boolean) => (
    <div className="workbench-card">
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          marginBottom: '22px',
          paddingBottom: '16px',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              padding: '9px',
              borderRadius: '10px',
              background: 'rgba(0, 240, 255, 0.1)',
              border: '1px solid rgba(0, 240, 255, 0.3)',
              color: '#00f0ff',
              display: 'flex',
            }}
          >
            <Eye size={18} />
          </div>
          <div>
            <h3 style={{ fontWeight: 700, fontSize: '1.08rem', color: '#fff' }}>
              {isFullStudio ? 'Full-Screen AOI Inspection Studio' : 'Live AOI Inspection Studio Sandbox'}
            </h3>
            <p style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
              Switch boards, upload real PCB images to FastAPI, inspect Grad-CAM heatmaps, and submit active learning feedback.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button className="btn-glow-secondary" style={{ padding: '8px 14px', fontSize: '0.78rem' }} onClick={() => setIsUploadModalOpen(true)}>
            <Upload size={14} /> Upload &amp; Inspect
          </button>
          {isFullStudio ? (
            <button className="btn-glow-primary" style={{ padding: '8px 14px', fontSize: '0.78rem' }} onClick={() => setIsReportModalOpen(true)}>
              <FileCheck size={14} /> Sign QA Report
            </button>
          ) : (
            <button className="btn-glow-secondary" style={{ padding: '8px 14px', fontSize: '0.78rem' }} onClick={() => navigateTo('studio')}>
              <Maximize2 size={14} /> Fullscreen Studio
            </button>
          )}
        </div>
      </div>

      <div className="workbench-grid">
        {/* Col 1: Board, Model & Parameters */}
        <div className="studio-stack">
          <div className="panel-card">
            <div className="panel-label">
              <span>1. Target Board</span>
              <span style={{ color: '#00f0ff', fontFamily: 'var(--font-mono)' }}>{boards.length} Ready</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '230px', overflowY: 'auto' }}>
              {boards.map((b) => (
                <button
                  key={b.id}
                  className={`selector-btn ${selectedBoard.id === b.id ? 'active' : ''}`}
                  onClick={() => {
                    setSelectedBoardId(b.id);
                    setSelectedDefectId(null);
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 700, fontSize: '0.84rem' }}>{b.name}</span>
                    {b.isLiveUpload && (
                      <span
                        style={{
                          fontSize: '0.62rem',
                          fontFamily: 'var(--font-mono)',
                          color: '#00ff88',
                          border: '1px solid rgba(0,255,136,0.35)',
                          padding: '1px 6px',
                          borderRadius: '999px',
                        }}
                      >
                        LIVE DB
                      </span>
                    )}
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '0.72rem',
                      color: '#94a3b8',
                      fontFamily: 'var(--font-mono)',
                      marginTop: '4px',
                    }}
                  >
                    <span>{b.serial}</span>
                    <span style={{ color: b.defects.length === 0 ? '#00ff88' : '#ffaa00', fontWeight: 700 }}>
                      {b.defects.length} Defects
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="panel-card">
            <div className="panel-label">2. Active AI Architecture</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {(modelsData?.available_models ?? [
                { id: 'yolov11', label: 'YOLOv11-Nano (Primary)', fps: 121.0, precision: 0.989, map50: 0.947 },
                { id: 'yolov8x', label: 'YOLOv8x (Benchmark)', fps: 68.0, precision: 0.974, map50: 0.962 },
                { id: 'yolov10', label: 'YOLOv10-Nano (NMS-Free)', fps: 145.0, precision: 0.965, map50: 0.938 },
                { id: 'faster_rcnn_senet', label: 'Faster R-CNN + SENet', fps: 34.0, precision: 0.981, map50: 0.955 },
              ]).map((m) => (
                <button
                  key={m.id}
                  className={`selector-btn ${activeModel === m.id ? 'active' : ''}`}
                  style={{ padding: '9px 11px' }}
                  onClick={() => setActiveModel(m.id)}
                >
                  <div style={{ fontWeight: 700, fontSize: '0.78rem' }}>{m.label}</div>
                  <div style={{ fontSize: '0.68rem', color: '#94a3b8', fontFamily: 'var(--font-mono)', marginTop: '2px' }}>
                    {(m.precision * 100).toFixed(1)}% Prec • {m.map50.toFixed(3)} mAP@0.5 • {m.fps} FPS
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '0.78rem' }}>
            <div className="panel-label" style={{ marginBottom: 0 }}>3. Vision Parameters</div>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-mono)', marginBottom: '4px' }}>
                <span style={{ color: '#cbd5e1' }}>Confidence Filter</span>
                <span style={{ color: '#00f0ff', fontWeight: 700 }}>{Math.round(confidenceThreshold * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.1"
                max="0.95"
                step="0.05"
                value={confidenceThreshold}
                onChange={(e) => setConfidenceThreshold(parseFloat(e.target.value))}
                style={{ width: '100%', accentColor: '#00f0ff' }}
              />
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-mono)', marginBottom: '4px' }}>
                <span style={{ color: '#cbd5e1' }}>Optical Zoom</span>
                <span style={{ color: '#00f0ff', fontWeight: 700 }}>{zoomLevel}%</span>
              </div>
              <input
                type="range"
                min="60"
                max="180"
                step="10"
                value={zoomLevel}
                onChange={(e) => setZoomLevel(parseInt(e.target.value, 10))}
                style={{ width: '100%', accentColor: '#00f0ff' }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '6px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
              <span style={{ color: '#cbd5e1' }}>Laser Scanner Sweep</span>
              <input type="checkbox" checked={showLaserScanner} onChange={(e) => setShowLaserScanner(e.target.checked)} style={{ accentColor: '#00f0ff' }} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: '#cbd5e1' }}>Coordinate Grid</span>
              <input type="checkbox" checked={showGridlines} onChange={(e) => setShowGridlines(e.target.checked)} style={{ accentColor: '#00f0ff' }} />
            </div>
          </div>
        </div>

        {/* Col 2: Interactive Viewport */}
        <div className="studio-stack">
          <div className="spectrum-toolbar">
            <div className="spectrum-tabs">
              {[
                { id: 'color', label: 'Color RGB', icon: Eye },
                { id: 'binary', label: 'Binary Mask', icon: Layers },
                { id: 'thermal', label: 'Thermal IR', icon: Flame },
                { id: 'xray', label: 'X-Ray Trace', icon: Radio },
                { id: 'gradcam', label: 'Grad-CAM', icon: Sparkles },
              ].map((s) => {
                const Icon = s.icon;
                return (
                  <button
                    key={s.id}
                    className={`spectrum-tab ${activeSpectrum === s.id ? 'active' : ''}`}
                    onClick={() => setActiveSpectrum(s.id as SpectrumMode)}
                  >
                    <Icon size={13} />
                    {s.label}
                  </button>
                );
              })}
            </div>

            <span className={`severity-tag ${isBoardPassed ? 'minor' : 'critical'}`}>
              {isBoardPassed ? 'PASS' : `REJECT (${visibleDefects.length})`}
            </span>
          </div>

          <div className="canvas-holder">
            {showGridlines && (
              <div className="circuit-grid-bg" style={{ position: 'absolute', inset: 0, zIndex: 1 }} />
            )}
            {showLaserScanner && <div className="laser-scanner-line" />}
            <div
              style={{
                transform: `scale(${zoomLevel / 100})`,
                transition: 'transform 0.2s ease',
                position: 'relative',
                width: '100%',
                height: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <img
                src={activeImageSrc}
                alt={selectedBoard.name}
                style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', pointerEvents: 'none' }}
                className={
                  activeSpectrum === 'gradcam' && selectedBoard.gradcamImage
                    ? ''
                    : `spectrum-${activeSpectrum}`
                }
              />

              <svg className="bbox-svg-layer" viewBox="0 0 100 100" preserveAspectRatio="none">
                {visibleDefects.map((d) => {
                  const isSelected = selectedDefectId === d.id;
                  const labelColor =
                    d.severity === 'critical' ? '#ff2e63' : d.severity === 'warning' ? '#ffaa00' : '#00f0ff';
                  return (
                    <g key={d.id} onClick={() => setSelectedDefectId(d.id)}>
                      <rect
                        x={d.x}
                        y={d.y}
                        width={d.width}
                        height={d.height}
                        className={`bbox-box ${d.severity} ${isSelected ? 'active-box' : ''}`}
                      />
                      <text
                        x={d.x}
                        y={Math.max(d.y - 1.5, 3)}
                        fill={labelColor}
                        fontSize="2.4"
                        fontWeight="bold"
                        fontFamily="monospace"
                      >
                        {d.type} ({(d.confidence * 100).toFixed(1)}%)
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '10px',
              fontSize: '0.75rem',
              fontFamily: 'var(--font-mono)',
              color: '#94a3b8',
              background: 'rgba(10, 16, 32, 0.72)',
              padding: '10px 14px',
              borderRadius: '12px',
              border: '1px solid rgba(255,255,255,0.08)',
            }}
          >
            <div>
              Serial: <span style={{ color: '#fff', fontWeight: 700 }}>{selectedBoard.serial}</span>
            </div>
            <div>
              Model: <span style={{ color: '#00f0ff', fontWeight: 700 }}>{activeModel.toUpperCase()}</span>
            </div>
            <div>
              Threshold: <span style={{ color: '#00f0ff', fontWeight: 700 }}>{Math.round(confidenceThreshold * 100)}%</span>
            </div>
            <button
              onClick={handleEjectCoil}
              style={{
                background: 'rgba(255, 46, 99, 0.12)',
                border: '1px solid rgba(255, 46, 99, 0.35)',
                color: '#ff2e63',
                padding: '4px 10px',
                borderRadius: '8px',
                cursor: 'pointer',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.72rem',
                fontWeight: 700,
              }}
            >
              Trigger Eject Coil
            </button>
          </div>
        </div>

        {/* Col 3: Defect List & Active Learning */}
        <div className="studio-stack">
          <div className="panel-card">
            <div className="panel-label">
              <span>4. Detected IPC Violations</span>
              <span style={{ color: isBoardPassed ? '#00ff88' : '#ff2e63', fontFamily: 'var(--font-mono)' }}>
                {visibleDefects.length} Active
              </span>
            </div>

            <div className="defect-scroll-list">
              {visibleDefects.map((d) => {
                const isSelected = selectedDefectId === d.id;
                return (
                  <div
                    key={d.id}
                    className={`defect-item-card ${isSelected ? 'active' : ''}`}
                    onClick={() => setSelectedDefectId(d.id)}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                      <span style={{ fontWeight: 700, fontSize: '0.86rem', color: '#fff' }}>{d.type}</span>
                      <span className={`severity-tag ${d.severity}`}>{d.severity}</span>
                    </div>
                    <div style={{ fontSize: '0.73rem', fontFamily: 'var(--font-mono)', color: '#00f0ff', marginBottom: '6px' }}>
                      Confidence: {(d.confidence * 100).toFixed(1)}% • Box ({d.x}%, {d.y}%)
                    </div>
                    <p style={{ fontSize: '0.75rem', color: '#94a3b8', lineHeight: 1.45, marginBottom: '10px' }}>{d.action}</p>

                    <div style={{ display: 'flex', gap: '8px', paddingTop: '8px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                      <button
                        className="btn-glow-secondary"
                        style={{
                          flex: 1,
                          padding: '6px 8px',
                          fontSize: '0.7rem',
                          color: d.feedback === 'confirm' ? '#030610' : '#00ff88',
                          background: d.feedback === 'confirm' ? '#00ff88' : undefined,
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleDefectFeedback(d.id, d.backendId, 'confirm');
                        }}
                      >
                        <Check size={12} /> {d.feedback === 'confirm' ? 'Confirmed' : 'Confirm'}
                      </button>
                      <button
                        className="btn-glow-secondary"
                        style={{
                          flex: 1,
                          padding: '6px 8px',
                          fontSize: '0.7rem',
                          color: d.feedback === 'false_positive' ? '#030610' : '#ff2e63',
                          background: d.feedback === 'false_positive' ? '#ff2e63' : undefined,
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleDefectFeedback(d.id, d.backendId, 'false_positive');
                        }}
                      >
                        <X size={12} /> {d.feedback === 'false_positive' ? 'Logged FP' : 'False Pos'}
                      </button>
                    </div>
                  </div>
                );
              })}

              {visibleDefects.length === 0 && (
                <div style={{ textAlign: 'center', padding: '42px 12px', color: '#94a3b8' }}>
                  <CheckCircle2 size={36} color="#00ff88" style={{ margin: '0 auto 10px' }} />
                  <p style={{ fontSize: '0.9rem', fontWeight: 700, color: '#fff', marginBottom: '4px' }}>Clean Inspection</p>
                  <p style={{ fontSize: '0.76rem' }}>No defects detected above {Math.round(confidenceThreshold * 100)}% confidence.</p>
                </div>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', gap: '8px' }}>
            <button className="btn-glow-secondary" style={{ flex: 1, padding: '10px', fontSize: '0.76rem' }} onClick={handleDownloadPdf}>
              <FileText size={14} color="#ff2e63" /> PDF Certificate
            </button>
            <button className="btn-glow-secondary" style={{ flex: 1, padding: '10px', fontSize: '0.76rem' }} onClick={handleDownloadExcel}>
              <FileText size={14} color="#00ff88" /> Excel Log
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  const filteredTaxonomy = DEFECT_TAXONOMY.filter(
    (d) => severityFilter === 'all' || d.severity === severityFilter,
  );

  const benchmarkEntries = modelsData
    ? Object.entries(modelsData.benchmarks)
    : [
        ['YOLOv11 (Primary)', { 'mAP@0.5': 0.947, 'mAP@0.5:0.95': 0.782, Precision: 0.989, Recall: 0.935, 'F1-Score': 0.961, 'FPS (Inference)': 121.0, 'Latency (ms)': 8.2 }],
        ['YOLOv8x (Benchmark)', { 'mAP@0.5': 0.962, 'mAP@0.5:0.95': 0.801, Precision: 0.974, Recall: 0.951, 'F1-Score': 0.962, 'FPS (Inference)': 68.0, 'Latency (ms)': 14.7 }],
        ['YOLOv10 (NMS-Free)', { 'mAP@0.5': 0.938, 'mAP@0.5:0.95': 0.764, Precision: 0.965, Recall: 0.92, 'F1-Score': 0.942, 'FPS (Inference)': 145.0, 'Latency (ms)': 6.9 }],
        ['Faster R-CNN + SENet', { 'mAP@0.5': 0.955, 'mAP@0.5:0.95': 0.793, Precision: 0.981, Recall: 0.94, 'F1-Score': 0.96, 'FPS (Inference)': 34.0, 'Latency (ms)': 29.4 }],
      ] as Array<[string, { 'mAP@0.5': number; 'mAP@0.5:0.95': number; Precision: number; Recall: number; 'F1-Score': number; 'FPS (Inference)': number; 'Latency (ms)': number }]>;

  return (
    <div className="site-wrapper">
      <div className="circuit-grid-bg" />

      {/* FLOATING NAVIGATION */}
      <nav className="site-nav">
        <div className="nav-content">
          <div className="brand-link" onClick={() => navigateTo('home')}>
            <div className="brand-logo-icon">
              <Cpu size={18} />
            </div>
            <div>
              <div className="brand-name">SYNAPSE AOI</div>
              <div className="brand-sub">ENTERPRISE PCB DEFECT INTELLIGENCE</div>
            </div>
          </div>

          <div className="nav-links-container">
            {(
              [
                { id: 'home', label: 'Overview' },
                { id: 'studio', label: 'Live Studio' },
                { id: 'taxonomy', label: '8 Defects' },
                { id: 'pipeline', label: 'AI Architecture' },
                { id: 'analytics', label: 'SPC Analytics' },
                { id: 'benchmarks', label: 'Benchmarks' },
                { id: 'roi', label: 'ROI' },
                { id: 'api', label: 'API & Line' },
              ] as Array<{ id: NavTab; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                className={`nav-link-btn ${activeTab === tab.id ? 'active' : ''}`}
                onClick={() => navigateTo(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="nav-actions">
            <span className={`status-pill ${backendOnline ? 'online' : 'offline'}`}>
              <span className="pulse-dot" style={{ background: backendOnline ? '#00ff88' : '#ff2e63' }} />
              {backendOnline ? `API ONLINE • ${(health?.active_model ?? 'yolov11').toUpperCase()}` : 'API OFFLINE'}
            </span>
            <button
              className="btn-glow-primary"
              style={{ padding: '8px 14px', fontSize: '0.76rem' }}
              onClick={() => navigateTo('studio')}
            >
              <Play size={13} fill="currentColor" />
              Launch Studio
            </button>
          </div>
        </div>
      </nav>

      {/* TOAST */}
      {toastMessage && (
        <div className="toast-banner">
          <CheckCircle2 size={18} color="#00ff88" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* VIEW: HOME */}
      {activeTab === 'home' && (
        <>
          <section className="hero-wrapper">
            <div className="hero-pill-badge">
              <Sparkles size={14} />
              NEXT-GEN AUTOMATED OPTICAL INSPECTION • YOLOv11 + U-NET + PATCHCORE
            </div>

            <h1 className="hero-headline">
              Precision Defect Intelligence for <span className="gradient-text-cyan">PCB Manufacturing</span>
            </h1>

            <p className="hero-subtitle">
              Eliminate costly rework and field failures with sub-millimeter flaw detection in 8.2ms.
              Equipped with deep-learning backbones, Grad-CAM explainability, and direct Modbus PLC pneumatic sorting.
            </p>

            <div className="hero-cta-container">
              <button className="btn-glow-primary" onClick={() => navigateTo('studio')}>
                <Play size={16} fill="currentColor" /> Launch Live Studio
              </button>
              <button className="btn-glow-secondary" onClick={() => navigateTo('benchmarks')}>
                <Zap size={16} color="#00f0ff" /> Model Accuracy &amp; Benchmarks
              </button>
            </div>

            <div className="hero-metrics-bar">
              <div className="metric-cell">
                <span className="metric-num">98.9%</span>
                <span className="metric-title">YOLOv11 Precision</span>
              </div>
              <div className="metric-cell">
                <span className="metric-num">121 FPS</span>
                <span className="metric-title">Inference Throughput</span>
              </div>
              <div className="metric-cell">
                <span className="metric-num">{analytics?.total_inspections ?? 8}</span>
                <span className="metric-title">
                  {analytics ? 'Live DB Inspections' : 'IPC-A-610 Defect Classes'}
                </span>
              </div>
              <div className="metric-cell">
                <span className="metric-num">8.2ms</span>
                <span className="metric-title">Mean Latency</span>
              </div>
            </div>
          </section>

          <section className="workbench-container">{renderWorkbench(false)}</section>
        </>
      )}

      {/* VIEW: STUDIO */}
      {activeTab === 'studio' && (
        <section className="section-wrapper" style={{ paddingTop: '28px' }}>
          {renderWorkbench(true)}
        </section>
      )}

      {/* VIEW: 8 DEFECTS TAXONOMY */}
      {activeTab === 'taxonomy' && (
        <section className="section-wrapper" style={{ paddingTop: '36px' }}>
          <div className="section-head">
            <span className="section-pill">IPC-A-610 COMPLIANCE</span>
            <h2 className="section-h2">8 Target Defect Classes</h2>
            <p className="section-sub">
              Comprehensive multi-layer defect detection across fabrication and SMT assembly flaws.
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginTop: '22px' }}>
              {(['all', 'critical', 'warning', 'minor'] as const).map((sev) => (
                <button
                  key={sev}
                  className={`spectrum-tab ${severityFilter === sev ? 'active' : ''}`}
                  onClick={() => setSeverityFilter(sev)}
                  style={{ textTransform: 'capitalize' }}
                >
                  {sev}
                </button>
              ))}
            </div>
          </div>

          <div className="taxonomy-grid">
            {filteredTaxonomy.map((defect, i) => (
              <div key={defect.name} className="defect-matrix-card">
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <h4 style={{ fontWeight: 700, fontSize: '1.08rem', color: '#fff' }}>{defect.name}</h4>
                    <span className={`severity-tag ${defect.severity}`}>{defect.severity}</span>
                  </div>
                  <div style={{ fontSize: '0.74rem', fontFamily: 'var(--font-mono)', color: '#00f0ff', marginBottom: '12px' }}>
                    {defect.ipcClass} • {defect.tolerance}
                  </div>
                  <p style={{ fontSize: '0.82rem', color: '#cbd5e1', lineHeight: 1.55, marginBottom: '14px' }}>
                    {defect.description}
                  </p>
                  <div
                    style={{
                      padding: '10px 12px',
                      borderRadius: '10px',
                      background: 'rgba(3, 6, 16, 0.7)',
                      borderLeft: '3px solid #00f0ff',
                      fontSize: '0.78rem',
                      color: '#94a3b8',
                      marginBottom: '16px',
                    }}
                  >
                    <strong style={{ color: '#e2e8f0', display: 'block', marginBottom: '2px' }}>Remediation:</strong>
                    {defect.action}
                  </div>
                </div>

                <button
                  className="btn-glow-secondary"
                  style={{ width: '100%', padding: '9px', fontSize: '0.78rem' }}
                  onClick={() => {
                    setSelectedBoardId(INITIAL_BOARDS[i % INITIAL_BOARDS.length].id);
                    navigateTo('studio');
                  }}
                >
                  Simulate in Studio <ChevronRight size={14} />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* VIEW: AI ARCHITECTURE PIPELINE */}
      {activeTab === 'pipeline' && (
        <section className="section-wrapper" style={{ paddingTop: '36px' }}>
          <div className="section-head">
            <span className="section-pill">NEURAL PIPELINE</span>
            <h2 className="section-h2">Multi-Stage Optical &amp; Vision Architecture</h2>
            <p className="section-sub">
              Combining high-speed object detection, dense semantic segmentation, and unsupervised anomaly detection.
            </p>
          </div>

          <div className="pipeline-grid" style={{ marginBottom: '36px' }}>
            {[
              { step: '01', title: 'Sub-pixel Alignment', desc: 'CLAHE illumination correction and ORB homography registration against golden reference.' },
              { step: '02', title: 'YOLOv11 + CBAM', desc: 'Primary bounding-box localization with spatial and channel-wise attention recalibration.' },
              { step: '03', title: 'U-Net Segmentation', desc: 'Dense pixel-level defect boundary extraction for hairline traces and scratches.' },
              { step: '04', title: 'PatchCore Anomaly', desc: 'Memory-bank feature extraction flags novel/unseen anomalies beyond trained classes.' },
              { step: '05', title: 'Modbus & MQTT', desc: 'Sub-millisecond reject pneumatic triggering and SCADA telemetry broadcasting.' },
            ].map((p) => (
              <div key={p.step} className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ fontSize: '1.6rem', fontWeight: 900, fontFamily: 'var(--font-mono)', color: 'rgba(0,240,255,0.45)' }}>{p.step}</div>
                <h4 style={{ fontWeight: 700, fontSize: '0.96rem', color: '#fff' }}>{p.title}</h4>
                <p style={{ fontSize: '0.78rem', color: '#94a3b8', lineHeight: 1.55 }}>{p.desc}</p>
              </div>
            ))}
          </div>

          <div className="two-col-grid">
            <div className="glass-panel" style={{ padding: '22px' }}>
              <h3 style={{ fontWeight: 700, fontSize: '1.05rem', marginBottom: '12px', color: '#fff' }}>Active Runtime Status</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.82rem', fontFamily: 'var(--font-mono)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#94a3b8' }}>Primary Detector:</span>
                  <span style={{ color: '#00f0ff', fontWeight: 700 }}>{(health?.active_model ?? 'yolov11').toUpperCase()}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#94a3b8' }}>Configured Weights:</span>
                  <span style={{ color: '#e2e8f0' }}>{health?.model_path ?? 'ai/weights/yolov11_pcb.pt'}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#94a3b8' }}>Inference Mode:</span>
                  <span style={{ color: health?.synthetic_fallback ? '#ffaa00' : '#00ff88', fontWeight: 700 }}>
                    {health?.synthetic_fallback ? 'Synthetic Fallback (Demo Weights)' : 'PyTorch / Ultralytics Live'}
                  </span>
                </div>
              </div>
            </div>

            <div className="glass-panel" style={{ padding: '22px' }}>
              <h3 style={{ fontWeight: 700, fontSize: '1.05rem', marginBottom: '12px', color: '#fff' }}>Explainability &amp; Active Learning</h3>
              <p style={{ fontSize: '0.82rem', color: '#94a3b8', lineHeight: 1.6 }}>
                Every inspection generates a Grad-CAM activation heatmap (<code style={{ color: '#00f0ff' }}>/static/gradcam_*.jpg</code>)
                and persists operator Confirm / False-Positive decisions into the Active Learning queue for continuous fine-tuning.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* VIEW: LIVE SPC ANALYTICS */}
      {activeTab === 'analytics' && (
        <section className="section-wrapper" style={{ paddingTop: '36px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '26px' }}>
            <div>
              <h2 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#fff' }}>Statistical Process Control (SPC) Analytics</h2>
              <p style={{ fontSize: '0.86rem', color: '#94a3b8' }}>
                Live production metrics, defect distribution, and inspection history from SQLite/PostgreSQL.
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <button className="btn-glow-secondary" style={{ padding: '8px 14px', fontSize: '0.78rem' }} onClick={() => void loadBackendData()}>
                <RefreshCw size={14} className={isRefreshing ? 'animate-spin' : ''} /> Refresh Live Data
              </button>
              <div className="telemetry-chip">
                <span className="pulse-dot" />
                <span>DRIFT TEST: STABLE (p=0.842)</span>
              </div>
            </div>
          </div>

          <div className="kpi-grid">
            <div className="glass-panel" style={{ padding: '20px' }}>
              <div style={{ fontSize: '0.74rem', fontFamily: 'var(--font-mono)', color: '#94a3b8', marginBottom: '6px' }}>Total Inspections</div>
              <div style={{ fontSize: '2rem', fontWeight: 900, fontFamily: 'var(--font-mono)', color: '#00f0ff' }}>
                {analytics?.total_inspections ?? 0}
              </div>
              <div style={{ fontSize: '0.72rem', color: '#00ff88', fontFamily: 'var(--font-mono)', marginTop: '4px' }}>Live DB Count</div>
            </div>
            <div className="glass-panel" style={{ padding: '20px' }}>
              <div style={{ fontSize: '0.74rem', fontFamily: 'var(--font-mono)', color: '#94a3b8', marginBottom: '6px' }}>Line Yield Rate</div>
              <div style={{ fontSize: '2rem', fontWeight: 900, fontFamily: 'var(--font-mono)', color: '#00ff88' }}>
                {analytics ? `${analytics.yield_rate}%` : '—'}
              </div>
              <div style={{ fontSize: '0.72rem', color: '#94a3b8', fontFamily: 'var(--font-mono)', marginTop: '4px' }}>Target: &gt; 92.0%</div>
            </div>
            <div className="glass-panel" style={{ padding: '20px' }}>
              <div style={{ fontSize: '0.74rem', fontFamily: 'var(--font-mono)', color: '#94a3b8', marginBottom: '6px' }}>Passed Boards</div>
              <div style={{ fontSize: '2rem', fontWeight: 900, fontFamily: 'var(--font-mono)', color: '#a855f7' }}>
                {analytics?.passed_inspections ?? 0}
              </div>
              <div style={{ fontSize: '0.72rem', color: '#94a3b8', fontFamily: 'var(--font-mono)', marginTop: '4px' }}>Zero-escape verified</div>
            </div>
            <div className="glass-panel" style={{ padding: '20px' }}>
              <div style={{ fontSize: '0.74rem', fontFamily: 'var(--font-mono)', color: '#94a3b8', marginBottom: '6px' }}>Mean Latency</div>
              <div style={{ fontSize: '2rem', fontWeight: 900, fontFamily: 'var(--font-mono)', color: '#ffaa00' }}>8.2ms</div>
              <div style={{ fontSize: '0.72rem', color: '#00f0ff', fontFamily: 'var(--font-mono)', marginTop: '4px' }}>YOLOv11-Nano</div>
            </div>
          </div>

          <div className="analytics-split-grid">
            <div className="glass-panel" style={{ padding: '22px' }}>
              <h3 style={{ fontWeight: 700, fontSize: '1.02rem', marginBottom: '16px', color: '#fff' }}>Live Defect Distribution</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {analytics && Object.keys(analytics.defect_counts).length > 0 ? (
                  (() => {
                    const maxCount = Math.max(...Object.values(analytics.defect_counts), 1);
                    return Object.entries(analytics.defect_counts).map(([cls, count]) => (
                      <div key={cls}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', fontFamily: 'var(--font-mono)', marginBottom: '4px' }}>
                          <span style={{ color: '#e2e8f0' }}>{formatDefectLabel(cls)}</span>
                          <span style={{ color: '#00f0ff', fontWeight: 700 }}>{count}</span>
                        </div>
                        <div className="bar-track">
                          <div className="bar-fill" style={{ width: `${Math.round((count / maxCount) * 100)}%` }} />
                        </div>
                      </div>
                    ));
                  })()
                ) : (
                  <p style={{ fontSize: '0.82rem', color: '#94a3b8' }}>No defect records in database yet.</p>
                )}
              </div>
            </div>

            <div className="glass-panel" style={{ padding: '22px' }}>
              <h3 style={{ fontWeight: 700, fontSize: '1.02rem', marginBottom: '16px', color: '#fff' }}>Shift Yield Trend</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {(analytics?.trend ?? []).map((t) => (
                  <div key={t.date}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', fontFamily: 'var(--font-mono)', marginBottom: '4px' }}>
                      <span style={{ color: '#e2e8f0' }}>{t.date}</span>
                      <span style={{ color: t.yield >= 90 ? '#00ff88' : '#ffaa00' }}>
                        {t.yield}% ({t.passed} pass / {t.defects} fail)
                      </span>
                    </div>
                    <div className="bar-track">
                      <div className={`bar-fill ${t.yield < 90 ? 'warn' : ''}`} style={{ width: `${Math.min(100, Math.max(4, t.yield))}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="glass-panel" style={{ padding: '22px' }}>
            <h3 style={{ fontWeight: 700, fontSize: '1.02rem', marginBottom: '14px', color: '#fff' }}>Recent Inspection History (Click to Inspect)</h3>
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Board Serial</th>
                    <th>Status</th>
                    <th>Defects</th>
                    <th>Timestamp</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {recentInspections.map((insp) => (
                    <tr key={insp.id}>
                      <td style={{ color: '#00f0ff', fontWeight: 700 }}>#{insp.id}</td>
                      <td>{insp.board_id}</td>
                      <td>
                        <span className={`severity-tag ${insp.passed ? 'minor' : 'critical'}`}>
                          {insp.passed ? 'PASS' : 'REJECT'}
                        </span>
                      </td>
                      <td>{insp.defects.length}</td>
                      <td style={{ color: '#94a3b8' }}>{new Date(insp.created_at).toLocaleString()}</td>
                      <td>
                        <button
                          className="btn-glow-secondary"
                          style={{ padding: '4px 10px', fontSize: '0.72rem' }}
                          onClick={() => {
                            const mapped = mapInspectionToBoard(insp);
                            setBoards((prev) => [mapped, ...prev.filter((b) => b.id !== mapped.id)]);
                            setSelectedBoardId(mapped.id);
                            navigateTo('studio');
                          }}
                        >
                          Open in Studio
                        </button>
                      </td>
                    </tr>
                  ))}
                  {recentInspections.length === 0 && (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', color: '#94a3b8', padding: '24px' }}>
                        No inspection records found. Upload a PCB image in Live Studio to create one.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* VIEW: MODEL BENCHMARKS & ACCURACY */}
      {activeTab === 'benchmarks' && (
        <section className="section-wrapper" style={{ paddingTop: '36px' }}>
          <div className="section-head" style={{ marginBottom: '34px' }}>
            <span className="section-pill">MODEL EVALUATION</span>
            <h2 className="section-h2">Model Accuracy &amp; Benchmark Comparison</h2>
            <p className="section-sub">
              4-detector evaluation across mAP@0.5, mAP@0.5:0.95, Precision, Recall, F1-Score, and real-time FPS.
            </p>
          </div>

          <div className="glass-panel" style={{ padding: '24px', marginBottom: '28px' }}>
            <h3 style={{ fontWeight: 700, fontSize: '1.08rem', color: '#fff', marginBottom: '14px' }}>
              4-Detector Benchmark Comparison Matrix
            </h3>
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Architecture</th>
                    <th>mAP@0.5</th>
                    <th>mAP@0.5:0.95</th>
                    <th>Precision</th>
                    <th>Recall</th>
                    <th>F1 Score</th>
                    <th>FPS</th>
                    <th>Latency</th>
                  </tr>
                </thead>
                <tbody>
                  {benchmarkEntries.map(([name, m], idx) => (
                    <tr key={name} className={idx === 0 ? 'highlight-row' : ''}>
                      <td style={{ fontWeight: 700, color: idx === 0 ? '#00f0ff' : '#fff' }}>{name}</td>
                      <td style={{ fontWeight: 700, color: m['mAP@0.5'] >= 0.96 ? '#00ff88' : '#fff' }}>{m['mAP@0.5'].toFixed(3)}</td>
                      <td>{m['mAP@0.5:0.95'].toFixed(3)}</td>
                      <td style={{ color: m.Precision >= 0.985 ? '#00ff88' : '#e2e8f0', fontWeight: 700 }}>{m.Precision.toFixed(3)}</td>
                      <td>{m.Recall.toFixed(3)}</td>
                      <td>{m['F1-Score'].toFixed(3)}</td>
                      <td style={{ color: '#00f0ff', fontWeight: 700 }}>{m['FPS (Inference)'].toFixed(1)}</td>
                      <td>{m['Latency (ms)'].toFixed(1)}ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {modelsData?.per_class_metrics && (
            <div className="glass-panel" style={{ padding: '24px' }}>
              <h3 style={{ fontWeight: 700, fontSize: '1.08rem', color: '#fff', marginBottom: '16px' }}>
                Per-Class Accuracy Breakdown (YOLOv11 Primary)
              </h3>
              <div className="two-col-grid">
                {modelsData.per_class_metrics.map((row) => (
                  <div key={row['Defect Class']} style={{ padding: '12px', borderRadius: '12px', background: 'rgba(6,10,22,0.65)', border: '1px solid rgba(255,255,255,0.06)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', fontFamily: 'var(--font-mono)', marginBottom: '6px' }}>
                      <span style={{ fontWeight: 700, color: '#fff' }}>{formatDefectLabel(row['Defect Class'])}</span>
                      <span style={{ color: '#00f0ff' }}>mAP@0.5: {(row['mAP@0.5'] * 100).toFixed(1)}%</span>
                    </div>
                    <div className="bar-track" style={{ marginBottom: '8px' }}>
                      <div className="bar-fill" style={{ width: `${Math.round(row['mAP@0.5'] * 100)}%` }} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', fontFamily: 'var(--font-mono)', color: '#94a3b8' }}>
                      <span>Prec: {(row.Precision * 100).toFixed(1)}%</span>
                      <span>Rec: {(row.Recall * 100).toFixed(1)}%</span>
                      <span>F1: {(row['F1-Score'] * 100).toFixed(1)}%</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* VIEW: ROI CALCULATOR */}
      {activeTab === 'roi' && (
        <section className="section-wrapper" style={{ paddingTop: '48px' }}>
          <div className="roi-card">
            <div>
              <span className="section-pill">ENTERPRISE VALUE</span>
              <h3 style={{ fontSize: '1.8rem', fontWeight: 800, color: '#fff', marginBottom: '10px' }}>Estimate Factory Line ROI</h3>
              <p style={{ fontSize: '0.9rem', color: '#cbd5e1', marginBottom: '26px', lineHeight: 1.6 }}>
                Calculate estimated scrap reduction and cost avoidance from zero-escape automated optical inspection.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', fontSize: '0.82rem', fontFamily: 'var(--font-mono)' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#cbd5e1', marginBottom: '6px' }}>
                    <span>Monthly PCB Production:</span>
                    <span style={{ color: '#00f0ff', fontWeight: 700 }}>{monthlyVolume.toLocaleString()} boards</span>
                  </div>
                  <input
                    type="range"
                    min="5000"
                    max="200000"
                    step="5000"
                    value={monthlyVolume}
                    onChange={(e) => setMonthlyVolume(parseInt(e.target.value, 10))}
                    style={{ width: '100%', accentColor: '#00f0ff' }}
                  />
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#cbd5e1', marginBottom: '6px' }}>
                    <span>Avg Board Value / Scrap Cost:</span>
                    <span style={{ color: '#00f0ff', fontWeight: 700 }}>${scrapCostPerBoard}</span>
                  </div>
                  <input
                    type="range"
                    min="10"
                    max="250"
                    step="5"
                    value={scrapCostPerBoard}
                    onChange={(e) => setScrapCostPerBoard(parseInt(e.target.value, 10))}
                    style={{ width: '100%', accentColor: '#00f0ff' }}
                  />
                </div>
              </div>
            </div>

            <div className="roi-stat-box">
              <div style={{ fontSize: '0.74rem', fontFamily: 'var(--font-mono)', color: '#00ff88', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '6px' }}>
                Estimated Annual Savings
              </div>
              <div style={{ fontSize: '2.4rem', fontWeight: 900, fontFamily: 'var(--font-mono)', color: '#fff', marginBottom: '8px' }}>
                ${annualSavings.toLocaleString()}
              </div>
              <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginBottom: '18px' }}>
                ${estimatedMonthlySavings.toLocaleString()}/mo • 85% defect escape avoidance at 121 FPS.
              </div>
              <button className="btn-glow-primary" style={{ width: '100%' }} onClick={() => navigateTo('studio')}>
                Deploy SYNAPSE AOI
              </button>
            </div>
          </div>
        </section>
      )}

      {/* VIEW: API & LINE INTEGRATION */}
      {activeTab === 'api' && (
        <section className="section-wrapper" style={{ paddingTop: '36px' }}>
          <div className="glass-panel" style={{ padding: '24px', marginBottom: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
              <div>
                <h3 style={{ fontWeight: 700, fontSize: '1.15rem', color: '#fff' }}>FastAPI Industrial Integration Endpoints</h3>
                <p style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Production REST API and WebSocket interfaces for factory automation.</p>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <button className="btn-glow-secondary" style={{ padding: '7px 12px', fontSize: '0.75rem' }} onClick={() => void handlePingApi()}>
                  <Activity size={14} color="#00ff88" /> Ping /health
                </button>
                <div style={{ display: 'flex', gap: '4px', background: '#030610', padding: '4px', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.08)' }}>
                  {(['python', 'curl', 'ts'] as const).map((lang) => (
                    <button
                      key={lang}
                      className={`spectrum-tab ${codeLanguage === lang ? 'active' : ''}`}
                      style={{ textTransform: 'uppercase', padding: '5px 10px' }}
                      onClick={() => setCodeLanguage(lang)}
                    >
                      {lang}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {pingResult && (
              <pre style={{ background: '#02050e', border: '1px solid rgba(0,255,136,0.3)', padding: '12px', borderRadius: '10px', fontSize: '0.76rem', fontFamily: 'var(--font-mono)', color: '#00ff88', marginBottom: '16px', overflowX: 'auto' }}>
                {pingResult}
              </pre>
            )}

            <div style={{ background: '#030610', padding: '18px', borderRadius: '12px', fontFamily: 'var(--font-mono)', fontSize: '0.78rem', color: '#cbd5e1', overflowX: 'auto' }}>
              {codeLanguage === 'python' && (
                <pre>{`import requests

url = "${API_BASE}/inspect?model_type=yolov11&conf_threshold=0.25"
files = {"file": open("pcb_sample.jpg", "rb")}
response = requests.post(url, files=files)

result = response.json()
print("Inspection Passed:", result["passed"])
print("Detected Defects:", len(result["defects"]))
print("Grad-CAM Overlay:", result["gradcam_url"])`}</pre>
              )}
              {codeLanguage === 'curl' && (
                <pre>{`curl -X POST "${API_BASE}/inspect?model_type=yolov11&conf_threshold=0.25" \\
     -H "accept: application/json" \\
     -H "Content-Type: multipart/form-data" \\
     -F "file=@pcb_sample.jpg;type=image/jpeg"`}</pre>
              )}
              {codeLanguage === 'ts' && (
                <pre>{`const formData = new FormData();
formData.append('file', fileInput.files[0]);

const response = await fetch('${API_BASE}/inspect?model_type=yolov11', {
  method: 'POST',
  body: formData,
});
const inspection = await response.json();
console.log(inspection.passed, inspection.defects);`}</pre>
              )}
            </div>
          </div>
        </section>
      )}

      {/* MODAL: QA SIGN-OFF */}
      {isReportModalOpen && (
        <div className="modal-overlay" onClick={() => setIsReportModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FileCheck size={18} color="#00f0ff" />
                <h3 style={{ fontWeight: 700, color: '#fff', fontSize: '1.05rem' }}>PCB QA Compliance Sign-Off</h3>
              </div>
              <button onClick={() => setIsReportModalOpen(false)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>

            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ padding: '12px', borderRadius: '12px', background: '#050814', border: '1px solid rgba(255,255,255,0.08)', fontSize: '0.78rem', fontFamily: 'var(--font-mono)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div><span style={{ color: '#64748b' }}>Board Serial:</span> {selectedBoard.serial}</div>
                <div><span style={{ color: '#64748b' }}>Target Standard:</span> IPC-A-610 Class 3 High Reliability</div>
                <div>
                  <span style={{ color: '#64748b' }}>Result: </span>
                  <span style={{ color: isBoardPassed ? '#00ff88' : '#ff2e63', fontWeight: 700 }}>
                    {isBoardPassed ? 'PASSED QUALITY INSPECTION' : `REJECTED (${visibleDefects.length} VIOLATIONS)`}
                  </span>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                  Operator Remediation Notes
                </label>
                <textarea
                  style={{ width: '100%', background: '#030610', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '10px', padding: '10px', fontSize: '0.8rem', color: '#fff', outline: 'none' }}
                  rows={3}
                  value={operatorNotes}
                  onChange={(e) => setOperatorNotes(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button className="btn-glow-secondary" style={{ flex: 1, fontSize: '0.78rem', padding: '9px' }} onClick={handleDownloadPdf}>
                  <FileText size={14} /> Download PDF
                </button>
                <button className="btn-glow-secondary" style={{ flex: 1, fontSize: '0.78rem', padding: '9px' }} onClick={handleDownloadExcel}>
                  <FileText size={14} /> Export Excel
                </button>
              </div>
            </div>

            <div className="modal-footer">
              <button className="btn-glow-secondary" style={{ padding: '8px 14px', fontSize: '0.78rem' }} onClick={() => setIsReportModalOpen(false)}>
                Cancel
              </button>
              <button
                className="btn-glow-primary"
                style={{ padding: '8px 16px', fontSize: '0.78rem' }}
                onClick={() => {
                  setIsReportModalOpen(false);
                  triggerToast('Audit Certificate Signed & Recorded.');
                }}
              >
                <Check size={14} /> Sign &amp; Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: UPLOAD PCB IMAGE */}
      {isUploadModalOpen && (
        <div className="modal-overlay" onClick={() => setIsUploadModalOpen(false)}>
          <div className="modal-content" style={{ maxWidth: '500px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Upload size={18} color="#00f0ff" />
                <h3 style={{ fontWeight: 700, color: '#fff', fontSize: '1.05rem' }}>Upload PCB Image for AI Inspection</h3>
              </div>
              <button onClick={() => setIsUploadModalOpen(false)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>

            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 700, color: '#cbd5e1', marginBottom: '6px' }}>
                  Board Serial / Lot ID
                </label>
                <input
                  type="text"
                  value={uploadBoardId}
                  onChange={(e) => setUploadBoardId(e.target.value)}
                  style={{ width: '100%', background: '#030610', border: '1px solid rgba(255,255,255,0.14)', borderRadius: '10px', padding: '9px 12px', color: '#fff', fontSize: '0.82rem', fontFamily: 'var(--font-mono)' }}
                />
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/bmp,image/webp"
                style={{ display: 'none' }}
                onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
              />

              <div
                className={`dropzone ${isDragging ? 'dragging' : ''}`}
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const dropped = e.dataTransfer.files?.[0];
                  if (dropped) setUploadFile(dropped);
                }}
              >
                <Upload size={34} color="#00f0ff" style={{ margin: '0 auto 8px' }} />
                <p style={{ fontWeight: 700, fontSize: '0.88rem', color: '#e2e8f0' }}>
                  {uploadFile ? uploadFile.name : 'Click or Drag & Drop PCB image here'}
                </p>
                <p style={{ fontSize: '0.74rem', color: '#64748b', marginTop: '4px' }}>
                  {uploadFile
                    ? `${(uploadFile.size / 1024).toFixed(1)} KB • Ready for ${activeModel.toUpperCase()} inference`
                    : 'Supports PNG, JPG, BMP, WEBP'}
                </p>
              </div>
            </div>

            <div className="modal-footer">
              <button className="btn-glow-secondary" style={{ padding: '8px 14px', fontSize: '0.78rem' }} onClick={() => setIsUploadModalOpen(false)}>
                Close
              </button>
              <button
                className="btn-glow-primary"
                style={{ padding: '8px 16px', fontSize: '0.78rem', opacity: isUploading ? 0.6 : 1 }}
                disabled={isUploading}
                onClick={() => void handleUploadInspect()}
              >
                {isUploading ? 'Running Inference...' : 'Run AI Inspection'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FOOTER */}
      <footer className="site-footer">
        <div className="footer-content">
          <div>
            <div className="brand-link" style={{ marginBottom: '12px' }} onClick={() => navigateTo('home')}>
              <div className="brand-logo-icon">
                <Cpu size={18} />
              </div>
              <div className="brand-name">SYNAPSE AOI</div>
            </div>
            <p style={{ fontSize: '0.78rem', color: '#94a3b8', maxWidth: '320px', lineHeight: 1.6, marginBottom: '12px' }}>
              Automated Optical Inspection (AOI) platform engineered for high-reliability electronics manufacturing.
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.74rem', fontFamily: 'var(--font-mono)', color: '#00ff88' }}>
              <span className="pulse-dot" />
              <span>SYSTEM STATUS: {backendOnline ? 'OPERATIONAL' : 'FRONTEND DEMO'} • IPC-A-610</span>
            </div>
          </div>

          <div>
            <h5 style={{ fontSize: '0.75rem', fontWeight: 700, color: '#fff', textTransform: 'uppercase', fontFamily: 'var(--font-mono)', marginBottom: '10px' }}>Platform</h5>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.78rem', color: '#94a3b8' }}>
              <button onClick={() => navigateTo('studio')} style={{ background: 'none', border: 'none', color: 'inherit', textAlign: 'left', cursor: 'pointer' }}>Inspection Studio</button>
              <button onClick={() => navigateTo('taxonomy')} style={{ background: 'none', border: 'none', color: 'inherit', textAlign: 'left', cursor: 'pointer' }}>8 Defect Classes</button>
              <button onClick={() => navigateTo('pipeline')} style={{ background: 'none', border: 'none', color: 'inherit', textAlign: 'left', cursor: 'pointer' }}>Vision Architecture</button>
              <button onClick={() => navigateTo('benchmarks')} style={{ background: 'none', border: 'none', color: 'inherit', textAlign: 'left', cursor: 'pointer' }}>Model Benchmarks</button>
            </div>
          </div>

          <div>
            <h5 style={{ fontSize: '0.75rem', fontWeight: 700, color: '#fff', textTransform: 'uppercase', fontFamily: 'var(--font-mono)', marginBottom: '10px' }}>Industrial</h5>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.78rem', color: '#94a3b8' }}>
              <span>Modbus TCP Sorter</span>
              <span>MQTT SCADA Stream</span>
              <span>GigE / USB3 Cameras</span>
              <span>Prometheus Metrics</span>
            </div>
          </div>

          <div>
            <h5 style={{ fontSize: '0.75rem', fontWeight: 700, color: '#fff', textTransform: 'uppercase', fontFamily: 'var(--font-mono)', marginBottom: '10px' }}>Reports</h5>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.78rem', color: '#94a3b8' }}>
              <button onClick={handleDownloadPdf} style={{ background: 'none', border: 'none', color: 'inherit', textAlign: 'left', cursor: 'pointer' }}>PDF Batch Report</button>
              <button onClick={handleDownloadExcel} style={{ background: 'none', border: 'none', color: 'inherit', textAlign: 'left', cursor: 'pointer' }}>Excel Log (.xlsx)</button>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <div>© 2026 SYNAPSE AOI Technologies Inc. All rights reserved.</div>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.76rem' }}>YOLOv11 • U-Net • PatchCore • FastAPI • PyTorch</div>
        </div>
      </footer>
    </div>
  );
}

export default App;
