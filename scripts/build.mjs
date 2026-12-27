import { createHash } from 'node:crypto'
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import { build, context } from 'esbuild'

const DEV = process.argv.includes('--dev')
const LIMITE_GZIP = 75 * 1024

await rm('dist', { recursive: true, force: true })
await mkdir('dist')
await cp('public', 'dist', { recursive: true })

const opcoes = {
  entryPoints: { app: 'src/main.tsx' },
  bundle: true,
  outdir: 'dist',
  format: 'esm',
  target: 'es2022',
  jsx: 'automatic',
  minify: !DEV,
  sourcemap: true,
  entryNames: DEV ? '[name]' : '[name]-[hash]',
  metafile: true,
  define: {
    PRODUCAO: String(!DEV),
    'process.env.NODE_ENV': DEV ? '"development"' : '"production"',
  },
}

async function escreverHtml(js, css) {
  const html = await readFile('public/index.html', 'utf8')
  await writeFile(
    'dist/index.html',
    html
      .replace('<!-- ESTILO -->', `<link rel="stylesheet" href="./${css}" />`)
      .replace('<!-- CODIGO -->', `<script type="module" src="./${js}"></script>`),
  )
}

if (DEV) {
  await escreverHtml('app.js', 'app.css')
  const ctx = await context(opcoes)
  await ctx.watch()
  const { port } = await ctx.serve({ servedir: 'dist', port: 5173 })
  console.log(`http://localhost:${port} (recarregue a página para ver as mudanças)`)
} else {
  const { metafile } = await build(opcoes)
  const saidas = Object.keys(metafile.outputs).map((s) => s.replace('dist/', ''))
  const js = saidas.find((s) => s.endsWith('.js'))
  const css = saidas.find((s) => s.endsWith('.css'))
  await escreverHtml(js, css)

  const arquivos = (await readdir('dist')).filter((a) => !a.endsWith('.map')).sort()
  const versao = createHash('sha256')
  for (const arquivo of arquivos) versao.update(arquivo).update(await readFile(`dist/${arquivo}`))

  const enderecos = ['./', ...arquivos.filter((a) => a !== 'index.html').map((a) => `./${a}`)]
  const sw = await readFile('src/sw.js', 'utf8')
  versao.update(sw)
  await writeFile(
    'dist/sw.js',
    `const VERSAO = '${versao.digest('hex').slice(0, 12)}'\nconst ARQUIVOS = ${JSON.stringify(enderecos)}\n${sw}`,
  )

  const tamanho = gzipSync(await readFile(`dist/${js}`)).length + gzipSync(await readFile(`dist/${css}`)).length
  console.log(`JS + CSS: ${(tamanho / 1024).toFixed(1)} KB com gzip (limite: ${LIMITE_GZIP / 1024} KB)`)
  if (tamanho > LIMITE_GZIP) {
    console.error('O limite de tamanho foi ultrapassado.')
    process.exit(1)
  }
}
