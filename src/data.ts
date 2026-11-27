export interface Defect {
  id: string;
  backendId?: number;
  type: string;
  severity: 'minor' | 'warning' | 'critical';
  x: number; // percentage (0 - 100)
  y: number; // percentage (0 - 100)
  width: number; // percentage
  height: number; // percentage
  confidence: number; // 0 to 1
  action: string;
  feedback?: 'confirm' | 'false_positive';
}

export interface BoardConfig {
  id: string;
  backendInspectionId?: number;
  name: string;
  color: string;
  image: string;
  gradcamImage?: string | null;
  serial: string;
  partNumber: string;
  layerCount: number;
  defects: Defect[];
  isLiveUpload?: boolean;
}

export const REMEDIATION_MAP: Record<string, string> = {
  missing_hole: 'Secondary micro-drilling operation needed; verify drill spindle.',
  mouse_bite: 'Perform CNC routing revision at coordinate intersection.',
  open_circuit: 'Manual solder bridge / jumper wire install required.',
  short_circuit: 'High-voltage copper whisker isolation / laser ablation required.',
  spur: 'Etching bath chemistry and immersion time adjustment recommended.',
  spurious_copper: 'Laser ablation or rinse cycle review for next etching phase.',
  missing_component: 'Feeder reload & SMT pick-and-place component mount.',
  misalignment: 'Optical fiducial recalibration on placement head.',
};

export function formatDefectLabel(raw: string): string {
  return raw
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function normalizeSeverity(sev: string): 'minor' | 'warning' | 'critical' {
  if (sev === 'critical' || sev === 'warning' || sev === 'minor') return sev;
  return 'warning';
}

export const INITIAL_BOARDS: BoardConfig[] = [
  {
    id: 'green-pcb',
    name: 'VerdeX-900 Multi-Layer',
    color: 'Green Substrate',
    image: '/pcb_clean_board.png',
    serial: 'SN-VRD-90214-A',
    partNumber: 'PN-VRD-REV3',
    layerCount: 8,
    defects: [
      {
        id: 'def-1',
        type: 'Mouse Bite',
        severity: 'warning',
        x: 24,
        y: 36,
        width: 8,
        height: 8,
        confidence: 0.945,
        action: REMEDIATION_MAP.mouse_bite,
      },
      {
        id: 'def-2',
        type: 'Open Circuit',
        severity: 'critical',
        x: 62,
        y: 44,
        width: 10,
        height: 5,
        confidence: 0.982,
        action: REMEDIATION_MAP.open_circuit,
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
        action: REMEDIATION_MAP.spurious_copper,
      },
    ],
  },
  {
    id: 'blue-pcb',
    name: 'AeroSpace Cobalt-V3',
    color: 'Blue Polyimide',
    image: '/pcb_blue_board.png',
    serial: 'SN-CBLT-77241-X',
    partNumber: 'PN-CBLT-AVIO',
    layerCount: 12,
    defects: [
      {
        id: 'def-4',
        type: 'Missing Hole',
        severity: 'minor',
        x: 32,
        y: 58,
        width: 6,
        height: 6,
        confidence: 0.967,
        action: REMEDIATION_MAP.missing_hole,
      },
      {
        id: 'def-5',
        type: 'Short Circuit',
        severity: 'critical',
        x: 54,
        y: 28,
        width: 9,
        height: 6,
        confidence: 0.941,
        action: REMEDIATION_MAP.short_circuit,
      },
      {
        id: 'def-6',
        type: 'Spur',
        severity: 'warning',
        x: 82,
        y: 65,
        width: 7,
        height: 7,
        confidence: 0.912,
        action: REMEDIATION_MAP.spur,
      },
    ],
  },
  {
    id: 'gold-pcb',
    name: 'Aurum-Core High-Speed',
    color: 'Gold ENIG Finish',
    image: '/pcb_clean_board.png',
    serial: 'SN-AUR-11093-G',
    partNumber: 'PN-AUR-ENIG',
    layerCount: 16,
    defects: [
      {
        id: 'def-7',
        type: 'Missing Component',
        severity: 'critical',
        x: 42,
        y: 48,
        width: 12,
        height: 10,
        confidence: 0.978,
        action: REMEDIATION_MAP.missing_component,
      },
      {
        id: 'def-8',
        type: 'Misalignment',
        severity: 'warning',
        x: 68,
        y: 72,
        width: 9,
        height: 8,
        confidence: 0.934,
        action: REMEDIATION_MAP.misalignment,
      },
    ],
  },
];

export const DEFECT_TAXONOMY = [
  {
    name: 'Missing Hole',
    severity: 'minor' as const,
    ipcClass: 'IPC-A-610 Class 2',
    description: 'Drill cycle missed via hole or through-hole pad perforation.',
    action: 'Check drill spindle speed, run secondary micro-drill operation.',
    tolerance: '±0.05mm diameter deviation',
  },
  {
    name: 'Mouse Bite',
    severity: 'warning' as const,
    ipcClass: 'IPC-A-610 Class 3',
    description: 'Breakaway tab edge roughness or nibbled board perimeter violation.',
    action: 'Calibrate CNC router bit feed rate and depth settings.',
    tolerance: 'Max 0.2mm edge protrusion',
  },
  {
    name: 'Open Circuit',
    severity: 'critical' as const,
    ipcClass: 'IPC-A-610 Class 3',
    description: 'Broken copper trace path causing total signal discontinuity.',
    action: 'Rework via conductive trace jumper or scrap damaged layer.',
    tolerance: '0% discontinuity allowed',
  },
  {
    name: 'Short Circuit',
    severity: 'critical' as const,
    ipcClass: 'IPC-A-610 Class 3',
    description: 'Unintended copper bridge causing electrical cross-coupling.',
    action: 'Laser trace ablation or manual de-bridging under microscope.',
    tolerance: 'Min 0.1mm trace clearance',
  },
  {
    name: 'Spur',
    severity: 'warning' as const,
    ipcClass: 'IPC-A-610 Class 2',
    description: 'Unwanted copper protrusion protruding from conductive trace line.',
    action: 'Adjust chemical etching bath temperature and immersion time.',
    tolerance: '<20% trace width reduction',
  },
  {
    name: 'Spurious Copper',
    severity: 'minor' as const,
    ipcClass: 'IPC-A-610 Class 2',
    description: 'Isolated specks of un-etched copper floating on dielectric substrate.',
    action: 'Review wash and rinse cycles in chemical etching unit.',
    tolerance: 'Max 0.15mm particle size',
  },
  {
    name: 'Missing Component',
    severity: 'critical' as const,
    ipcClass: 'IPC-A-610 Class 3',
    description: 'Empty SMT solder pad with missing IC, capacitor, or resistor.',
    action: 'Inspect feeder reel inventory and SMT suction nozzle vacuum.',
    tolerance: '100% component presence',
  },
  {
    name: 'Misalignment',
    severity: 'warning' as const,
    ipcClass: 'IPC-A-610 Class 2',
    description: 'SMT component rotated or shifted from target copper pad layout.',
    action: 'Perform optical fiducial camera calibration on placement machine.',
    tolerance: '<25% pad overhang',
  },
];
