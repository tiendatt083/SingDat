import {mkdir,readFile,writeFile,rename,unlink,lstat} from 'node:fs/promises';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {desktopServiceOriginSchema,secretTokenSchema,z} from '@karaoke/contracts';
export interface OsEncryption {isEncryptionAvailable():boolean;encryptString(value:string):Buffer;decryptString(value:Buffer):string}
export class CredentialVault {
  constructor(private readonly directory:string,private readonly encryption:OsEncryption,private readonly origin:()=>string|null){}
  private get file(){return join(this.directory,'host-credential.bin');}
  async exists(){try{const info=await lstat(this.file);if(info.isSymbolicLink()||!info.isFile())throw new Error('Bộ nhớ host không an toàn.');return true;}catch(error){if((error as NodeJS.ErrnoException).code==='ENOENT')return false;throw error;}}
  async read():Promise<string|null>{
    if(!await this.exists())return null;if(!this.encryption.isEncryptionAvailable())throw new Error('Windows chưa cung cấp bộ nhớ mã hóa an toàn.');
    try{const bytes=await readFile(this.file);if(bytes.length>16384)throw new Error();const value=z.strictObject({origin:desktopServiceOriginSchema,token:secretTokenSchema}).parse(JSON.parse(this.encryption.decryptString(bytes)));if(value.origin!==this.origin())throw new Error();return value.token;}catch{throw new Error('Không đọc được host hoặc dịch vụ không khớp. Hãy liên hệ chủ hệ thống để thu hồi và thiết lập lại.');}
  }
  async write(token:string){
    const origin=desktopServiceOriginSchema.parse(this.origin());secretTokenSchema.parse(token);if(!this.encryption.isEncryptionAvailable())throw new Error('Windows chưa cung cấp bộ nhớ mã hóa an toàn. Không lưu host dưới dạng plaintext.');
    await mkdir(this.directory,{recursive:true});if((await lstat(this.directory)).isSymbolicLink())throw new Error('Bộ nhớ host không an toàn.');
    const temp=join(this.directory,`credential-${randomUUID()}.tmp`);
    try{await writeFile(temp,this.encryption.encryptString(JSON.stringify({origin,token})),{flag:'wx',mode:0o600});await rename(temp,this.file);}finally{await unlink(temp).catch(()=>undefined);}
  }
  async clear(){if(await this.exists())await unlink(this.file);}
}
