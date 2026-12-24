import assert from 'node:assert/strict'
import test from 'node:test'

import handler, {
  hasKnownRouteShape,
  matchSeoPath,
} from '../netlify/edge-functions/link-preview.js'

const match = {
  id: 42,
  home_team_id: 1,
  away_team_id: 2,
  home_team: { name: 'Old Hararians' },
  away_team: { name: 'Scorpions Cricket Club' },
  season: {
    slug: 'mens-super-40-2026',
    name: "Men's Super 40 2026",
    league: { slug: 'npl-super-40', name: 'NPL Super 40' },
  },
}

function htmlContext() {
  return {
    next: async () =>
      new Response('<!doctype html><html><head><title>NPL</title></head><body><div id="root"></div></body></html>', {
        headers: { 'content-type': 'text/html' },
      }),
  }
}

test('match paths require both real team names', () => {
  assert.equal(matchSeoPath(match, '', ''), null)
  assert.equal(
    matchSeoPath(match, 'Old Hararians', 'Scorpions Cricket Club'),
    '/leagues/npl-super-40/seasons/mens-super-40-2026/matches/42/old-hararians-vs-scorpions-cricket-club',
  )
})

test('only declared application route shapes are accepted', () => {
  assert.equal(hasKnownRouteShape('/fixtures'), true)
  assert.equal(hasKnownRouteShape('/teams/old-hararians'), true)
  assert.equal(hasKnownRouteShape('/news/story/extra'), false)
  assert.equal(hasKnownRouteShape('/definitely-missing'), false)
})

test('unknown client route returns genuine 404 HTML and noindex', async () => {
  const response = await handler(
    new Request('https://npl.co.zw/definitely-missing'),
    htmlContext(),
  )
  assert.equal(response.status, 404)
  assert.match(await response.text(), /name="robots" content="noindex,follow"/)
})

test('missing dynamic resource returns 404 but API outage does not', async (context) => {
  const originalFetch = globalThis.fetch
  context.after(() => {
    globalThis.fetch = originalFetch
  })

  globalThis.fetch = async () => new Response(null, { status: 404 })
  const missing = await handler(
    new Request('https://npl.co.zw/news/missing-story'),
    htmlContext(),
  )
  assert.equal(missing.status, 404)

  globalThis.fetch = async () => new Response(null, { status: 503 })
  const unavailable = await handler(
    new Request('https://npl.co.zw/news/real-story'),
    htmlContext(),
  )
  assert.equal(unavailable.status, 200)
})

test('malformed match slugs redirect to the canonical team URL', async (context) => {
  const originalFetch = globalThis.fetch
  context.after(() => {
    globalThis.fetch = originalFetch
  })
  globalThis.fetch = async (url) => {
    assert.match(String(url), /\/public\/matches\/42$/)
    return Response.json(match)
  }

  const response = await handler(
    new Request(
      'https://npl.co.zw/leagues/npl-super-40/seasons/mens-super-40-2026/matches/42/-vs-',
    ),
    htmlContext(),
  )
  assert.equal(response.status, 301)
  assert.equal(
    response.headers.get('location'),
    'https://npl.co.zw/leagues/npl-super-40/seasons/mens-super-40-2026/matches/42/old-hararians-vs-scorpions-cricket-club',
  )
})

test('sitemap resolves team IDs instead of emitting empty match slugs', async (context) => {
  const originalFetch = globalThis.fetch
  context.after(() => {
    globalThis.fetch = originalFetch
  })
  globalThis.fetch = async (rawUrl) => {
    const url = new URL(String(rawUrl))
    if (url.pathname.endsWith('/public/teams')) {
      return Response.json({
        items: [
          { id: 1, name: 'Old Hararians', slug: 'old-hararians' },
          { id: 2, name: 'Scorpions Cricket Club', slug: 'scorpions-cricket-club' },
        ],
        total: 2,
      })
    }
    if (url.pathname.endsWith('/public/fixtures')) {
      return Response.json({ items: [{ ...match, home_team: null, away_team: null }], total: 1 })
    }
    return Response.json({ items: [], total: 0 })
  }

  const response = await handler(
    new Request('https://npl.co.zw/sitemap.xml'),
    htmlContext(),
  )
  const sitemap = await response.text()
  assert.doesNotMatch(sitemap, /\/-vs-/)
  assert.match(sitemap, /old-hararians-vs-scorpions-cricket-club/)
})

