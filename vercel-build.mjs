import {build} from 'vite'
import {mkdirSync,writeFileSync,rmSync} from 'node:fs'
const folder='.web-entry'
mkdirSync(folder,{recursive:true})
writeFileSync(folder+'/index.html',`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Briefly | Assignment marketplace</title><link rel="icon" href="/favicon.svg"></head><body><div id="root"></div><script type="module" src="/main.tsx"></script></body></html>`)
writeFileSync(folder+'/main.tsx',`import {createRoot} from 'react-dom/client'
import Page from '../app/page'
import '../app/globals.css'
createRoot(document.getElementById('root')!).render(<Page/>)`)
await build({root:folder,configFile:false,publicDir:'../public',build:{outDir:'../web-dist',emptyOutDir:true}})
rmSync(folder,{recursive:true})
