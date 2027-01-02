// All files, including NumPy and model weights, are shipped next to this worker.
// One worker owns a single active table. Serialized calls keep UI events in order.
const root = new URL('./', self.location.href).href

async function start() {
  importScripts(root + 'pyodide.js')
  const archive = fetch(root + 'arena.zip').then((response) => {
    if (!response.ok) throw new Error('无法加载棋手资源')
    return response.arrayBuffer()
  })
  const [py, bytes] = await Promise.all([
    loadPyodide({ indexURL: root, packages: ['numpy'], stdout: () => {} }),
    archive,
  ])
  py.unpackArchive(bytes, 'zip', { extractDir: '/app' })
  const dispatch = py.runPython(`
import sys
sys.path.insert(0, "/app")
from bridge import dispatch
dispatch
`)
  const call = (message) => JSON.parse(dispatch(JSON.stringify(message)))
  const info = call({ op: 'verify' })
  if (info.error || info.four_only.length || info.kinds.length !== 14 ||
      !info.kinds.includes('sanyao') || !info.ai_models.includes('sanyao'))
    throw new Error(info.error || '棋手名单不完整')
  return call
}

let ready
self.onmessage = async ({ data: { id, request } }) => {
  try {
    ready ??= start()
    const call = await ready
    self.postMessage({ id, result: call(request) })
  } catch (error) {
    console.error('Tile Arena worker', error)
    self.postMessage({
      id,
      fatal: true,
      error: '棋盘资源未能加载，请检查网络后重试，或使用新版 Safari、Chrome。',
    })
  }
}
