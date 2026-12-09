import {inflateSync,deflateSync} from 'node:zlib';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
// Derive Windows256px ICO from the repository's original launcher artwork, not a reference screenshot.
const input=await readFile('apps/tv/tizen/icon.png'),chunks=[];let position=8;
while(position<input.length){const length=input.readUInt32BE(position),type=input.toString('ascii',position+4,position+8);if(type==='IDAT')chunks.push(input.subarray(position+8,position+8+length));position+=length+12;}
const source=inflateSync(Buffer.concat(chunks)),size=256,raw=Buffer.alloc(size*(size*4+1));
for(let y=0;y<size;y++){if(source[y*2*(512*4+1)]!==0)throw new Error('Unexpected original PNG filter');for(let x=0;x<size;x++)for(let c=0;c<4;c++)raw[y*(size*4+1)+1+x*4+c]=source[(y*2)*(512*4+1)+1+x*2*4+c];}
function crc32(bytes){let value=0xffffffff;for(const byte of bytes){value^=byte;for(let bit=0;bit<8;bit++)value=value&1?(value>>>1)^0xedb88320:value>>>1;}return(value^0xffffffff)>>>0;}
function chunk(type,data){const name=Buffer.from(type),length=Buffer.alloc(4),crc=Buffer.alloc(4);length.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(Buffer.concat([name,data])));return Buffer.concat([length,name,data,crc]);}
const header=Buffer.alloc(13);header.writeUInt32BE(size);header.writeUInt32BE(size,4);header[8]=8;header[9]=6;
const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]),directory=Buffer.alloc(22);directory.writeUInt16LE(1,2);directory.writeUInt16LE(1,4);directory.writeUInt16LE(1,10);directory.writeUInt16LE(32,12);directory.writeUInt32LE(png.length,14);directory.writeUInt32LE(22,18);
await mkdir('apps/desktop/resources',{recursive:true});await writeFile('apps/desktop/resources/icon.ico',Buffer.concat([directory,png]));console.log('Generated256px Windows ICO from original app artwork.');
