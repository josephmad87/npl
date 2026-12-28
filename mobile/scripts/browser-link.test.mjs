import test from 'node:test'
import assert from 'node:assert/strict'
import { browserLink, openYouTube } from '../src/lib/browser-link.ts'
import { nplPath, resolveNativePath } from '../src/lib/native-path.ts'
test('Native NPL links and HTTPS destinations', () => {
  assert.equal(resolveNativePath(nplPath('https://npl.co.zw/news/final')).page,'story')
  assert.equal(browserLink('https://club.example.org/a?x=3&c=5#team'),'https://club.example.org/a?x=3&c=5#team')
  for(const href of ['javascript:a','http://site.example','https://user@site.example/foo','//site.example','https://localhost','https://admin.npl.co.zw/','https://account.herokuapp.com/foo','data:abc','https:///invalid.org','https://127.0.0.1/','file:/abc','https://site.example:3000']) assert.equal(browserLink(href),undefined,href)
})
test('YouTube uses native app then external HTTPS only on failure',async()=>{
  const calls=[]
  const id='abcXYZ_0-12'
  await openYouTube(id,async url=>{calls.push(url)},false)
  assert.deepEqual(calls.splice(0),['youtube://watch?v='+id])
  await openYouTube(id,async url=>{calls.push(url);if(url.startsWith('youtube:'))throw Error('not installed')},false)
  assert.deepEqual(calls.splice(0),['youtube://watch?v='+id,'https://www.youtube.com/watch?v='+id])
  await assert.rejects(openYouTube('bad?url',async url=>calls.push(url),false))
  assert.equal(calls.length,0)
  await assert.rejects(openYouTube(id,async()=>{throw Error('unavailable')},false))
})
