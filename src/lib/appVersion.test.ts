import test from 'node:test';
import assert from 'node:assert/strict';
import { hasNewWebBuild, isNativeApkOutdated } from './appVersion';

test('hasNewWebBuild detects changed build IDs accurately', () => {
  assert.equal(hasNewWebBuild('build-1', { buildId: 'build-1' }), false);
  assert.equal(hasNewWebBuild('build-1', { buildId: 'build-2' }), true);
  assert.equal(hasNewWebBuild('build-1', { buildId: ' build-1 ' }), false);
  assert.equal(hasNewWebBuild(null, { buildId: 'build-2' }), false);
  assert.equal(hasNewWebBuild('build-1', null), false);
});

test('isNativeApkOutdated handles optional versionCode safely', () => {
  assert.equal(isNativeApkOutdated(10, 12), true);
  assert.equal(isNativeApkOutdated(12, 12), false);
  assert.equal(isNativeApkOutdated(15, 12), false);
  assert.equal(isNativeApkOutdated(null, 12), false);
  assert.equal(isNativeApkOutdated(10, null), false);
});