test('legacy route aliases use permanent redirects', async () => {
  const response = await handler(
    new Request('https://npl.co.zw/shop'),
    htmlContext(),
  )

  assert.equal(response.status, 301)
  assert.equal(response.headers.get('location'), 'https://npl.co.zw/merchandise')
})

test('older club and league names redirect to existing canonical pages', async () => {
  const aliases = [
    ['/teams/Takashinga%20Patriots%202', '/teams/takashinga-patriots-2'],
    ['/teams/Amakhosi%201%20Cricket%20Club', '/teams/amakhosi-1'],
    ['/teams/Eastern%20Titans', '/teams/eastern-titans'],
    ['/teams/Mbizo%20Cricket%20Club', '/teams/mbizo'],
    ['/teams/Queens%20Cricket%20Club', '/teams/queens-mens'],
    ['/teams/Rimuka%20Cricket%20Club', '/teams/rimuka'],
    ['/teams/Takashinga%20Patriots%201', '/teams/takashinga-patriots-1'],
    ['/women/seasons?leagueSlug=wnpl', '/leagues/womens-npl'],
    [
      '/leagues/NPL%20T20%20Blast/seasons/Men%27s%20NPL%20Blast%202026',
      '/leagues/npl-t20-blast/seasons/mens-t20-blast-2026',
    ],
    ['/mens/seasons?leagueSlug=NPL+Men%27s', '/leagues/npl-super-40'],
    ['/leagues/NPL%20Men%27s', '/leagues/npl-super-40'],
  ]

  for (const [source, target] of aliases) {
    const response = await handler(
      new Request(`https://npl.co.zw${source}`),
      htmlContext(),
    )
    assert.equal(response.status, 301, source)
    assert.equal(response.headers.get('location'), `https://npl.co.zw${target}`, source)
  }
})

test('player preview exposes club and actual career record to crawlers', async (context) => {
  const originalFetch = globalThis.fetch
  context.after(() => {
    globalThis.fetch = originalFetch
  })
  globalThis.fetch = async (rawUrl) => {
    const path = new URL(String(rawUrl)).pathname
    if (path.endsWith('/public/players/sample-player')) {
      return Response.json({
        full_name: 'Sample Player',
        team_id: 1,
        role: 'Bowler',
        matches_played: 9,
        runs_scored: 85,
        wickets_taken: 2,
        catches: 3,
      })
    }
    if (path.endsWith('/public/teams')) {
      return Response.json({ items: [{ id: 1, name: 'Old Hararians', slug: 'old-hararians' }], total: 1 })
    }
    throw new Error(`Unexpected request: ${path}`)
  }

  const response = await handler(
    new Request('https://npl.co.zw/players/sample-player'),
    htmlContext(),
  )
  const html = await response.text()
  assert.equal(response.status, 200)
  assert.match(html, /Sample Player plays for Old Hararians/)
  assert.match(html, /Career record: 9 matches, 85 runs, 2 wickets, 3 catches/)
  assert.match(html, /href="\/teams\/old-hararians"/)
  assert.match(html, /"affiliation":\{"@type":"SportsTeam","name":"Old Hararians"\}/)
})

test('youth hub serves its competition context and routes in initial HTML', async () => {
  const response = await handler(
    new Request('https://npl.co.zw/youth'),
    htmlContext(),
  )
  const html = await response.text()
  assert.equal(response.status, 200)
  assert.match(html, /U13 and U15 competitions/)
  assert.match(html, /href="\/youth\/fixtures"/)
  assert.match(html, /href="\/youth\/results"/)
  assert.match(html, /href="\/youth\/teams"/)
  assert.match(html, /href="\/youth\/seasons"/)
})

test('numeric merchandise URLs redirect to a descriptive canonical path', async (context) => {
  const originalFetch = globalThis.fetch
  context.after(() => {
    globalThis.fetch = originalFetch
  })
  globalThis.fetch = async (rawUrl) => {
    assert.match(String(rawUrl), /\/public\/merchandise\/34$/)
    return Response.json({ id: 34, name: 'Takashinga Flame Bucket Hat' })
  }

  const response = await handler(
    new Request('https://npl.co.zw/merchandise/34'),
    htmlContext(),
  )

  assert.equal(response.status, 301)
  assert.equal(
    response.headers.get('location'),
    'https://npl.co.zw/merchandise/takashinga-flame-bucket-hat-34',
  )
})

