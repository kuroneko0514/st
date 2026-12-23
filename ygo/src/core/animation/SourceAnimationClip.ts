import type { DamageBinding, DamageClip } from './DamageAnimationPlayer';

interface SourceBinding {
  path: number;
  typeID: number;
  attribute: number;
  customType?: number;
  isPPtrCurve?: number;
  isIntCurve?: number;
  script?: { m_FileID: number; m_PathID: string };
}

type SourceFloat = number | { $float: string };

/** The audited offline decoder's storage format. No Unity or Node API is used. */
export interface DecodedSourceClip {
  id: string;
  name: string;
  layout: { binding_values: number; streamed: number; dense: number; constant: number };
  bindings: Array<{ source_binding: SourceBinding; flat_channel_start: number; flat_channel_width: number }>;
  streamed: {
    curve_count: number;
    frames: Array<{
      time: SourceFloat;
      keys: Array<{ channel: number; coefficients: SourceFloat[] }>;
    }>;
  } | null;
  dense: {
    m_FrameCount: number;
    m_CurveCount: number;
    m_SampleRate: number;
    m_BeginTime: number;
    m_SampleArray: number[];
  };
  constant_values: number[];
  direct_curves: Record<string, unknown[]>;
  pptr_curve_mapping: unknown[];
  events: unknown[];
  start_time: number;
  stop_time: number;
  channel_storage_decoded: boolean;
  differences: unknown[];
}

export interface BoundSourceClip {
  clip: string;
  root: string | null;
  bindings: Array<{
    binding_index: number;
    status: string;
    source_binding: SourceBinding;
    target: { candidates: Array<{ object: string; relative_path: string }> };
    component?: { status: string; candidates: string[] };
    property?: { status: string; kind: string };
  }>;
  direct_curves: unknown[];
}

const ACTIVE_ATTRIBUTE = 2086281974;

function requireSource(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`Source animation cannot be adapted: ${message}`);
}

function nonnegativeInteger(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0;
}

function sameBinding(left: SourceBinding, right: SourceBinding): boolean {
  return (
    left.path === right.path &&
    left.typeID === right.typeID &&
    left.attribute === right.attribute &&
    (left.customType ?? 0) === (right.customType ?? 0) &&
    (left.isPPtrCurve ?? 0) === (right.isPPtrCurve ?? 0) &&
    (left.isIntCurve ?? 0) === (right.isIntCurve ?? 0) &&
    (left.script?.m_FileID ?? 0) === (right.script?.m_FileID ?? 0) &&
    (left.script?.m_PathID ?? '0') === (right.script?.m_PathID ?? '0')
  );
}

/** Adapt one verified consumer, never guess a root by clip name. This currently
 * supports local TRS and GameObject active curves. Events, direct curves and
 * component properties require their own adapters and fail explicitly here.
 * This is clip sampling, not Animator/Timeline state-machine acceptance. */
