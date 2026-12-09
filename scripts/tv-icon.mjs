// Original deterministic launcher artwork. PNG encoder uses only Node tooling, never TV runtime.
import {deflateSync} from 'node:zlib';
import {writeFile} from 'node:fs/promises';
const size=512,raw=Buffer.alloc(size*(size*4+1));
for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const cyan=(x-177)**2/58**2+(y-337)**2/42**2<=1;
  const purple=(x-339)**2/58**2+(y-299)**2/42**2<=1;
  const stem=x>=207&&x<=233&&y>=146&&y<=338||x>=369&&x<=395&&y>=110&&y<=299;
  const bar=x>=207&&x<=395&&y>=110+(395-x)*.22&&y<=154+(395-x)*.22;
  const color=cyan?[82,214,232]:purple||stem||bar?[139,109,255]:[11+Math.round(y/128),16+Math.round(y/75),32+Math.round(y/35)];
  const at=y*(size*4+1)+1+x*4;raw[at]=color[0];raw[at+1]=color[1];raw[at+2]=color[2];raw[at+3]=255;
}
function crc32(bytes){let crc=0xffffffff;for(const byte of bytes){crc^=byte;for(let bit=0;bit<8;bit++)crc=crc&1?(crc>>>1)^0xedb88320:crc>>>1;}return(crc^0xffffffff)>>>0;}
function chunk(type,bytes){const name=Buffer.from(type),length=Buffer.alloc(4),crc=Buffer.alloc(4);length.writeUInt32BE(bytes.length);crc.writeUInt32BE(crc32(Buffer.concat([name,bytes])));return Buffer.concat([length,name,bytes,crc]);}
const header=Buffer.alloc(13);header.writeUInt32BE(size,0);header.writeUInt32BE(size,4);header[8]=8;header[9]=6;
await writeFile('apps/tv/tizen/icon.png',Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]));
console.log('Generated original 512x512 RGBA PNG launcher icon.');