test('WhatsApp receives an optimised main product image in Open Graph metadata', async (context) => {
  const originalFetch = globalThis.fetch
  context.after(() => {
    globalThis.fetch = originalFetch
  })
  const product = {
    id: 69,
    name: 'Takashinga Flame Jersey',
    description: 'Official Takashinga Flame Jersey.',
    image_url: 'https://images.example.com/flame-jersey.png',
    image_url_2: '',
    image_url_3: '',
  }
  globalThis.fetch = async (rawUrl) => {
    assert.match(String(rawUrl), /\/public\/merchandise\/69$/)
    return Response.json(product)
  }

  const response = await handler(
    new Request('https://npl.co.zw/merchandise/takashinga-flame-jersey-69', {
      headers: { 'user-agent': 'WhatsApp/2.26.1' },
    }),
    htmlContext(),
  )
  const html = await response.text()

  assert.equal(response.status, 200)
  assert.match(
    html,
    /<link rel="canonical" href="https:\/\/npl\.co\.zw\/merchandise\/takashinga-flame-jersey-69"/,
  )
  assert.match(
    html,
    /<meta property="og:image" content="https:\/\/npl\.co\.zw\/\.netlify\/images\?url=https%3A%2F%2Fimages\.example\.com%2Fflame-jersey\.png&amp;w=1200&amp;fm=jpg&amp;q=82"/,
  )
  assert.match(
    html,
    /<meta property="og:image:secure_url" content="https:\/\/npl\.co\.zw\/\.netlify\/images\?url=https%3A%2F%2Fimages\.example\.com%2Fflame-jersey\.png&amp;w=1200&amp;fm=jpg&amp;q=82"/,
  )
  assert.match(
    html,
    /<meta property="og:image:type" content="image\/jpeg"/,
  )
})

test('merchandise enquiry pages avoid purchase offers in structured data', async (context) => {
  const originalFetch = globalThis.fetch
  context.after(() => {
    globalThis.fetch = originalFetch
  })
  const products = {
    69: {
      id: 69,
      name: 'Takashinga Flame Jersey',
      price_text: '',
      variants: [
        { label: 'Maroon', price_text: 'USD $15', price_minor: null, currency: 'USD', stock_quantity: null, status: 'active' },
        { label: 'Gold', price_text: 'USD $15', price_minor: null, currency: 'USD', stock_quantity: 0, allow_backorder: false, status: 'active' },
      ],
    },
    34: {
      id: 34,
      name: 'Takashinga Flame Reversible Bucket Hat',
      price_text: 'USD $8',
      variants: [
        { label: 'Maroon', price_text: 'USD $8', price_minor: null, currency: 'USD', stock_quantity: 4, status: 'active' },
        { label: 'Gold', price_text: 'USD $8', price_minor: null, currency: 'USD', stock_quantity: null, status: 'inactive' },
      ],
    },
  }
  globalThis.fetch = async (rawUrl) => {
    const id = Number(String(rawUrl).match(/\/public\/merchandise\/(\d+)$/)?.[1])
    return Response.json(products[id])
  }

  for (const [path, expectedName] of [
    ['/merchandise/takashinga-flame-jersey-69', 'Takashinga Flame Jersey'],
    ['/merchandise/takashinga-flame-reversible-bucket-hat-34', 'Takashinga Flame Reversible Bucket Hat'],
  ]) {
    const response = await handler(new Request(`https://npl.co.zw${path}`), htmlContext())
    const html = await response.text()
    const items = [...html.matchAll(/<script type="application\/ld\+json" data-npl-edge-jsonld>(.*?)<\/script>/gs)]
      .map((match) => JSON.parse(match[1]))
    const page = items.find((item) => item['@type'] === 'WebPage' && item.url === `https://npl.co.zw${path}`)
    assert.equal(page?.name, expectedName)
    assert.ok(items.every((item) => item['@type'] !== 'Product' && !('offers' in item)))
    assert.match(html, /<meta property="og:type" content="website"/)
  }
})

test('unpriced merchandise does not publish an invalid Product snippet', async (context) => {
  const originalFetch = globalThis.fetch
  context.after(() => {
    globalThis.fetch = originalFetch
  })
  globalThis.fetch = async () => Response.json({
    id: 90,
    name: 'Unpriced shirt',
    price_text: '',
    variants: [{ price_text: 'Contact us', price_minor: null, currency: 'USD', status: 'active' }],
  })

  const response = await handler(new Request('https://npl.co.zw/merchandise/unpriced-shirt-90'), htmlContext())
  const html = await response.text()
  assert.doesNotMatch(html, /"@type":"Product"/)
})