export function adaptSourceAnimationClip(
  contentSha256: string,
  decoded: DecodedSourceClip,
  bound: BoundSourceClip,
): DamageClip {
  requireSource(/^[a-f0-9]{64}$/.test(contentSha256), 'invalid content identity');
  requireSource(bound.clip === `${contentSha256}/${decoded.id}`, 'clip identities differ');
  requireSource(bound.root, 'consumer root is unresolved');
  requireSource(decoded.channel_storage_decoded && decoded.differences.length === 0, 'channel storage has differences');
  requireSource(decoded.events.length === 0, 'animation events need an event adapter');
  requireSource(
    bound.direct_curves.length === 0 && Object.values(decoded.direct_curves).every(curves => curves.length === 0),
    'direct curves need a curve adapter',
  );
  requireSource(decoded.pptr_curve_mapping.length === 0, 'object reference curves need an object adapter');
  requireSource(
    Number.isFinite(decoded.start_time) &&
      Number.isFinite(decoded.stop_time) &&
      Number.isFinite(decoded.stop_time - decoded.start_time) &&
      decoded.stop_time >= decoded.start_time,
    'invalid time interval',
  );

  const layout = decoded.layout;
  requireSource(
    [layout.binding_values, layout.streamed, layout.dense, layout.constant].every(nonnegativeInteger),
    'invalid channel counts',
  );
  requireSource(layout.binding_values === layout.streamed + layout.dense + layout.constant, 'storage layout differs');
  requireSource(
    decoded.constant_values.length === layout.constant && decoded.constant_values.every(Number.isFinite),
    'invalid constant storage',
  );
  requireSource(decoded.bindings.length === bound.bindings.length, 'binding counts differ');
  requireSource(decoded.bindings.length > 0, 'empty clip has no GameObject bindings');
  let cursor = 0;
  const bindings: DamageBinding[] = decoded.bindings.map((storage, index) => {
    const result = bound.bindings[index],
      source = storage.source_binding;
    requireSource(
      result.binding_index === index && sameBinding(source, result.source_binding),
      `binding ${index} differs`,
    );
    requireSource(
      result.status === 'resolved' &&
        result.target.candidates.length === 1 &&
        result.component?.status === 'resolved' &&
        result.component.candidates.length === 1 &&
        result.property?.status === 'resolved',
      `binding ${index} is unresolved`,
    );
    const transform =
      source.typeID === 4 && [1, 2, 3, 4].includes(source.attribute) && result.property.kind === 'transform';
    const active =
      source.typeID === 1 && source.attribute === ACTIVE_ATTRIBUTE && result.property.kind === 'serialized_field';
    requireSource(
      (transform || active) && !source.customType && !source.isPPtrCurve && !(transform && source.isIntCurve),
      `binding ${index} needs a component property adapter`,
    );
    const width = transform ? (source.attribute === 2 ? 4 : 3) : 1;
    requireSource(
      storage.flat_channel_start === cursor && storage.flat_channel_width === width,
      `binding ${index} layout differs`,
    );
    cursor += width;
    const target = result.target.candidates[0];
    requireSource(
      typeof target.object === 'string' && target.object.length > 0,
      `binding ${index} lacks an object identity`,
    );
    const isRoot = source.path === 0;
    requireSource(!isRoot || target.object === bound.root, `binding ${index} root differs`);
    return {
      binding_index: index,
      resolved_path: target.relative_path,
      target_object_id: target.object,
      is_root_binding: isRoot,
      type_id: source.typeID,
      attribute: source.attribute,
      flat_channel_start: storage.flat_channel_start,
      flat_channel_width: width,
    };
  });
  requireSource(cursor === layout.binding_values, 'binding channel total differs');

  const dense = decoded.dense;
  requireSource(
    dense.m_CurveCount === layout.dense &&
      nonnegativeInteger(dense.m_FrameCount) &&
      dense.m_SampleArray.length === dense.m_FrameCount * layout.dense &&
      dense.m_SampleArray.every(Number.isFinite),
    'invalid dense storage',
  );
  requireSource(
    layout.dense === 0 ||
      (dense.m_FrameCount > 0 &&
        Number.isFinite(dense.m_BeginTime) &&
        Number.isFinite(dense.m_SampleRate) &&
        dense.m_SampleRate > 0),
    'invalid dense timing',
  );

  requireSource(decoded.streamed && decoded.streamed.curve_count === layout.streamed, 'invalid streamed storage');
  const populatedChannels = new Set<number>();
  let previousTime = -Infinity;
  const frames: DamageClip['streamed_clip']['decoded_frames'] = decoded.streamed.frames.map(frame => {
    // Sentinel frames initialize Unity's stream. They are never a sample at t=0.
    if (typeof frame.time !== 'number' || frame.time <= -3e38) {
      const special = typeof frame.time === 'number' ? 'negative_float_max' : frame.time.$float;
      requireSource(['negative_float_max', '-inf', 'inf'].includes(special), 'unknown streamed time sentinel');
      return { time: null, time_special: special, keys: [] };
    }
    requireSource(Number.isFinite(frame.time) && frame.time > previousTime, 'streamed times are not increasing');
    previousTime = frame.time;
    const frameChannels = new Set<number>();
    return {
      time: frame.time,
      time_special: null,
      keys: frame.keys.map(key => {
        requireSource(
          nonnegativeInteger(key.channel) && key.channel < layout.streamed && !frameChannels.has(key.channel),
          'invalid or repeated streamed channel',
        );
        requireSource(
          key.coefficients.length === 4 &&
            key.coefficients.every(value => typeof value === 'number' && Number.isFinite(value)),
          'nonfinite streamed coefficients need a separate adapter',
        );
        const coefficients = key.coefficients as [number, number, number, number];
        frameChannels.add(key.channel);
        populatedChannels.add(key.channel);
        return {
          channel_index: key.channel,
          value: coefficients[3],
          out_slope: coefficients[2],
          in_slope: null,
          source_coefficients: coefficients,
        };
      }),
    };
  });
  requireSource(populatedChannels.size === layout.streamed, 'a streamed channel only has sentinel data');

  return {
    clip_name: decoded.name,
    logical_clip_name: decoded.name,
    binding_root: { root_game_object_name: null, root_object_id: bound.root },
    metadata: { start_time: decoded.start_time, stop_time: decoded.stop_time },
    bindings,
    channel_layout: {
      flat_channel_count: layout.binding_values,
      channel_storage: {
        streamed: { start: 0, count: layout.streamed },
        dense: { start: layout.streamed, count: layout.dense },
        constant: { start: layout.streamed + layout.dense, count: layout.constant },
      },
    },
    constant_values: decoded.constant_values,
    dense_clip: {
      begin_time: dense.m_BeginTime,
      curve_count: dense.m_CurveCount,
      frame_count: dense.m_FrameCount,
      sample_rate: dense.m_SampleRate,
      sample_array: dense.m_SampleArray,
    },
    streamed_clip: { decoded_frames: frames },
  };
}
