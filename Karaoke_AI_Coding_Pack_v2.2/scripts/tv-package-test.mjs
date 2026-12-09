import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {validateTvPackage,renderTvManifest} from './tv-package-config.mjs';
const results=[];
function check(id,work){try{work();results.push({id,status:'PASS'});}catch(error){results.push({id,status:'FAIL',error:error.message});process.exitCode=1;}}
const template=await readFile('apps/tv/tizen/config.xml.template','utf8'),icon=await readFile('apps/tv/tizen/icon.png');
const fixture={origin:'https://tv-fixture.test',packageId:'Abc123XY90',appId:'Abc123XY90.TVFixture',surface:'local-packaged-candidate'};
check('M5-P01',()=>{assert.throws(()=>validateTvPackage({origin:null,packageId:null,appId:null,surface:'local-packaged-candidate'}));for(const origin of ['http://localhost:8877','https://tv-fixture.test/path','https://a@tv-fixture.test','https://tv-fixture.test/?x=1'])assert.throws(()=>validateTvPackage({...fixture,origin}));});
check('M5-P02',()=>{for(const appId of ['invented.reverse.dns','WrongPkg10.TVFixture','Abc123XY90.X"/>'])assert.throws(()=>validateTvPackage({...fixture,appId}));assert.throws(()=>validateTvPackage({...fixture,surface:'hosted-automatically-approved'}));assert.throws(()=>validateTvPackage({...fixture,token:'secret-not-allowed'}));});
const manifest=renderTvManifest(template,fixture);
check('M5-P03',()=>{assert.ok(!manifest.includes('{{'));assert.ok(manifest.includes('required_version="5.5"'));assert.ok(manifest.includes('name="tv-samsung"'));assert.ok(manifest.includes('wss://tv-fixture.test'));assert.ok(!manifest.includes('unsafe-inline')&&!manifest.includes('unsafe-eval'));assert.ok(!manifest.includes('origin="*"'));assert.ok(manifest.includes('<content src="index.html"/>'));assert.equal((manifest.match(/tizen:privilege name=/g)??[]).length,1);});
check('M5-P04',()=>{assert.equal(icon.readUInt32BE(0),0x89504e47);assert.equal(icon.readUInt32BE(16),512);assert.equal(icon.readUInt32BE(20),512);});
const html=await readFile('apps/tv/dist/index.html','utf8'),bundleName=html.match(/src="\.\/assets\/([^"\s]+\.js)"/)?.[1];assert.ok(bundleName);const bundle=await readFile(`apps/tv/dist/assets/${bundleName}`,'utf8');
check('M5-P05',()=>{const polyfill=bundle.indexOf('Object.defineProperty(window,"globalThis"');assert.ok(polyfill>=0&&polyfill<bundle.indexOf('__zod_globalConfig'));for(const marker of ['TEST_ONLY_UPSTREAM','__TV_PLAYER_FIXTURE__','TEST FIXTURE IFRAME'])assert.ok(!bundle.includes(marker));assert.ok(html.includes('img-src &#39;self&#39;')||html.includes("img-src 'self' data:"));});
await mkdir('docs/evidence/M8',{recursive:true});await mkdir('.test-dist',{recursive:true});await writeFile('.test-dist/m5-config-fixture.xml',manifest);await writeFile('docs/evidence/M8/package-tests.json',JSON.stringify({atUTC:new Date().toISOString(),scope:'Template/validation/PNG/bundle checks only; fixture identity NOT registered; no Tizen SDK signing/validation or install',results},null,2));console.log(JSON.stringify(results,null,2));
