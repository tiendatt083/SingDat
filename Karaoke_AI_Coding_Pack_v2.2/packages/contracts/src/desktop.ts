import {z} from 'zod';
export const DESKTOP_ORIGIN='karaoke://desktop' as const;
export const desktopServiceOriginSchema=z.string().url().refine(value=>{const url=new URL(value);return url.protocol==='https:'&&url.origin===value&&!url.username&&!url.password;},'Dịch vụ cần origin HTTPS chính xác.');
export const desktopConfigSchema=z.strictObject({origin:desktopServiceOriginSchema.nullable(),version:z.string().max(64),encryptionAvailable:z.boolean(),packaged:z.boolean(),error:z.string().max(300).nullable().default(null)});
export const desktopRequestSchema=z.strictObject({requestId:z.uuid(),path:z.string().max(512).regex(/^\/api\/v1\//),method:z.enum(['GET','POST']),body:z.unknown().optional(),key:z.uuid().optional()});
export const desktopReplySchema=z.strictObject({status:z.number().int().min(100).max(599),body:z.string().max(1024*1024)});
export type DesktopConfig=z.infer<typeof desktopConfigSchema>;
export type DesktopRequest=z.infer<typeof desktopRequestSchema>;
export type DesktopReply=z.infer<typeof desktopReplySchema>;
export interface DesktopBridge {
  config():Promise<DesktopConfig>;configure(origin:string):Promise<void>;
  enrolled():Promise<boolean>;enroll(secret:string):Promise<void>;clear():Promise<void>;
  request(input:DesktopRequest):Promise<DesktopReply>;cancel(requestId:string):Promise<void>;
  fullscreen():Promise<boolean>;exit():Promise<void>;
}
