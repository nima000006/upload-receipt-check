import { readFile,writeFile } from 'node:fs/promises';
const html=await readFile(new URL('../dist/index.html',import.meta.url),'utf8');
const jsAsset=html.match(/<script[^>]+src="([^"]+)"[^>]*><\/script>/);
const cssAsset=html.match(/<link[^>]+href="([^"]+)"[^>]*>/);
if(!jsAsset||!cssAsset) throw new Error('Build the production assets first');
const js=await readFile(new URL('../dist'+jsAsset[1],import.meta.url),'utf8');
const css=await readFile(new URL('../dist'+cssAsset[1],import.meta.url),'utf8');
const simulator=`
// The standalone preview simulates the demo API without network calls.
(() => {
  const name='receipt.preview.records';
  let records={};
  try { records=JSON.parse(sessionStorage.getItem(name)||'{}'); } catch {}
  const response=(body,code=200)=>new Response(JSON.stringify(body),{status:code});
  window.fetch=async (target,options) => {
    await new Promise(resolve=>setTimeout(resolve,150));
    if (target==='/api/uploads' && options?.method==='POST') {
      const {sessionId,requestId,file,fault}=JSON.parse(options.body);
      if(fault==='before') throw new TypeError('Simulated no response');
      const session=(records[sessionId] ??= {});
      const receipt=(session[requestId] ??= {id:crypto.randomUUID(),file,created:new Date().toISOString()});
      try { sessionStorage.setItem(name,JSON.stringify(records)); } catch {}
      if(fault==='after') throw new TypeError('Simulated no response');
      return response({receipt,count:Object.keys(session).length});
    }
    const match=/^\\/api\\/uploads\\/([^/]+)\\/([^/]+)$/.exec(target);
    if(match) {
      const session=records[match[1]] ?? {};
      return response({receipt:session[match[2]] ?? null,count:Object.keys(session).length});
    }
    throw new TypeError('The offline preview makes no network requests');
  };
})();
`;
const out=html.replace('<html lang="fa" dir="rtl">','<html lang="fa" dir="rtl" data-preview="offline">')
  .replace('<head>','<head><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; connect-src \'none\'; form-action \'none\'">')
  .replace(jsAsset[0],'')
  .replace(cssAsset[0],()=>'<style>'+css+'</style>')
  .replace('</body>',()=>'<script>'+simulator+'</script><script type="module">'+js.replaceAll('</script','<\\/script')+'</script></body>');
const target=process.argv[2]||new URL('../Upload-Receipt-Check-Preview.html',import.meta.url);
await writeFile(target,out);
