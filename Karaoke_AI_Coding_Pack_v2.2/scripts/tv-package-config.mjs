/** No invented registered identity, certificate or hosted capability. */
export function validateTvPackage(input){
  if(!input||Object.keys(input).sort().join(',')!=='appId,origin,packageId,surface'||input.surface!=='local-packaged-candidate')throw new Error('TV_PACKAGE_CONFIG_INVALID');
  const {origin,packageId,appId}=input;
  if(typeof origin!=='string')throw new Error('OWNER_HTTPS_ORIGIN_REQUIRED');
  const url=new URL(origin);if(url.protocol!=='https:'||url.origin!==origin||url.username||url.password||/[^A-Za-z0-9.:/-]/.test(origin))throw new Error('EXACT_HTTPS_ORIGIN_REQUIRED');
  if(!/^[A-Za-z0-9]{10}$/.test(packageId??'')||typeof appId!=='string'||!appId.startsWith(packageId+'.')||!/^[A-Za-z0-9]{10}\.[A-Za-z][A-Za-z0-9_]{0,63}$/.test(appId))throw new Error('ACTUAL_SDK_PACKAGE_AND_APP_ID_REQUIRED');
  return{origin,packageId,appId,surface:input.surface};
}
export function renderTvManifest(template,config){const data=validateTvPackage(config);let output=template;for(const [key,value] of Object.entries({ORIGIN:data.origin,WS_ORIGIN:data.origin.replace(/^https:/,'wss:'),PACKAGE_ID:data.packageId,APP_ID:data.appId}))output=output.replaceAll(`{{${key}}}`,value);if(output.includes('{{'))throw new Error('UNRESOLVED_MANIFEST_VALUE');return output;}
