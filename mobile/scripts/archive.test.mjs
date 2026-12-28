import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { runInNewContext } from 'node:vm'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import ts from 'typescript'
const require = createRequire(import.meta.url)

test('1.1.0 uses the same store identity and pinned archive profiles', () => {
  const { expo } = require('../app.json')
  const { build } = require('../eas.json')
  assert.equal(expo.version, '1.1.0')
  assert.equal(expo.version, require('../package.json').version)
  assert.equal(expo.android.package, 'zw.co.npl.mobile')
  assert.equal(expo.ios.bundleIdentifier, expo.android.package)
  for (const name of ['archive-only', 'android-closed']) {
    assert.equal(build[name].env.EXPO_PUBLIC_NPL_ARCHIVE_ONLY, 'true')
    assert.equal(build[name].distribution, 'store')
    assert.equal(build[name].autoIncrement, false)
  }
  assert.equal(build['android-closed'].android.buildType, 'app-bundle')
})

const archiveCode = ts.transpileModule(readFileSync(new URL('../src/lib/archive-mode.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText

for (const setting of [undefined, 'true', 'false']) {
  test('archive release stays read-only when the server switches to live, flag=' + setting, async () => {
    const api = {}
    const reads = []
    const network = []
    const archive = {
      clearArchiveCache() {},
      readArchive: (root, path) => { reads.push([root, path]); return [] },
    }
    runInNewContext(archiveCode, {
      exports: api, AbortController, URL, setTimeout, clearTimeout,
      process: { env: { NODE_ENV: 'production', EXPO_PUBLIC_NPL_ARCHIVE_ONLY: setting } },
      require: id => ({ react: {}, '../shared/archiveLookup': archive, './feed': { API: 'https://live.invalid' } })[id],
      fetch: async url => { network.push(url); return { ok: true, json: async () => ({ mode: 'live' }) } },
    })
    assert.equal(api.isArchiveMode(), true)
    await api.archiveAwareRequest('/public/results')
    assert.equal(api.isArchiveMode(), true)
    await assert.rejects(api.archiveAwareRequest('/public/supporters', undefined, { method: 'POST' }), /read-only/)
    assert.deepEqual(network, ['https://npl.co.zw/archive/config.json'])
    assert.deepEqual(reads, [['https://npl.co.zw/archive', '/public/results']])
  })
}
