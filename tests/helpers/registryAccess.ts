/**
 * Test helper: exposes the registry plus a dummy-module placeholder id so the
 * contract test can prove core code never branches on "vinted-uk".
 */
import { ACTIVE_MODULE_ID, MODULES, ROADMAP_MODULES, getModule, listActiveModules } from '../../src/modules/registry';
import { dummyModule } from '../fixtures/dummy-module';

export { ACTIVE_MODULE_ID, ROADMAP_MODULES, getModule, listActiveModules };
export const MODULE_PLACEHOLDER = dummyModule.id;
export const MODULE_IDS = Object.keys(MODULES);
