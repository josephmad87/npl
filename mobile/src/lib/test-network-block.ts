// Optional simulator-only check: reject API calls without touching the live service.
if (__DEV__ && process.env.EXPO_PUBLIC_BLOCK_HEROKU_FOR_TESTS === 'true') {
  const request = globalThis.fetch
  globalThis.fetch = (input, init) => {
    const address = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    try {
      const hostname = new URL(address).hostname.toLowerCase()
      if (hostname.endsWith('.herokuapp.com') || hostname === 'admin.npl.co.zw') {
        console.log('[archive test] Blocked live API request')
        return Promise.reject(new Error('Live API blocked for archive testing.'))
      }
    } catch { /* Let fetch handle invalid URLs. */ }
    return request(input, init)
  }
  void globalThis.fetch('https://npl-dbd64439b135.herokuapp.com/api/v1/public/news?page_size=1')
    .then(() => console.error('[archive test] API block failed'))
    .catch(() => console.log('[archive test] API block verified'))
}
