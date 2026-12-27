/* Optional, offline chart encoder. Use only the pinned SigLIP 2 vision graph
 * installed by scripts/fetch-vision.py. No frame or file leaves this worker. */
import {env, InferenceSession, Tensor} from '../vendor/ort/ort.wasm.min.mjs';
env.wasm.numThreads=1;
env.wasm.wasmPaths=new URL('../vendor/ort/',import.meta.url).href;
const digest='a1959f7bd3993a607e48839f6d01e25b876fe76afda301b028b78eef68aabd95';
let session;
async function load(file){
    // The full optimizer cannot load this FP16 normalization graph.
    if(file.size!==186039516 || !self.crypto.subtle)return false;
    const bytes=await file.arrayBuffer();
    const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
    if(Array.from(hash,x=>x.toString(16).padStart(2,'0')).join('')!==digest)return false;
    session=await InferenceSession.create(new Uint8Array(bytes),{
        executionProviders:['wasm'],graphOptimizationLevel:'basic',enableCpuMemArena:false
    });
    return true;
}
async function encode(pixels){
    const n=224*224;
    const input=new Float32Array(n*3);
    for(let i=0;i<n;i++)for(let c=0;c<3;c++)input[c*n+i]=pixels[i*4+c]/127.5-1;
    const feeds={pixel_values:new Tensor('float32',input,[1,3,224,224])};
    const {pooler_output:out}=await session.run(feeds,['pooler_output']);
    const vector=Float32Array.from(out.data);
    const norm=Math.hypot(...vector);
    if(!Number.isFinite(norm) || !norm || vector.length!==768)throw Error('Invalid image vector');
    for(let i=0;i<vector.length;i++)vector[i]/=norm;
    return vector;
}
self.onmessage=async({data})=>{
    try{
        if(data.file){
            self.postMessage({type:await load(data.file)?'ready':'invalid'});
            return;
        }
        const start=performance.now();
        const vector=await encode(data.pixels);
        self.postMessage({type:'vector',vector,ms:Math.round(performance.now()-start)},[vector.buffer]);
    }catch(error){
        console.warn('Image chart:',error.message);
        self.postMessage({type:'failed'});
    }
};
