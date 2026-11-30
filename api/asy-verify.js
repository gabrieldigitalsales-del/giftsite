import { createHash, randomBytes } from 'node:crypto';
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST') return res.status(405).json({message:'Método inválido'});
 const data=typeof req.body?.code==='string'?req.body.code.trim():'';
 if(!/^[a-zA-Z0-9]{10,64}$/.test(data)) return res.status(400).json({message:'Código inválido'});
 const index=process.env.ASY_AUTH_INDEX;
 if(!index) return res.status(503).json({message:'Consulta indisponível'});
 const noncestr=randomBytes(8).toString('hex'),timestamp=String(Date.now());
 const sign=createHash('md5').update('data'+data+'noncestr'+noncestr+'index'+index+'timestamp'+timestamp).digest('hex');
 const url=new URL('https://m.asy315.vip/query/open');url.search=new URLSearchParams({data,sign}).toString();
 try{
 const upstream=await fetch(url,{headers:{index,noncestr,timestamp},signal:AbortSignal.timeout(10000),redirect:'error'});
 if(!upstream.ok){console.warn('ASY upstream HTTP status',upstream.status);return res.status(502).json({message:'Fornecedor retornou erro HTTP '+upstream.status});}
 const result=await upstream.json();
 const status=Number(result.status); console.info('ASY response status',status);
 if(status===10227) return res.status(404).json({message:'Código não encontrado',status});
 if(status!==200||!result.data||result.data.isFind===false||result.data.isFind==='false') return res.status(502).json({message:'Não foi possível verificar o código',status});
 const {productName,companyName,queryTimes,firstTime,serial}=result.data;
 return res.status(200).json({status:200,data:{productName,companyName,queryTimes,firstTime,serial}});
 }catch(error){const reason=error?.cause?.code||error?.name||'UNKNOWN';console.error('ASY connection failure',reason);return res.status(502).json({message:'Falha de comunicação com o fornecedor',reason});}
}