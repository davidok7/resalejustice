import { createSampleCase } from '../modules/vinted-uk/sample';
import { useCaseStore } from '../store/useCaseStore';

/** Builds the fictional Vinted UK sample case on this device and makes it the current case. */
export async function loadSampleCase(): Promise<string> {
  const state = await createSampleCase();
  useCaseStore.getState().create(state);
  return state.id;
}