test('registered historical slugs redirect directly to the current URL', async (context) => {
  const originalFetch = globalThis.fetch
  context.after(() => {
    globalThis.fetch = originalFetch
  })
  globalThis.fetch = async (rawUrl) => {
    const url = new URL(String(rawUrl))
    assert.equal(url.pathname.endsWith('/public/seo/redirect'), true)
    assert.equal(url.searchParams.get('path'), '/teams/old-name')
    return Response.json({
      source_path: '/teams/old-name',
      target_path: '/teams/current-name',
      status_code: 301,
    })
  }

  const response = await handler(
    new Request('https://npl.co.zw/teams/old-name'),
    htmlContext(),
  )

  assert.equal(response.status, 301)
  assert.equal(response.headers.get('location'), 'https://npl.co.zw/teams/current-name')
})

test('article HTML includes editorial metadata, schema, breadcrumbs and crawlable content', async (context) => {
  const originalFetch = globalThis.fetch
  context.after(() => {
    globalThis.fetch = originalFetch
  })
  globalThis.fetch = async (rawUrl) => {
    const url = new URL(String(rawUrl))
    if (url.pathname.endsWith('/public/seo/redirect')) {
      return Response.json({}, { status: 404 })
    }
    if (url.pathname.endsWith('/public/news/final-report')) {
      return Response.json({
        title: 'Final report',
        slug: 'final-report',
        excerpt: 'The deciding match report.',
        seo_title: 'NPL final report',
        seo_description: 'Official report from the NPL final.',
        featured_image_url: '/uploads/final.webp',
        author_name: 'NPL Media',
        tags: ['final', 'report'],
        published_at: '2026-08-31T12:00:00Z',
        updated_at: '2026-09-01T08:00:00Z',
      })
    }
    return Response.json({}, { status: 404 })
  }

  const response = await handler(
    new Request('https://npl.co.zw/news/final-report?v=2026-09-01T08%3A00%3A00Z', {
      headers: { 'user-agent': 'WhatsApp/2.26.1' },
    }),
    htmlContext(),
  )
  const html = await response.text()

  assert.equal(response.status, 200)
  assert.match(html, /<title>NPL final report \| National Premier League<\/title>/)
  assert.match(html, /<link rel="canonical" href="https:\/\/npl\.co\.zw\/news\/final-report"/)
  assert.match(html, /<meta property="og:url" content="https:\/\/npl\.co\.zw\/news\/final-report\?v=2026-09-01T08%3A00%3A00Z"/)
  assert.match(
    html,
    /<meta property="og:image" content="https:\/\/npl\.co\.zw\/\.netlify\/images\?url=https%3A%2F%2Fadmin\.npl\.co\.zw%2Fuploads%2Ffinal\.webp&amp;w=1200&amp;fm=jpg&amp;q=82"/,
  )
  assert.match(html, /<meta property="og:image:type" content="image\/jpeg"/)
  assert.match(html, /"@type":"NewsArticle"/)
  assert.match(html, /"@type":"BreadcrumbList"/)
  assert.match(html, /data-npl-edge-prerender/)
  assert.match(html, /<h1>Final report<\/h1>/)
})

test('sitemap emits lastmod for dated editorial and managed content', async (context) => {
  const originalFetch = globalThis.fetch
  context.after(() => {
    globalThis.fetch = originalFetch
  })
  globalThis.fetch = async (rawUrl) => {
    const url = new URL(String(rawUrl))
    if (url.pathname.endsWith('/public/news')) {
      return Response.json({
        items: [
          {
            slug: 'dated-story',
            updated_at: '2026-09-01T10:30:00Z',
          },
        ],
        total: 1,
      })
    }
    if (url.pathname.endsWith('/public/site-pages/safeguarding')) {
      return Response.json({
        slug: 'safeguarding',
        updated_at: '2026-08-30T09:00:00Z',
      })
    }
    return Response.json({ items: [], total: 0 })
  }

  const response = await handler(
    new Request('https://npl.co.zw/sitemap.xml'),
    htmlContext(),
  )
  const sitemap = await response.text()

  assert.match(
    sitemap,
    /<loc>https:\/\/npl\.co\.zw\/news\/dated-story<\/loc><lastmod>2026-09-01T10:30:00\.000Z<\/lastmod>/,
  )
  assert.match(
    sitemap,
    /<loc>https:\/\/npl\.co\.zw\/safeguarding<\/loc><lastmod>2026-08-30T09:00:00\.000Z<\/lastmod>/,
  )
})

