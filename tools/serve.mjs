import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,relative,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const type={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.wasm':'application/wasm'};
const port=Number(process.env.PORT||process.argv[2]||41877);
createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost');
  const local=relative(root,resolve(root,'.'+decodeURIComponent(url.pathname)));
  if(local.startsWith('..')||local.split(sep).some(x=>x.startsWith('.'))){res.writeHead(403).end();return;}
  const file=resolve(root,local||'index.html');
  if(!type[extname(file)]){res.writeHead(404).end();return;}
  const bytes=await readFile(file);
  res.writeHead(200,{'Content-Type':type[extname(file)],'Cache-Control':'no-store'}).end(bytes);
 }catch{if(!res.headersSent)res.writeHead(404);res.end();}
}).listen(port,'127.0.0.1',function(){console.log('VoxelSand Web: http://127.0.0.1:'+this.address().port);});
