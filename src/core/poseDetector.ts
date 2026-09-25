import { FilesetResolver, PoseLandmarker, type PoseLandmarkerResult } from '@mediapipe/tasks-vision';

const BASE = import.meta.env.BASE_URL;

export interface Detector {
  landmarker: PoseLandmarker;
  delegate: 'GPU' | 'CPU';
}

export async function createDetector(numPoses = 1): Promise<Detector> {
  const fileset = await FilesetResolver.forVisionTasks(`${BASE}wasm`);
  for (const delegate of ['GPU', 'CPU'] as const) {
    try {
      const landmarker = await PoseLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: `${BASE}models/pose_landmarker_lite.task`, delegate },
        runningMode: 'VIDEO',
        numPoses,
      });
      return { landmarker, delegate };
    } catch (err) {
      if (delegate === 'CPU') throw err;
      console.warn('GPU delegate unavailable, falling back to CPU', err);
    }
  }
  throw new Error('unreachable');
}

export type { PoseLandmarkerResult };