test('sitemap never reports scheduled dates as page modifications', async (context) => {
  const originalFetch = globalThis.fetch
  context.after(() => {
    globalThis.fetch = originalFetch
  })
  globalThis.fetch = async (rawUrl) => {
    const path = new URL(String(rawUrl)).pathname
    if (path.endsWith('/public/fixtures')) {
      return Response.json({ items: [{ ...match, match_date: '2099-01-01' }], total: 1 })
    }
    if (path.endsWith('/public/leagues')) {
      return Response.json({ items: [{ slug: 'npl-super-40' }], total: 1 })
    }
    if (path.endsWith('/public/leagues/npl-super-40/seasons')) {
      return Response.json({
        items: [{ slug: 'mens-super-40-2026', start_date: '2099-01-01', end_date: '2099-12-31' }],
        total: 1,
      })
    }
    if (path.endsWith('/public/news')) {
      return Response.json({ items: [{ slug: 'future-story', updated_at: '2099-01-01T00:00:00Z' }], total: 1 })
    }
    return Response.json({ items: [], total: 0 })
  }

  const response = await handler(new Request('https://npl.co.zw/sitemap.xml'), htmlContext())
  const sitemap = await response.text()
  assert.match(sitemap, /<loc>https:\/\/npl\.co\.zw\/fixtures<\/loc><\/url>/)
  assert.match(sitemap, /<loc>https:\/\/npl\.co\.zw\/news\/future-story<\/loc><\/url>/)
  assert.match(sitemap, /<loc>https:\/\/npl\.co\.zw\/leagues\/npl-super-40\/seasons\/mens-super-40-2026<\/loc><\/url>/)
  assert.doesNotMatch(sitemap, /<lastmod>2099-/)
})

test('managed information pages are rendered with editable public content', async (context) => {
  const originalFetch = globalThis.fetch
  context.after(() => {
    globalThis.fetch = originalFetch
  })
  globalThis.fetch = async (rawUrl) => {
    assert.match(String(rawUrl), /\/public\/site-pages\/safeguarding$/)
    return Response.json({
      slug: 'safeguarding',
      title: 'Safeguarding',
      subtitle: 'How to report a cricket safeguarding concern.',
      intro_html: '<p>Cricket must be safe for everyone.</p>',
      sections: [
        {
          id: 'report',
          heading: 'Report a concern',
          body_html: '<p>Use the confidential reporting route.</p>',
        },
      ],
      updated_at: '2026-09-01T11:00:00Z',
    })
  }

  const response = await handler(
    new Request('https://npl.co.zw/safeguarding'),
    htmlContext(),
  )
  const html = await response.text()

  assert.equal(response.status, 200)
  assert.match(html, /<h1>Safeguarding<\/h1>/)
  assert.match(html, /Cricket must be safe for everyone/)
  assert.match(html, /Report a concern/)
  assert.match(html, /"dateModified":"2026-09-01T11:00:00Z"/)
})

test('preview requests use the approved public API without following redirects', async (context) => {
  const { publicApiUrl } = await import('../netlify/edge-functions/link-preview.js')
  const originalNetlify = globalThis.Netlify
  const originalFetch = globalThis.fetch
  context.after(() => {
    globalThis.Netlify = originalNetlify
    globalThis.fetch = originalFetch
  })
  globalThis.Netlify = { env: { get: (key) => key === 'VITE_API_BASE_URL' ? 'https://other.example/api/v1' : '' } }
  assert.throws(() => publicApiUrl('/public/news'))
  globalThis.Netlify = { env: { get: (key) => key === 'VITE_API_BASE_URL' ? 'https://npl-dbd64439b135.herokuapp.com/api/v1' : '' } }
  assert.throws(() => publicApiUrl('/admin'))
  const calls = []
  globalThis.fetch = async (url, options) => {
    calls.push([url, options])
    return new Response(null, {status: 404})
  }
  await handler(new Request('https://npl.co.zw/news/missing-story'), htmlContext())
  assert.ok(calls.length > 0)
  for (const [url, options] of calls) {
    assert.ok(url.startsWith('https://npl-dbd64439b135.herokuapp.com/api/v1/public/'))
    assert.equal(options.redirect, 'error')
    assert.ok(options.signal)
  }
})
