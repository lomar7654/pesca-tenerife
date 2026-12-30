// Riconoscimento da foto: tutto dentro il telefono, la foto non viene inviata.
// Modello immagini DINOv2-small (Apache 2.0) + classificatore nostro, imparato da foto iNaturalist.
const Rico={dir:'rico1/',s:null,
 files:['ort.wasm.min.js','ort-wasm-simd-threaded.mjs','ort-wasm-simd-threaded.wasm','model.onnx','testa.json','testa.bin'],
 async ready(){try{const c=await caches.open('rico-1');for(const f of this.files)if(!await c.match(new URL(this.dir+f,location).href))return false;return true}catch{return false}},
 async bytes(f,on){const u=new URL(this.dir+f,location).href;let c=null;try{c=await caches.open('rico-1')}catch{}
  const h=c&&await c.match(u);if(h)return new Uint8Array(await h.arrayBuffer());
  const r=await fetch(u);if(!r.ok)throw Error('rete');const P=[],R=r.body.getReader();let n=0;for(;;){const {done,value}=await R.read();if(done)break;P.push(value);n+=value.length;on?.(n)}
  const b=new Uint8Array(n);let i=0;for(const p of P){b.set(p,i);i+=p.length}
  try{await c?.put(u,new Response(b,{headers:{'Content-Type':r.headers.get('Content-Type')||'application/octet-stream'}}))}catch{}return b},
 async download(on){let d=0;const B={};for(const f of this.files){B[f]=await this.bytes(f,n=>on?.(d+n));d+=B[f].length;on?.(d)}return B},
 load(on){return this.p??=this.init(on).catch(e=>{this.p=null;throw e})},
 async init(on){const B=await this.download(on),url=(f,t)=>URL.createObjectURL(new Blob([B[f]],{type:t}));
  if(!window.ort)await new Promise((ok,no)=>{const s=document.createElement('script');s.src=url(this.files[0],'text/javascript');s.onload=ok;s.onerror=no;document.head.append(s)});
  ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths={mjs:url(this.files[1],'text/javascript'),wasm:url(this.files[2],'application/wasm')};
  this.s=await ort.InferenceSession.create(B['model.onnx'],{executionProviders:['wasm']});
  const j=JSON.parse(new TextDecoder().decode(B['testa.json']));this.cl=j.cl;this.W=new Float32Array(B['testa.bin'].buffer,0,j.cl.length*(j.dim+1));this.dim=j.dim},
 // c: canvas quadrato
 async embed(c,q){const S=c.width*q,o=(c.width-S)/2,k=document.createElement('canvas');k.width=k.height=224;const x=k.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';x.drawImage(c,o,o,S,S,0,0,224,224);
  const p=x.getImageData(0,0,224,224).data,N=224*224,a=new Float32Array(3*N),M=[.485,.456,.406],D=[.229,.224,.225];for(let i=0;i<N;i++)for(let j=0;j<3;j++)a[j*N+i]=(p[i*4+j]/255-M[j])/D[j];
  const r=await this.s.run({[this.s.inputNames[0]]:new ort.Tensor('float32',a,[1,3,224,224])}),t=r[this.s.outputNames[0]],h=t.data,d=t.dims[2],n=t.dims[1],f=new Float32Array(2*d);
  for(let j=0;j<d;j++){f[j]=h[j];let s=0;for(let i=1;i<n;i++)s+=h[i*d+j];f[d+j]=s/(n-1)}let z=0;for(const v of f)z+=v*v;z=Math.sqrt(z);return f.map(v=>v/z)},
 prob(f){const L=this.cl.map((_,i)=>{let s=this.W[i*(this.dim+1)+this.dim];for(let j=0;j<this.dim;j++)s+=this.W[i*(this.dim+1)+j]*f[j]*8;return s}),m=Math.max(...L),e=L.map(v=>Math.exp(v-m)),t=e.reduce((a,b)=>a+b);return e.map(v=>v/t)},
 async run(c){await this.load();const A=this.prob(await this.embed(c,1)),B=this.prob(await this.embed(c,.8));return this.cl.map((k,i)=>[k,(A[i]+B[i])/2]).sort((a,b)=>b[1]-a[1])}};
