// Types mirroring motionSpec.schema.json

export type CubicBezier = [number, number, number, number];
export type EasingValue = CubicBezier | 'linear' | 'ease' | 'ease-in' | 'ease-out' | 'ease-in-out';
export type NumericOrExpr = number | string;

export interface ParameterDef {
  type: 'number' | 'string' | 'boolean' | 'enum';
  default: unknown;
  description?: string;
  enum?: unknown[];
  min?: number;
  max?: number;
  locked?: boolean;
}

export interface TransformComponents {
  rotateXDeg?: NumericOrExpr;
  rotateYDeg?: NumericOrExpr;
  rotateZDeg?: NumericOrExpr;
  translateXPx?: NumericOrExpr;
  translateYPx?: NumericOrExpr;
  translateZPx?: NumericOrExpr;
  scale?: NumericOrExpr;
  scaleX?: NumericOrExpr;
  scaleY?: NumericOrExpr;
}

export interface RolePropertySet {
  transform?: TransformComponents;
  opacity?: NumericOrExpr;
}

export interface TransitionDef {
  property: 'transform' | 'opacity' | 'transform, opacity' | 'all';
  durationMs: number;
  easing: EasingValue;
  delayMs?: number;
}

export interface InterpolationDef {
  transform?: 'cssTransformDecomposition' | 'linearComponents';
  rotate3D?: 'angleLinear' | 'quaternionSlerp';
}

export interface SmoothingDef {
  method: 'lerp' | 'spring';
  timeConstantMs: number;
}

export interface StateDef {
  set: Record<string, RolePropertySet>;
  transition?: TransitionDef;
  interpolation?: InterpolationDef;
  smoothing?: SmoothingDef;
}

export interface TriggerDef {
  type: 'hover' | 'focusWithin' | 'focusVisible' | 'active' | 'classPresent' | 'pointerMove' | 'pointerLeave' | 'groupHover';
  role: string;
  class?: string;
  media?: string;
  throttleMs?: number;
}

export interface RuleDef {
  trigger: TriggerDef;
  to: string;
  priority: number;
}

export interface StateMachineDef {
  defaultState: string;
  states: Record<string, StateDef>;
  rules: RuleDef[];
}

export interface PerspectiveDef {
  role: string;
  model: 'absolutePx' | 'relativeToTargetWidth';
  valuePx?: number;
  factor?: number;
  clampPx?: [number, number];
  origin?: { x: string; y: string };
}

export interface StyleDef {
  transformOrigin?: string;
  transformStyle?: 'flat' | 'preserve-3d';
  willChange?: string[];
  gpuHint?: 'none' | 'translateZ0';
  perspective?: PerspectiveDef;
}

export interface DeviceRule {
  when: string;
  [key: string]: unknown;
}

export interface ReducedMotionDef {
  mediaQuery: '(prefers-reduced-motion: reduce)';
  policy: 'disableTransitionsAndLockIdle' | 'disablePointerTrackingAndLockIdle' | 'reduceAmplitude';
  lockState: string;
}

export interface ResponsiveOverride {
  media: string;
  overrides: Record<string, unknown>;
}

export interface Behavior {
  derivationLanguage: 'es-expression' | 'jsonlogic';
  parameters: Record<string, ParameterDef>;
  derivations?: Record<string, string>;
  style: StyleDef;
  stateMachine: StateMachineDef;
  deviceRules: DeviceRule[];
  reducedMotion: ReducedMotionDef;
  responsiveOverrides?: ResponsiveOverride[];
}

export interface RoleDef {
  description: string;
  required: boolean;
}

export interface Contract {
  roles: Record<string, RoleDef>;
  relationships: string[];
}

export interface IoWrite {
  role: string;
  property: string;
  mode: 'override' | 'additive';
  priority: number;
}

export interface IoRead {
  role: string;
  property: string;
}

export interface IoDef {
  writes: IoWrite[];
  reads?: IoRead[];
  dependsOn?: string[];
}

export interface ProbeDef {
  role: string;
  metric: string;
  method: 'computedStyle' | 'computedTransformDecompose' | 'domAttribute';
}

export interface AssertDef {
  op: 'equals' | 'approx' | 'notEquals' | 'inRange' | 'matchesRegex' | 'changes';
  value: number | string | null;
  tolerance?: number;
  min?: number;
  max?: number;
  regex?: string;
  state?: string;
}

export interface AcceptanceCheck {
  id: string;
  probe: ProbeDef;
  assert: AssertDef;
}

export interface Acceptance {
  checks: AcceptanceCheck[];
}

export interface MotionSpec {
  id: string;
  version: string;
  kind: 'motionSpec';
  tags?: string[];
  source?: {
    url?: string;
    capturedAt?: string;
    evidence?: string[];
  };
  contract: Contract;
  binding?: Record<string, string>;
  io: IoDef;
  behavior: Behavior;
  acceptance: Acceptance;
}

// Eval pipeline types

export interface EvalConfig {
  specs: string[];
  k: number;
  model: string;
  headless: boolean;
  viewport: { width: number; height: number };
  outputDir: string;
  timeout: number;
  temperatures: number[];
}

export interface CheckResult {
  checkId: string;
  passed: boolean;
  expected: string;
  actual: string;
  state: string;
  message: string;
}

export interface AttemptResult {
  specId: string;
  attemptIndex: number;
  temperature: number;
  generatedHtml: string;
  renderSuccess: boolean;
  checks: CheckResult[];
  passCount: number;
  totalChecks: number;
  score: number;
  screenshots: Record<string, string>;
  consoleErrors: string[];
  durationMs: number;
}

export interface SpecResult {
  specId: string;
  difficulty: number;
  bestScore: number;
  avgScore: number;
  passAtK: number;
  allChecksPassed: boolean;
  attempts: AttemptResult[];
}

export interface EvalReport {
  timestamp: string;
  config: EvalConfig;
  specResults: SpecResult[];
  overallScore: number;
  overallPassAtK: number;
}
