export class ByteLru<T> {
  private readonly entries=new Map<string,{value:T;expires:number;bytes:number}>();
  private size=0;
  constructor(private readonly maxBytes:number){}
  get(key:string,now:number):T|undefined {const entry=this.entries.get(key);if(!entry)return;if(now>=entry.expires){this.delete(key);return;}this.entries.delete(key);this.entries.set(key,entry);return entry.value;}
  set(key:string,value:T,expires:number):void {this.delete(key);const bytes=new TextEncoder().encode(JSON.stringify(value)).byteLength+key.length*2+64;if(bytes>this.maxBytes)return;this.entries.set(key,{value,expires,bytes});this.size+=bytes;while(this.size>this.maxBytes)this.delete(this.entries.keys().next().value!);}
  delete(key:string):void {const entry=this.entries.get(key);if(entry){this.size-=entry.bytes;this.entries.delete(key);}}
  clear():void {this.entries.clear();this.size=0;}
  get bytes():number{return this.size;}
  get count():number{return this.entries.size;}
}
